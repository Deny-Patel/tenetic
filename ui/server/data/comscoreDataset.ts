export interface CategoryDef {
  category_code: string;
  category_name: string;
  vertical_group: string;
}

export interface PropertyDef {
  property_code: string;
  property_name: string;
  parent_company: string;
  category_code: string;
  base_uv: number;
  monthly_growth: number;
  mins_per_visit: number;
}

export interface GeographyDef {
  geo_code: string;
  geo_name: string;
  region_group: string;
  total_internet_population: number;
  factor: number;
}

export interface PlatformDef {
  platform_code: string;
  platform_name: string;
  device_family: string;
  is_rollup: boolean;
  factor: number;
}

export interface SegmentDef {
  segment_code: string;
  segment_name: string;
  age_bracket: string;
  is_total_audience: boolean;
  factor: number;
}

export interface ComscoreMetricRow {
  record_id: string;
  report_date: string; // YYYY-MM-DD
  month_label: string; // YYYY-MM
  quarter_label: string; // YYYY-QN
  property_code: string;
  property_name: string;
  parent_company: string;
  category_code: string;
  category_name: string;
  geo_code: string;
  geo_name: string;
  region_group: string;
  total_internet_population: number;
  platform_code: string;
  platform_name: string;
  is_platform_rollup: boolean;
  segment_code: string;
  segment_name: string;
  is_total_audience: boolean;
  unique_visitors: number;
  total_visits: number;
  total_minutes: number;
  page_views: number;
  avg_daily_visitors: number;
  estimated_reach_pct: number;
  avg_minutes_per_visitor: number;
  source_batch_id: string;
  ingested_at: string;
}

export const CATEGORIES: CategoryDef[] = [
  { category_code: "NEWS", category_name: "News & Information", vertical_group: "Publishing & Media" },
  { category_code: "ENT", category_name: "Entertainment & Streaming", vertical_group: "Video & Media" },
  { category_code: "ECOM", category_name: "Retail & E-Commerce", vertical_group: "Commerce" },
  { category_code: "FIN", category_name: "Finance & Markets", vertical_group: "Financial Services" },
  { category_code: "TECH", category_name: "Technology & SaaS", vertical_group: "Technology" },
  { category_code: "SPORTS", category_name: "Sports & Live Media", vertical_group: "Publishing & Media" },
];

export const PROPERTIES: PropertyDef[] = [
  { property_code: "STREAMPULSE", property_name: "StreamPulse Video", parent_company: "StreamPulse Inc.", category_code: "ENT", base_uv: 58500000, monthly_growth: 0.034, mins_per_visit: 26.5 },
  { property_code: "NOVACOMM", property_name: "NovaCommerce Hub", parent_company: "Nova Retail Group", category_code: "ECOM", base_uv: 49000000, monthly_growth: 0.028, mins_per_visit: 9.2 },
  { property_code: "CINEMAFLUX", property_name: "CinemaFlux Plus", parent_company: "Flux Entertainment", category_code: "ENT", base_uv: 44100000, monthly_growth: 0.031, mins_per_visit: 22.8 },
  { property_code: "APEX_NEWS", property_name: "Apex Digital News", parent_company: "Apex Media Corp", category_code: "NEWS", base_uv: 42000000, monthly_growth: 0.022, mins_per_visit: 4.8 },
  { property_code: "GLOBALWIRE", property_name: "GlobalWire Media", parent_company: "GlobalWire Ltd.", category_code: "NEWS", base_uv: 35600000, monthly_growth: 0.014, mins_per_visit: 5.1 },
  { property_code: "METROSPORTS", property_name: "MetroSports Live", parent_company: "Apex Media Corp", category_code: "SPORTS", base_uv: 31200000, monthly_growth: 0.021, mins_per_visit: 11.3 },
  { property_code: "MARKETNEST", property_name: "MarketNest Direct", parent_company: "Nova Retail Group", category_code: "ECOM", base_uv: 28400000, monthly_growth: 0.017, mins_per_visit: 7.9 },
  { property_code: "FINSIGHT", property_name: "FinSight Markets", parent_company: "FinSight Holdings", category_code: "FIN", base_uv: 24500000, monthly_growth: 0.019, mins_per_visit: 7.6 },
  { property_code: "CLOUDTECH", property_name: "CloudTech Daily", parent_company: "Vanguard Digital", category_code: "TECH", base_uv: 19800000, monthly_growth: 0.026, mins_per_visit: 6.4 },
  { property_code: "WEALTHPULSE", property_name: "WealthPulse Advisory", parent_company: "FinSight Holdings", category_code: "FIN", base_uv: 16200000, monthly_growth: 0.025, mins_per_visit: 8.8 },
];

export const GEOGRAPHIES: GeographyDef[] = [
  { geo_code: "US", geo_name: "United States", region_group: "North America", total_internet_population: 278000000, factor: 1.0 },
  { geo_code: "UK", geo_name: "United Kingdom", region_group: "EMEA", total_internet_population: 62500000, factor: 0.28 },
  { geo_code: "CA", geo_name: "Canada", region_group: "North America", total_internet_population: 34500000, factor: 0.16 },
  { geo_code: "IN", geo_name: "India", region_group: "APAC", total_internet_population: 765000000, factor: 1.32 },
  { geo_code: "DE", geo_name: "Germany", region_group: "EMEA", total_internet_population: 74000000, factor: 0.24 },
];

export const PLATFORMS: PlatformDef[] = [
  { platform_code: "TOTAL_DIGITAL", platform_name: "Total Digital", device_family: "Cross-Platform Rollup", is_rollup: true, factor: 1.0 },
  { platform_code: "DESKTOP", platform_name: "Desktop", device_family: "PC / Web", is_rollup: false, factor: 0.34 },
  { platform_code: "MOBILE_WEB", platform_name: "Mobile Web", device_family: "Mobile Browser", is_rollup: false, factor: 0.42 },
  { platform_code: "MOBILE_APP", platform_name: "Mobile App", device_family: "Native Mobile", is_rollup: false, factor: 0.46 },
  { platform_code: "CTV", platform_name: "Connected TV", device_family: "Smart TV / OTT", is_rollup: false, factor: 0.19 },
];

export const SEGMENTS: SegmentDef[] = [
  { segment_code: "TOTAL_18P", segment_name: "Total Audience 18+", age_bracket: "18+", is_total_audience: true, factor: 1.0 },
  { segment_code: "ADULTS_18_34", segment_name: "Adults 18-34", age_bracket: "18-34", is_total_audience: false, factor: 0.36 },
  { segment_code: "ADULTS_35_54", segment_name: "Adults 35-54", age_bracket: "35-54", is_total_audience: false, factor: 0.41 },
  { segment_code: "ADULTS_55P", segment_name: "Adults 55+", age_bracket: "55+", is_total_audience: false, factor: 0.23 },
];

const MONTHS = [
  "2025-10-01", "2025-11-01", "2025-12-01",
  "2026-01-01", "2026-02-01", "2026-03-01",
  "2026-04-01", "2026-05-01", "2026-06-01",
  "2026-07-01", "2026-08-01", "2026-09-01",
  "2026-10-01", "2026-11-01", "2026-12-01",
];

function toQuarterLabel(dateStr: string): string {
  const [y, m] = dateStr.split("-").map(Number);
  const q = Math.floor((m - 1) / 3) + 1;
  return `${y}-Q${q}`;
}

function buildDataset(): ComscoreMetricRow[] {
  const catMap = new Map(CATEGORIES.map((c) => [c.category_code, c]));
  const rows: ComscoreMetricRow[] = [];

  MONTHS.forEach((reportDate, idx) => {
    const monthIdx = idx + 1;
    const monthLabel = reportDate.slice(0, 7);
    const quarterLabel = toQuarterLabel(reportDate);

    for (const p of PROPERTIES) {
      const cat = catMap.get(p.category_code)!;
      for (const g of GEOGRAPHIES) {
        for (const pl of PLATFORMS) {
          if (pl.platform_code === "CTV" && p.category_code !== "ENT" && p.category_code !== "SPORTS") {
            continue;
          }
          for (const s of SEGMENTS) {
            const growthMult = Math.pow(1 + p.monthly_growth, monthIdx - 1);
            const seasonality = 1 + 0.05 * Math.sin(monthIdx + p.property_code.length);
            const uv = Math.max(
              1000,
              Math.round(p.base_uv * g.factor * pl.factor * s.factor * growthMult * seasonality)
            );
            const visits = Math.max(
              2000,
              Math.round(
                p.base_uv * g.factor * pl.factor * s.factor * growthMult * (2.6 + (p.category_code.length % 3) * 0.4)
              )
            );
            const totalMinutes = Number(
              (p.base_uv * g.factor * pl.factor * s.factor * growthMult * 2.8 * p.mins_per_visit).toFixed(2)
            );
            const pageViews = Math.max(
              5000,
              Math.round(p.base_uv * g.factor * pl.factor * s.factor * growthMult * 6.4)
            );
            const avgDaily = Math.max(400, Math.round(uv / 8.5));
            const reachPct = Number(((uv / g.total_internet_population) * 100).toFixed(2));
            const avgMinPerVis = Number((totalMinutes / uv).toFixed(2));

            rows.push({
              record_id: `${reportDate}|${p.property_code}|${g.geo_code}|${pl.platform_code}|${s.segment_code}`,
              report_date: reportDate,
              month_label: monthLabel,
              quarter_label: quarterLabel,
              property_code: p.property_code,
              property_name: p.property_name,
              parent_company: p.parent_company,
              category_code: p.category_code,
              category_name: cat.category_name,
              geo_code: g.geo_code,
              geo_name: g.geo_name,
              region_group: g.region_group,
              total_internet_population: g.total_internet_population,
              platform_code: pl.platform_code,
              platform_name: pl.platform_name,
              is_platform_rollup: pl.is_rollup,
              segment_code: s.segment_code,
              segment_name: s.segment_name,
              is_total_audience: s.is_total_audience,
              unique_visitors: uv,
              total_visits: visits,
              total_minutes: totalMinutes,
              page_views: pageViews,
              avg_daily_visitors: avgDaily,
              estimated_reach_pct: reachPct,
              avg_minutes_per_visitor: avgMinPerVis,
              source_batch_id: "seed_2025_2026_v1",
              ingested_at: "2026-12-04T15:00:00Z",
            });
          }
        }
      }
    }
  });

  return rows;
}

export const COMSCORE_DATASET: ComscoreMetricRow[] = buildDataset();
export const LATEST_MONTH = MONTHS[MONTHS.length - 1]; // 2026-12-01
export const PREVIOUS_MONTH = MONTHS[MONTHS.length - 2]; // 2026-11-01
export const LATEST_COMPLETED_QUARTER = "2026-Q3"; // Prior completed quarter relative to Dec 2026
export const YEAR_AGO_MONTH = "2025-12-01";

export function updateDatasetRowLive(input: {
  property_code: string;
  geo_code: string;
  platform_code: string;
  segment_code: string;
  unique_visitors: number;
  total_visits: number;
  total_minutes: number;
}): ComscoreMetricRow | null {
  const idx = COMSCORE_DATASET.findIndex(
    (r) =>
      r.report_date === LATEST_MONTH &&
      r.property_code === input.property_code &&
      r.geo_code === input.geo_code &&
      r.platform_code === input.platform_code &&
      r.segment_code === input.segment_code
  );
  if (idx === -1) return null;
  const target = COMSCORE_DATASET[idx];
  const updated: ComscoreMetricRow = {
    ...target,
    unique_visitors: input.unique_visitors,
    total_visits: input.total_visits,
    total_minutes: input.total_minutes,
    avg_daily_visitors: Math.round(input.unique_visitors / 8.5),
    estimated_reach_pct: Number(
      ((input.unique_visitors / target.total_internet_population) * 100).toFixed(2)
    ),
    avg_minutes_per_visitor: Number(
      (input.total_minutes / Math.max(1, input.unique_visitors)).toFixed(2)
    ),
    source_batch_id: `live_ui_${Date.now()}`,
    ingested_at: new Date().toISOString(),
  };
  COMSCORE_DATASET[idx] = updated;
  return updated;
}
