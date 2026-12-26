export interface DatabricksConfig {
  host: string;
  token: string;
  spaceId: string;
  warehouseId: string;
  configured: boolean;
}

export function getDatabricksConfig(overrideSpaceId?: string): DatabricksConfig {
  const host = (process.env.DATABRICKS_HOST || "").trim().replace(/\/$/, "");
  const token = (process.env.DATABRICKS_TOKEN || "").trim();
  const spaceId = (overrideSpaceId || process.env.DATABRICKS_GENIE_SPACE_ID || "").trim();
  const warehouseId = (process.env.DATABRICKS_WAREHOUSE_ID || "").trim();
  const configured =
    Boolean(host && token && spaceId) &&
    !host.includes("your-workspace") &&
    !token.includes("your_databricks") &&
    !spaceId.includes("your_");
  return { host, token, spaceId, warehouseId, configured };
}

export interface SupervisorMetadata {
  domain: string;
  specialistName: string;
  shortLabel: string;
  badgeColor: string;
  spaceId: string;
  routingTier: string;
  matchedKeywords: string[];
  transport: "genie_rest_api" | "databricks_mcp" | "semantic_sandbox" | "verified_cache";
  cached?: boolean;
  speedMode?: "hybrid" | "instant" | "live_genie";
  followUps: string[];
}

export interface GenieQueryResponse {
  mode: "databricks_live" | "semantic_sandbox";
  conversationId: string;
  messageId: string;
  question: string;
  answer: string;
  sql: string;
  metricViewUsed: string;
  grainGuardrails: string[];
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
  chartType: "bar" | "line" | "none";
  chartConfig?: {
    xKey: string;
    yKey: string;
    yLabel: string;
    secondaryKey?: string;
  };
  executionMs: number;
  supervisor?: SupervisorMetadata;
}

async function databricksFetch<T>(
  cfg: DatabricksConfig,
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(`${cfg.host}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`Databricks Genie API ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function askViaMcpFallback(
  cfg: DatabricksConfig,
  question: string
): Promise<{ answer: string } | null> {
  const mcpUrl = `${cfg.host}/api/2.0/mcp/genie/${cfg.spaceId}`;
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  try {
    await fetch(mcpUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "tenetic-supervisor", version: "1.0.0" },
        },
      }),
    });

    const listRes = await fetch(mcpUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    });
    if (!listRes.ok) return null;
    const listJson = (await listRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    const toolName = listJson.result?.tools?.[0]?.name;
    if (!toolName) return null;

    const callRes = await fetch(mcpUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: toolName, arguments: { query: question } },
      }),
    });
    if (!callRes.ok) return null;
    const callJson = (await callRes.json()) as {
      result?: { content?: Array<{ text?: string }> };
    };
    const text = (callJson.result?.content || [])
      .map((c) => c.text || "")
      .filter(Boolean)
      .join("\n");
    return text ? { answer: text } : null;
  } catch {
    return null;
  }
}

export async function askLiveDatabricksGenie(
  question: string,
  conversationId?: string,
  targetSpaceId?: string,
  onProgress?: (stage: string, detail: string) => void
): Promise<GenieQueryResponse> {
  const cfg = getDatabricksConfig(targetSpaceId);
  if (!cfg.configured) {
    throw new Error("Databricks Genie credentials are not configured.");
  }

  const startedAt = Date.now();
  let convId = conversationId;
  let messageId = "";

  try {
    onProgress?.("dispatching", `Sending prompt to Databricks Genie Space ${cfg.spaceId.slice(0, 10)}...`);
    if (convId) {
      const msgResp = await databricksFetch<{ id?: string; message_id?: string }>(
        cfg,
        "POST",
        `/api/2.0/genie/spaces/${cfg.spaceId}/conversations/${convId}/messages`,
        { content: question }
      );
      messageId = msgResp.id || msgResp.message_id || "";
    } else {
      const startResp = await databricksFetch<{
        conversation_id: string;
        message_id: string;
      }>(cfg, "POST", `/api/2.0/genie/spaces/${cfg.spaceId}/start-conversation`, {
        content: question,
      });
      convId = startResp.conversation_id;
      messageId = startResp.message_id;
    }

    interface GenieMessagePayload {
      status: string;
      attachments?: Array<{
        attachment_id?: string;
        text?: { content?: string };
        query?: { query?: string; description?: string; statement_id?: string };
      }>;
      error?: { message?: string };
    }

    let finalMsg: GenieMessagePayload | null = null;
    const deadline = Date.now() + 90_000;
    let pollCount = 0;
    while (Date.now() < deadline) {
      pollCount += 1;
      const polled = await databricksFetch<GenieMessagePayload>(
        cfg,
        "GET",
        `/api/2.0/genie/spaces/${cfg.spaceId}/conversations/${convId}/messages/${messageId}`
      );
      finalMsg = polled;
      if (polled.status === "COMPLETED") break;
      if (polled.status === "FAILED" || polled.status === "CANCELLED") {
        throw new Error(polled.error?.message || `Genie query ${polled.status}`);
      }
      onProgress?.(
        "executing",
        polled.status === "EXECUTING_QUERY"
          ? "Executing SQL on Databricks Serverless Warehouse..."
          : `Genie reasoning & generating Metric View SQL (${Math.round((Date.now() - startedAt) / 1000)}s)...`
      );
      await new Promise((r) => setTimeout(r, pollCount < 4 ? 650 : 900));
    }

    if (!finalMsg || finalMsg.status !== "COMPLETED") {
      throw new Error("Timed out waiting for Databricks Genie response.");
    }

    let sql = "";
    let textAnswer = "";
    let columns: string[] = [];
    let rows: Array<Record<string, string | number | null>> = [];

    for (const att of finalMsg.attachments || []) {
      if (att.text?.content) {
        textAnswer += (textAnswer ? "\n\n" : "") + att.text.content;
      }
      if (att.query?.query) {
        sql = att.query.query;
        if (att.query.description && !textAnswer) {
          textAnswer = att.query.description;
        }
        if (att.attachment_id) {
          try {
            const qr = await databricksFetch<{
              statement_response?: {
                manifest?: { schema?: { columns?: Array<{ name: string }> } };
                result?: { data_array?: Array<Array<string | number | null>> };
              };
            }>(
              cfg,
              "GET",
              `/api/2.0/genie/spaces/${cfg.spaceId}/conversations/${convId}/messages/${messageId}/attachments/${att.attachment_id}/query-result`
            );
            const schemaCols = qr.statement_response?.manifest?.schema?.columns || [];
            columns = schemaCols.map((c) => c.name);
            const rawArr = qr.statement_response?.result?.data_array || [];
            rows = rawArr.map((arr) => {
              const obj: Record<string, string | number | null> = {};
              columns.forEach((col, i) => {
                const val = arr[i];
                const num =
                  typeof val === "string" && val !== "" && !Number.isNaN(Number(val))
                    ? Number(val)
                    : val;
                obj[col] = num ?? null;
              });
              return obj;
            });
          } catch {
            // Query result may be empty
          }
        }
      }
    }

    const sqlLower = sql.toLowerCase();
    const metricViewUsed = sqlLower.includes("mv_quarterly")
      ? "tenetic.semantic.mv_quarterly_property_performance"
      : sqlLower.includes("mv_comscore_audience")
        ? "tenetic.semantic.mv_comscore_audience"
        : "tenetic.semantic.mv_executive_property_rankings";

    const numericCol = columns.find((c) => rows.length > 0 && typeof rows[0][c] === "number");
    const labelCol = columns.find((c) => rows.length > 0 && typeof rows[0][c] === "string");
    const isTrend = columns.some((c) => c.includes("month") || c.includes("date"));

    return {
      mode: "databricks_live",
      conversationId: convId,
      messageId,
      question,
      answer: textAnswer || `Executed Genie query returning ${rows.length} row(s).`,
      sql,
      metricViewUsed,
      grainGuardrails: [
        `Queried Databricks Genie Space ${cfg.spaceId} via Conversation REST API`,
        "Strictly governed by Unity Catalog Metric Views (tenetic.semantic.*)",
      ],
      columns,
      rows,
      chartType: numericCol && labelCol && rows.length > 1 ? (isTrend ? "line" : "bar") : "none",
      chartConfig:
        numericCol && labelCol
          ? { xKey: labelCol, yKey: numericCol, yLabel: numericCol }
          : undefined,
      executionMs: Date.now() - startedAt,
    };
  } catch (restErr) {
    // Fallback to Databricks Managed MCP Endpoint
    const mcpResult = await askViaMcpFallback(cfg, question);
    if (mcpResult) {
      return {
        mode: "databricks_live",
        conversationId: convId || `mcp_${Date.now()}`,
        messageId: messageId || `mcp_msg_${Date.now()}`,
        question,
        answer: mcpResult.answer,
        sql: "-- Executed via Databricks Managed MCP Endpoint (/api/2.0/mcp/genie/" + cfg.spaceId + ")",
        metricViewUsed: "tenetic.semantic.mv_comscore_audience",
        grainGuardrails: [
          `Executed via Databricks Managed MCP fallback on Space ${cfg.spaceId}`,
        ],
        columns: [],
        rows: [],
        chartType: "none",
        executionMs: Date.now() - startedAt,
      };
    }
    throw restErr;
  }
}

export async function sendGenieFeedback(
  conversationId: string,
  messageId: string,
  rating: "POSITIVE" | "NEGATIVE",
  targetSpaceId?: string
): Promise<{ sent: boolean }> {
  const cfg = getDatabricksConfig(targetSpaceId);
  if (!cfg.configured) return { sent: false };
  await databricksFetch(
    cfg,
    "POST",
    `/api/2.0/genie/spaces/${cfg.spaceId}/conversations/${conversationId}/messages/${messageId}/feedback`,
    { rating }
  );
  return { sent: true };
}
