import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import {
  CATEGORIES,
  GEOGRAPHIES,
  LATEST_MONTH,
  PLATFORMS,
  PROPERTIES,
  SEGMENTS,
} from "./data/comscoreDataset.js";
import {
  fetchLiveComscoreFeed,
  getSupabaseConfig,
  pushLiveBatchToSupabase,
} from "./services/supabaseClient.js";
import {
  askLiveDatabricksGenie,
  getDatabricksConfig,
  sendGenieFeedback,
} from "./services/databricksGenieClient.js";
import { runSemanticSandboxGenie } from "./services/semanticEngine.js";
import { listSpecialistAgents, routeQuestion } from "./services/supervisorRouter.js";
import { runValidationBenchmark } from "./services/validationService.js";

// Load .env from project root if present
const rootEnv = path.resolve(process.cwd(), "../.env");
if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
} else {
  dotenv.config();
}

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  const sb = getSupabaseConfig();
  const db = getDatabricksConfig();
  const forceSandbox = process.env.TENETIC_MODE === "sandbox";
  const specialists = listSpecialistAgents();
  const sqlLive = Boolean(db.host && db.token && db.warehouseId) && !forceSandbox;
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    teneticMode: process.env.TENETIC_MODE || "auto",
    latestReportMonth: LATEST_MONTH,
    supabase: {
      configured: (sb.configured && !forceSandbox) || sqlLive,
      mode:
        sb.configured && !forceSandbox
          ? "supabase_live"
          : sqlLive
            ? "databricks_sql"
            : "local_dataset",
    },
    databricksGenie: {
      configured: db.configured && !forceSandbox,
      mode: db.configured && !forceSandbox ? "databricks_live" : "semantic_sandbox",
      catalog: process.env.DATABRICKS_CATALOG || "tenetic",
      specialistCount: specialists.length,
    },
  });
});

app.get("/api/supervisor/agents", (_req, res) => {
  res.json({ agents: listSpecialistAgents() });
});

app.get("/api/telemetry/live", async (_req, res) => {
  try {
    const usFeed = await fetchLiveComscoreFeed({
      geo_code: "US",
      platform_code: "TOTAL_DIGITAL",
      segment_code: "TOTAL_18P",
      limit: 10,
    });
    const topProp = usFeed.rows[0];
    const totalUsVisitors = usFeed.rows.reduce((s, r) => s + r.unique_visitors, 0);
    const avgEngagement = usFeed.rows.length
      ? Number(
          (
            usFeed.rows.reduce((s, r) => s + r.avg_minutes_per_visitor, 0) /
            usFeed.rows.length
          ).toFixed(1)
        )
      : 0;
    const topEngagementRow = [...usFeed.rows].sort(
      (a, b) => b.avg_minutes_per_visitor - a.avg_minutes_per_visitor
    )[0];

    res.json({
      mode: usFeed.mode,
      latestMonth: LATEST_MONTH,
      totalUsVisitors,
      activeProperties: usFeed.rows.length,
      globalMarkets: GEOGRAPHIES.length,
      avgEngagementMinutes: avgEngagement,
      topProperty: topProp
        ? {
            name: topProp.property_name,
            visitors: topProp.unique_visitors,
            reachPct: topProp.estimated_reach_pct,
            category: topProp.category_name,
          }
        : null,
      topEngagementProperty: topEngagementRow
        ? {
            name: topEngagementRow.property_name,
            minutesPerVisitor: topEngagementRow.avg_minutes_per_visitor,
          }
        : null,
      topRows: usFeed.rows.slice(0, 5),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get("/api/supabase/dimensions", (_req, res) => {
  res.json({
    categories: CATEGORIES,
    properties: PROPERTIES,
    geographies: GEOGRAPHIES,
    platforms: PLATFORMS,
    segments: SEGMENTS,
    latestMonth: LATEST_MONTH,
  });
});

app.get("/api/supabase/live-feed", async (req, res) => {
  try {
    const data = await fetchLiveComscoreFeed({
      geo_code: typeof req.query.geo_code === "string" ? req.query.geo_code : undefined,
      platform_code:
        typeof req.query.platform_code === "string" ? req.query.platform_code : undefined,
      segment_code: typeof req.query.segment_code === "string" ? req.query.segment_code : undefined,
      category_code:
        typeof req.query.category_code === "string" ? req.query.category_code : undefined,
      report_date: typeof req.query.report_date === "string" ? req.query.report_date : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post("/api/supabase/push-live", async (req, res) => {
  try {
    const {
      property_code = "STREAMPULSE",
      geo_code = "US",
      platform_code = "TOTAL_DIGITAL",
      segment_code = "TOTAL_18P",
      unique_visitors,
      total_visits,
      total_minutes,
    } = req.body || {};

    if (!unique_visitors || Number(unique_visitors) <= 0) {
      res.status(400).json({ error: "unique_visitors must be a positive integer." });
      return;
    }

    const result = await pushLiveBatchToSupabase({
      property_code,
      geo_code,
      platform_code,
      segment_code,
      unique_visitors: Number(unique_visitors),
      total_visits: Number(total_visits || Math.round(Number(unique_visitors) * 2.8)),
      total_minutes: Number(total_minutes || Math.round(Number(unique_visitors) * 42)),
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

type SpeedMode = "hybrid" | "instant" | "live_genie";

interface CacheEntry {
  expiresAt: number;
  payload: Record<string, unknown>;
}

const genieResponseCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function executeSupervisorQuery(
  params: {
    question: string;
    conversationId?: string;
    conversationSpaceId?: string;
    domain?: string;
    speedMode?: SpeedMode;
    bypassCache?: boolean;
  },
  onProgress?: (stage: string, detail: string, extra?: Record<string, unknown>) => void
) {
  const startedAt = Date.now();
  const trimmed = params.question.trim();
  const speedMode: SpeedMode =
    params.speedMode === "instant" || params.speedMode === "live_genie"
      ? params.speedMode
      : "hybrid";

  const routing = routeQuestion(trimmed, params.domain);
  onProgress?.("routed", `Routed to ${routing.specialistName}`, {
    domain: routing.domain,
    specialistName: routing.specialistName,
    shortLabel: routing.shortLabel,
    badgeColor: routing.badgeColor,
    spaceId: routing.spaceId || "sandbox",
    matchedKeywords: routing.matchedKeywords,
  });

  const cacheKey = `${routing.domain}::${routing.spaceId}::${trimmed.toLowerCase()}`;
  const cached = !params.bypassCache ? genieResponseCache.get(cacheKey) : undefined;
  if (speedMode === "hybrid" && cached && cached.expiresAt > Date.now()) {
    return {
      ...cached.payload,
      executionMs: Math.max(1, Date.now() - startedAt),
      supervisor: {
        ...(cached.payload.supervisor as Record<string, unknown>),
        cached: true,
        transport: "verified_cache",
        speedMode,
      },
    };
  }

  const dbCfg = getDatabricksConfig(routing.spaceId);
  const forceLive = process.env.TENETIC_MODE === "live";
  const forceSandbox = process.env.TENETIC_MODE === "sandbox";
  if (forceLive && !dbCfg.configured) {
    throw new Error("TENETIC_MODE=live requires Databricks Genie credentials to be configured.");
  }
  const useLive = !forceSandbox && dbCfg.configured && (forceLive || speedMode !== "instant");

  const safeConversationId =
    params.conversationId && params.conversationSpaceId === routing.spaceId
      ? params.conversationId
      : undefined;

  const response = useLive
    ? await askLiveDatabricksGenie(trimmed, safeConversationId, routing.spaceId, onProgress)
    : runSemanticSandboxGenie(trimmed, safeConversationId);

  const transport =
    response.mode === "semantic_sandbox"
      ? "semantic_sandbox"
      : response.sql.includes("Databricks Managed MCP")
        ? "databricks_mcp"
        : "genie_rest_api";

  const enriched = {
    ...response,
    supervisor: {
      domain: routing.domain,
      specialistName: routing.specialistName,
      shortLabel: routing.shortLabel,
      badgeColor: routing.badgeColor,
      spaceId: routing.spaceId || "sandbox",
      routingTier: routing.routingTier,
      matchedKeywords: routing.matchedKeywords,
      transport,
      cached: false,
      speedMode,
      followUps: routing.followUps,
    },
  };

  if (useLive) {
    genieResponseCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      payload: enriched,
    });
  }

  return enriched;
}

async function handleSupervisorAsk(req: express.Request, res: express.Response) {
  try {
    const { question, conversationId, conversationSpaceId, domain, speedMode, bypassCache } =
      req.body || {};
    if (!question || typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "question is required." });
      return;
    }
    const result = await executeSupervisorQuery({
      question,
      conversationId,
      conversationSpaceId,
      domain: typeof domain === "string" ? domain : undefined,
      speedMode,
      bypassCache: Boolean(bypassCache),
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}

app.post("/api/supervisor/ask", handleSupervisorAsk);
app.post("/api/genie/ask", handleSupervisorAsk);

app.post("/api/supervisor/ask-stream", async (req, res) => {
  const { question, conversationId, conversationSpaceId, domain, speedMode, bypassCache } =
    req.body || {};
  if (!question || typeof question !== "string" || !question.trim()) {
    res.status(400).json({ error: "question is required." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await executeSupervisorQuery(
      {
        question,
        conversationId,
        conversationSpaceId,
        domain: typeof domain === "string" ? domain : undefined,
        speedMode,
        bypassCache: Boolean(bypassCache),
      },
      (stage, detail, extra) => sendEvent("progress", { stage, detail, ...extra })
    );
    sendEvent("result", result);
    res.end();
  } catch (err) {
    sendEvent("error", { error: err instanceof Error ? err.message : String(err) });
    res.end();
  }
});

app.post("/api/genie/feedback", async (req, res) => {
  try {
    const { conversationId, messageId, rating, spaceId } = req.body || {};
    if (!conversationId || !messageId || !rating) {
      res.status(400).json({ error: "conversationId, messageId, and rating are required." });
      return;
    }
    const result = await sendGenieFeedback(conversationId, messageId, rating, spaceId);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post("/api/genie/validate", async (_req, res) => {
  try {
    const report = await runValidationBenchmark();
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get("/api/architecture/metadata", (_req, res) => {
  res.json({
    medallionLayers: [
      {
        layer: "Live Source",
        platform: "Supabase PostgREST (/rest/v1/*)",
        tables: ["comscore_audience_metrics", "v_live_comscore_feed", "properties", "categories", "geographies", "platforms", "audience_segments"],
        purpose: "Live operational Comscore Intelligence REST API ingestion & real-time feed inspection.",
      },
      {
        layer: "Bronze",
        platform: "Databricks Delta Lake (tenetic.bronze.*)",
        tables: ["bronze_comscore_audience_metrics", "bronze_properties", "bronze_categories", "bronze_geographies", "bronze_platforms", "bronze_audience_segments"],
        purpose: "Immutable raw ingestion via Range pagination & updated_at watermarks with SHA-256 payload hashes.",
      },
      {
        layer: "Silver",
        platform: "PySpark Cleansing & Quarantine (tenetic.silver.*)",
        tables: ["silver_comscore_audience_metrics", "silver_quarantine_records", "silver_properties", "silver_geographies", "silver_platforms"],
        purpose: "Deduplicates grain, standardizes casing, validates non-negative metrics & referential integrity, quarantines anomalies.",
      },
      {
        layer: "Gold",
        platform: "Unity Catalog Star Schema (tenetic.gold.*)",
        tables: ["fact_comscore_audience_monthly", "dim_property", "dim_category", "dim_geography", "dim_platform", "dim_audience_segment", "dim_date"],
        purpose: "Conformed dimensional model with PK/FK constraints and explicit grain (Month x Property x Geo x Platform x Segment).",
      },
      {
        layer: "Platinum",
        platform: "Executive KPI Marts (tenetic.platinum.*)",
        tables: ["platinum_property_monthly_kpi", "platinum_quarterly_property_summary", "platinum_executive_rankings", "platinum_category_geo_benchmarks"],
        purpose: "Pre-computed MoM/QoQ/YoY growth, Reach %, Engagement, Category Share, and grain-safe quarterly rollups.",
      },
      {
        layer: "Semantic & Genie",
        platform: "Unity Catalog Metric Views + Databricks Genie",
        tables: ["mv_comscore_audience", "mv_quarterly_property_performance", "mv_executive_property_rankings"],
        purpose: "Centralized YAML v1.1 measures & dimensions powering natural-language Q&A without SQL complexity.",
      },
    ],
    standardizedMetrics: [
      { name: "Audience", column: "unique_visitors / audience", formula: "Deduplicated unique visitors within (Platform, Segment, Geo, Period)", guardrail: "Never sum TOTAL_DIGITAL with Desktop/Mobile/CTV; average across months for quarters." },
      { name: "Reach", column: "reach_pct", formula: "(unique_visitors / total_internet_population) * 100", guardrail: "Computed per geography's internet universe; aggregated with AVG, never SUM." },
      { name: "Engagement", column: "avg_minutes_per_visitor", formula: "MEASURE(total_minutes) / NULLIF(MEASURE(unique_visitors), 0)", guardrail: "Composable ratio defined in Unity Catalog Metric Views." },
      { name: "Growth", column: "mom_growth_pct / qoq_growth_pct / yoy_growth_pct", formula: "((current - prior) / prior) * 100", guardrail: "1-month, 1-quarter, and 12-month window lags aligned by grain." },
      { name: "Share", column: "category_market_share_pct", formula: "(property_visitors / category_total_visitors) * 100", guardrail: "Evaluated within matching Geography, Platform, and Segment." },
      { name: "Ranking", column: "audience_rank_in_geo / audience_rank_in_category", formula: "DENSE_RANK() OVER (PARTITION BY slice ORDER BY unique_visitors DESC)", guardrail: "Defaults to TOTAL_DIGITAL + TOTAL_18P when unspecified." },
    ],
  });
});

// Serve built frontend in production if present
const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`Tenetic Genie API server listening on http://localhost:${port}`);
});
