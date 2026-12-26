import {
  COMSCORE_DATASET,
  LATEST_MONTH,
  PROPERTIES,
  GEOGRAPHIES,
  PLATFORMS,
  SEGMENTS,
  updateDatasetRowLive,
  type ComscoreMetricRow,
} from "../data/comscoreDataset.js";
import { getDatabricksConfig } from "./databricksGenieClient.js";

export interface SupabaseConfig {
  url: string;
  key: string;
  configured: boolean;
}

export function getSupabaseConfig(): SupabaseConfig {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const configured =
    Boolean(url && key) &&
    !url.includes("your-project-ref") &&
    !key.includes("your-supabase");
  return { url, key, configured };
}

export interface LiveFeedFilter {
  geo_code?: string;
  platform_code?: string;
  segment_code?: string;
  category_code?: string;
  report_date?: string;
  limit?: number;
}

function assertSafeIdentifier(val: string, field: string): string {
  if (!/^[A-Za-z0-9_]{1,64}$/.test(val)) {
    throw new Error(`Invalid ${field}: ${val}`);
  }
  return val;
}

function assertSafeDate(val: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    throw new Error(`Invalid report_date: ${val}`);
  }
  return val;
}

async function fetchLiveFromDatabricksSql(params: {
  geo: string;
  platform: string;
  segment: string;
  reportDate: string;
  categoryCode?: string;
  limit: number;
}): Promise<{ rows: ComscoreMetricRow[]; totalCount: number }> {
  const dbCfg = getDatabricksConfig();
  if (!dbCfg.host || !dbCfg.token || !dbCfg.warehouseId) {
    throw new Error("Databricks SQL Warehouse is not configured.");
  }

  const catalog = assertSafeIdentifier((process.env.DATABRICKS_CATALOG || "tenetic").trim(), "catalog");
  const geo = assertSafeIdentifier(params.geo, "geo_code");
  const platform = assertSafeIdentifier(params.platform, "platform_code");
  const segment = assertSafeIdentifier(params.segment, "segment_code");
  const reportDate = assertSafeDate(params.reportDate);
  const categoryClause =
    params.categoryCode && params.categoryCode !== "ALL"
      ? ` AND category_code = '${assertSafeIdentifier(params.categoryCode, "category_code")}'`
      : "";
  const limit = Math.max(1, Math.min(200, Math.floor(params.limit || 50)));

  const statement = `
    SELECT
      CAST(report_month AS STRING) AS report_date,
      month_label,
      quarter_label,
      property_code,
      property_name,
      parent_company,
      category_code,
      category_name,
      geo_code,
      geo_name,
      region_group,
      total_internet_population,
      platform_code,
      platform_name,
      is_platform_rollup,
      segment_code,
      segment_name,
      is_total_audience,
      unique_visitors,
      total_visits,
      total_minutes,
      page_views,
      avg_daily_visitors,
      reach_pct AS estimated_reach_pct,
      avg_minutes_per_visitor
    FROM ${catalog}.platinum.platinum_property_monthly_kpi
    WHERE geo_code = '${geo}'
      AND platform_code = '${platform}'
      AND segment_code = '${segment}'
      AND report_month = '${reportDate}'${categoryClause}
    ORDER BY unique_visitors DESC
    LIMIT ${limit}
  `.trim();

  const res = await fetch(`${dbCfg.host}/api/2.0/sql/statements`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${dbCfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      warehouse_id: dbCfg.warehouseId,
      statement,
      wait_timeout: "25s",
      disposition: "INLINE",
    }),
    signal: AbortSignal.timeout(28000),
  });
  if (!res.ok) {
    throw new Error(`Databricks SQL API error (${res.status}): ${await res.text()}`);
  }
  const payload = (await res.json()) as {
    status?: { state?: string; error?: { message?: string } };
    result?: { data_array?: Array<Array<string | number | boolean | null>> };
    manifest?: { schema?: { columns?: Array<{ name: string }> } };
  };
  if (payload.status?.state !== "SUCCEEDED") {
    throw new Error(payload.status?.error?.message || `Databricks SQL state: ${payload.status?.state}`);
  }

  const cols = (payload.manifest?.schema?.columns || []).map((c) => c.name);
  const rawArr = payload.result?.data_array || [];
  const rows: ComscoreMetricRow[] = rawArr.map((arr, idx) => {
    const rec: Record<string, string | number | boolean | null> = {};
    cols.forEach((col, i) => {
      rec[col] = arr[i] ?? null;
    });
    const uv = Number(rec.unique_visitors ?? 0);
    const mins = Number(rec.total_minutes ?? 0);
    return {
      record_id: `db_${String(rec.report_date ?? reportDate)}_${String(rec.property_code ?? idx)}`,
      report_date: String(rec.report_date ?? reportDate),
      month_label: String(rec.month_label ?? reportDate.slice(0, 7)),
      quarter_label: String(rec.quarter_label ?? ""),
      property_code: String(rec.property_code ?? ""),
      property_name: String(rec.property_name ?? ""),
      parent_company: String(rec.parent_company ?? ""),
      category_code: String(rec.category_code ?? ""),
      category_name: String(rec.category_name ?? ""),
      geo_code: String(rec.geo_code ?? ""),
      geo_name: String(rec.geo_name ?? ""),
      region_group: String(rec.region_group ?? ""),
      total_internet_population: Number(rec.total_internet_population ?? 0),
      platform_code: String(rec.platform_code ?? ""),
      platform_name: String(rec.platform_name ?? ""),
      is_platform_rollup: rec.is_platform_rollup === true || rec.is_platform_rollup === "true",
      segment_code: String(rec.segment_code ?? ""),
      segment_name: String(rec.segment_name ?? ""),
      is_total_audience: rec.is_total_audience === true || rec.is_total_audience === "true",
      unique_visitors: uv,
      total_visits: Number(rec.total_visits ?? 0),
      total_minutes: mins,
      page_views: Number(rec.page_views ?? 0),
      avg_daily_visitors: Number(rec.avg_daily_visitors ?? 0),
      estimated_reach_pct: Number(rec.estimated_reach_pct ?? 0),
      avg_minutes_per_visitor:
        rec.avg_minutes_per_visitor !== null && rec.avg_minutes_per_visitor !== undefined
          ? Number(rec.avg_minutes_per_visitor)
          : uv > 0
            ? Number((mins / uv).toFixed(2))
            : 0,
      source_batch_id: "databricks_platinum_live",
      ingested_at: new Date().toISOString(),
    };
  });

  return { rows, totalCount: rows.length };
}

export async function fetchLiveComscoreFeed(filter: LiveFeedFilter): Promise<{
  mode: "supabase_live" | "databricks_sql" | "local_dataset";
  rows: ComscoreMetricRow[];
  totalCount: number;
}> {
  const cfg = getSupabaseConfig();
  const geo = filter.geo_code || "US";
  const platform = filter.platform_code || "TOTAL_DIGITAL";
  const segment = filter.segment_code || "TOTAL_18P";
  const reportDate = filter.report_date || LATEST_MONTH;
  const limit = Math.min(filter.limit || 50, 200);
  const forceSandbox = process.env.TENETIC_MODE === "sandbox";
  const forceLive = process.env.TENETIC_MODE === "live";

  let supabaseError: unknown = null;
  if (cfg.configured && !forceSandbox) {
    try {
      const params = new URLSearchParams({
        select: "*",
        geo_code: `eq.${geo}`,
        platform_code: `eq.${platform}`,
        segment_code: `eq.${segment}`,
        report_date: `eq.${reportDate}`,
        order: "unique_visitors.desc",
        limit: String(limit),
      });
      if (filter.category_code && filter.category_code !== "ALL") {
        params.set("category_code", `eq.${filter.category_code}`);
      }

      const res = await fetch(`${cfg.url}/rest/v1/v_live_comscore_feed?${params.toString()}`, {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          Prefer: "count=exact",
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) {
        throw new Error(`Supabase REST API error (${res.status}): ${await res.text()}`);
      }
      const rawRows = (await res.json()) as Array<Record<string, unknown>>;
      const rows: ComscoreMetricRow[] = rawRows.map((r) => {
        const uv = Number(r.unique_visitors ?? 0);
        const mins = Number(r.total_minutes ?? 0);
        const dateStr = String(r.report_date ?? reportDate);
        const [y, m] = dateStr.split("-").map(Number);
        return {
          record_id: String(r.record_id ?? ""),
          report_date: dateStr,
          month_label: dateStr.slice(0, 7),
          quarter_label: `${y}-Q${Math.floor((m - 1) / 3) + 1}`,
          property_code: String(r.property_code ?? ""),
          property_name: String(r.property_name ?? r.property_code ?? ""),
          parent_company: String(r.parent_company ?? ""),
          category_code: String(r.category_code ?? ""),
          category_name: String(r.category_name ?? ""),
          geo_code: String(r.geo_code ?? ""),
          geo_name: String(r.geo_name ?? ""),
          region_group: String(r.region_group ?? ""),
          total_internet_population: Number(r.total_internet_population ?? 0),
          platform_code: String(r.platform_code ?? ""),
          platform_name: String(r.platform_name ?? ""),
          is_platform_rollup: Boolean(r.is_platform_rollup),
          segment_code: String(r.segment_code ?? ""),
          segment_name: String(r.segment_name ?? ""),
          is_total_audience: Boolean(r.is_total_audience),
          unique_visitors: uv,
          total_visits: Number(r.total_visits ?? 0),
          total_minutes: mins,
          page_views: Number(r.page_views ?? 0),
          avg_daily_visitors: Number(r.avg_daily_visitors ?? 0),
          estimated_reach_pct: Number(r.estimated_reach_pct ?? 0),
          avg_minutes_per_visitor: uv > 0 ? Number((mins / uv).toFixed(2)) : 0,
          source_batch_id: String(r.source_batch_id ?? "supabase"),
          ingested_at: String(r.ingested_at ?? ""),
        };
      });
      return { mode: "supabase_live", rows, totalCount: rows.length };
    } catch (err) {
      supabaseError = err;
      console.warn(
        "[Supabase] Live REST unreachable, checking Live Databricks SQL Warehouse:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (!forceSandbox) {
    try {
      const dbRes = await fetchLiveFromDatabricksSql({
        geo,
        platform,
        segment,
        reportDate,
        categoryCode: filter.category_code,
        limit,
      });
      return { mode: "databricks_sql", ...dbRes };
    } catch (dbErr) {
      if (forceLive) {
        throw new Error(
          `Live telemetry unavailable (Supabase: ${
            supabaseError instanceof Error ? supabaseError.message : "not configured"
          }; Databricks SQL: ${dbErr instanceof Error ? dbErr.message : String(dbErr)})`
        );
      }
      console.warn(
        "[Databricks SQL] Live SQL fallback unavailable:",
        dbErr instanceof Error ? dbErr.message : String(dbErr)
      );
    }
  }

  if (forceLive) {
    throw new Error("TENETIC_MODE=live forbids local_dataset fallback.");
  }

  const filtered = COMSCORE_DATASET.filter((r) => {
    if (r.geo_code !== geo) return false;
    if (r.platform_code !== platform) return false;
    if (r.segment_code !== segment) return false;
    if (r.report_date !== reportDate) return false;
    if (filter.category_code && filter.category_code !== "ALL" && r.category_code !== filter.category_code) {
      return false;
    }
    return true;
  }).sort((a, b) => b.unique_visitors - a.unique_visitors);

  return {
    mode: "local_dataset",
    rows: filtered.slice(0, limit),
    totalCount: filtered.length,
  };
}

export async function pushLiveBatchToSupabase(payload: {
  property_code: string;
  geo_code: string;
  platform_code: string;
  segment_code: string;
  unique_visitors: number;
  total_visits: number;
  total_minutes: number;
}): Promise<{
  mode: "supabase_live" | "local_dataset";
  record: ComscoreMetricRow;
}> {
  const cfg = getSupabaseConfig();
  const prop = PROPERTIES.find((p) => p.property_code === payload.property_code);
  if (!prop) throw new Error(`Unknown property_code: ${payload.property_code}`);

  if (cfg.configured && process.env.TENETIC_MODE !== "sandbox") {
    const batchId = `live_ui_${Date.now()}`;
    const body = [
      {
        source_record_key: `${LATEST_MONTH}|${payload.property_code}|${payload.geo_code}|${payload.platform_code}|${payload.segment_code}|${Date.now()}`,
        report_date: LATEST_MONTH,
        grain_level: "MONTHLY",
        property_code: payload.property_code,
        category_code: prop.category_code,
        geo_code: payload.geo_code,
        platform_code: payload.platform_code,
        segment_code: payload.segment_code,
        unique_visitors: payload.unique_visitors,
        total_visits: payload.total_visits,
        total_minutes: payload.total_minutes,
        page_views: Math.round(payload.total_visits * 2.3),
        avg_daily_visitors: Math.round(payload.unique_visitors / 8.5),
        source_batch_id: batchId,
      },
    ];
    const res = await fetch(`${cfg.url}/rest/v1/comscore_audience_metrics`, {
      method: "POST",
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Supabase insert error (${res.status}): ${await res.text()}`);
    }
    const geoObj = GEOGRAPHIES.find((g) => g.geo_code === payload.geo_code)!;
    const platObj = PLATFORMS.find((p) => p.platform_code === payload.platform_code)!;
    const segObj = SEGMENTS.find((s) => s.segment_code === payload.segment_code)!;
    return {
      mode: "supabase_live",
      record: {
        record_id: batchId,
        report_date: LATEST_MONTH,
        month_label: LATEST_MONTH.slice(0, 7),
        quarter_label: "2026-Q4",
        property_code: prop.property_code,
        property_name: prop.property_name,
        parent_company: prop.parent_company,
        category_code: prop.category_code,
        category_name: prop.category_code,
        geo_code: geoObj.geo_code,
        geo_name: geoObj.geo_name,
        region_group: geoObj.region_group,
        total_internet_population: geoObj.total_internet_population,
        platform_code: platObj.platform_code,
        platform_name: platObj.platform_name,
        is_platform_rollup: platObj.is_rollup,
        segment_code: segObj.segment_code,
        segment_name: segObj.segment_name,
        is_total_audience: segObj.is_total_audience,
        unique_visitors: payload.unique_visitors,
        total_visits: payload.total_visits,
        total_minutes: payload.total_minutes,
        page_views: Math.round(payload.total_visits * 2.3),
        avg_daily_visitors: Math.round(payload.unique_visitors / 8.5),
        estimated_reach_pct: Number(
          ((payload.unique_visitors / geoObj.total_internet_population) * 100).toFixed(2)
        ),
        avg_minutes_per_visitor: Number(
          (payload.total_minutes / Math.max(1, payload.unique_visitors)).toFixed(2)
        ),
        source_batch_id: batchId,
        ingested_at: new Date().toISOString(),
      },
    };
  }

  if (process.env.TENETIC_MODE === "live") {
    throw new Error("TENETIC_MODE=live requires a reachable Supabase instance for live inserts.");
  }

  const updated = updateDatasetRowLive(payload);
  if (!updated) {
    throw new Error("Matching slice not found in local dataset");
  }
  return { mode: "local_dataset", record: updated };
}
