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

export async function fetchLiveComscoreFeed(filter: LiveFeedFilter): Promise<{
  mode: "supabase_live" | "local_dataset";
  rows: ComscoreMetricRow[];
  totalCount: number;
}> {
  const cfg = getSupabaseConfig();
  const geo = filter.geo_code || "US";
  const platform = filter.platform_code || "TOTAL_DIGITAL";
  const segment = filter.segment_code || "TOTAL_18P";
  const reportDate = filter.report_date || LATEST_MONTH;
  const limit = Math.min(filter.limit || 50, 200);

  if (cfg.configured && process.env.TENETIC_MODE !== "sandbox") {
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
        signal: AbortSignal.timeout(8000),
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
      if (process.env.TENETIC_MODE === "live") {
        throw err;
      }
      console.warn(
        "[Supabase] Live REST unreachable, falling back to local synchronized dataset:",
        err instanceof Error ? err.message : String(err)
      );
    }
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

  const updated = updateDatasetRowLive(payload);
  if (!updated) {
    throw new Error("Matching slice not found in local dataset");
  }
  return { mode: "local_dataset", record: updated };
}
