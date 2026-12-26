import {
  COMSCORE_DATASET,
  GEOGRAPHIES,
  LATEST_COMPLETED_QUARTER,
  LATEST_MONTH,
  PREVIOUS_MONTH,
  PROPERTIES,
  CATEGORIES,
  type ComscoreMetricRow,
} from "../data/comscoreDataset.js";
import type { GenieQueryResponse } from "./databricksGenieClient.js";

function formatMillions(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function detectGeo(q: string): { geo_code: string; geo_name: string } {
  if (/\b(uk|united kingdom|britain|england)\b/i.test(q)) {
    return { geo_code: "UK", geo_name: "United Kingdom" };
  }
  if (/\b(india|in)\b/i.test(q) && /\bindia\b/i.test(q)) {
    return { geo_code: "IN", geo_name: "India" };
  }
  if (/\b(canada|ca)\b/i.test(q) && /\bcanada\b/i.test(q)) {
    return { geo_code: "CA", geo_name: "Canada" };
  }
  if (/\b(germany|de)\b/i.test(q) && /\bgermany\b/i.test(q)) {
    return { geo_code: "DE", geo_name: "Germany" };
  }
  return { geo_code: "US", geo_name: "United States" };
}

function detectCategory(q: string): { category_code: string; category_name: string } | null {
  for (const cat of CATEGORIES) {
    const tokens = cat.category_name.toLowerCase().split(/\s+&\s+|\s+/);
    if (tokens.some((t) => t.length > 3 && q.toLowerCase().includes(t))) {
      return { category_code: cat.category_code, category_name: cat.category_name };
    }
  }
  return null;
}

function detectProperty(q: string): { property_code: string; property_name: string } | null {
  const lower = q.toLowerCase();
  for (const p of PROPERTIES) {
    const firstWord = p.property_name.split(" ")[0].toLowerCase();
    if (lower.includes(p.property_name.toLowerCase()) || lower.includes(firstWord)) {
      return { property_code: p.property_code, property_name: p.property_name };
    }
  }
  return null;
}

function detectTopN(q: string): number | null {
  if (/\b(top\s*five|top\s*5)\b/i.test(q)) return 5;
  if (/\b(top\s*three|top\s*3)\b/i.test(q)) return 3;
  if (/\b(top\s*ten|top\s*10)\b/i.test(q)) return 10;
  const match = q.match(/\btop\s+(\d+)\b/i);
  if (match) return Math.min(Number(match[1]), 10);
  if (/\b(which property|highest|best|top property|leading)\b/i.test(q)) return 1;
  return null;
}

function enrichMonthlyRows(geoCode: string, reportDate: string, categoryCode?: string) {
  const current = COMSCORE_DATASET.filter(
    (r) =>
      r.report_date === reportDate &&
      r.geo_code === geoCode &&
      r.platform_code === "TOTAL_DIGITAL" &&
      r.segment_code === "TOTAL_18P" &&
      (!categoryCode || r.category_code === categoryCode)
  );

  const catTotals = new Map<string, number>();
  for (const r of COMSCORE_DATASET) {
    if (
      r.report_date === reportDate &&
      r.geo_code === geoCode &&
      r.platform_code === "TOTAL_DIGITAL" &&
      r.segment_code === "TOTAL_18P"
    ) {
      catTotals.set(r.category_code, (catTotals.get(r.category_code) || 0) + r.unique_visitors);
    }
  }

  return current.map((r) => {
    const prevMo = COMSCORE_DATASET.find(
      (x) =>
        x.report_date === PREVIOUS_MONTH &&
        x.property_code === r.property_code &&
        x.geo_code === r.geo_code &&
        x.platform_code === r.platform_code &&
        x.segment_code === r.segment_code
    );
    const prevYr = COMSCORE_DATASET.find(
      (x) =>
        x.report_date === "2025-12-01" &&
        x.property_code === r.property_code &&
        x.geo_code === r.geo_code &&
        x.platform_code === r.platform_code &&
        x.segment_code === r.segment_code
    );
    const momPct = prevMo
      ? Number((((r.unique_visitors - prevMo.unique_visitors) / prevMo.unique_visitors) * 100).toFixed(2))
      : 0;
    const yoyPct = prevYr
      ? Number((((r.unique_visitors - prevYr.unique_visitors) / prevYr.unique_visitors) * 100).toFixed(2))
      : 0;
    const catTotal = catTotals.get(r.category_code) || r.unique_visitors;
    const sharePct = Number(((r.unique_visitors / catTotal) * 100).toFixed(2));
    return {
      ...r,
      mom_growth_pct: momPct,
      yoy_growth_pct: yoyPct,
      category_share_pct: sharePct,
    };
  });
}

export function runSemanticSandboxGenie(
  question: string,
  conversationId?: string
): GenieQueryResponse {
  const startedAt = Date.now();
  const q = question.trim();
  const lower = q.toLowerCase();
  const convId = conversationId || `conv_${Date.now().toString(36)}`;
  const msgId = `msg_${Math.random().toString(36).slice(2, 10)}`;

  const geo = detectGeo(q);
  const category = detectCategory(q);
  const property = detectProperty(q);

  // 1. Platform Breakdown Query
  if (/\b(platforms?|desktop|mobile|ctv|connected tv|devices?)\b/i.test(lower)) {
    const targetProp = property || { property_code: "STREAMPULSE", property_name: "StreamPulse Video" };
    const rows = COMSCORE_DATASET.filter(
      (r) =>
        r.report_date === LATEST_MONTH &&
        r.geo_code === geo.geo_code &&
        r.property_code === targetProp.property_code &&
        r.segment_code === "TOTAL_18P" &&
        !r.is_platform_rollup
    )
      .sort((a, b) => b.unique_visitors - a.unique_visitors)
      .map((r) => ({
        platform_name: r.platform_name,
        unique_visitors: r.unique_visitors,
        total_visits: r.total_visits,
        avg_minutes_per_visitor: r.avg_minutes_per_visitor,
        reach_pct: r.estimated_reach_pct,
      }));

    const leader = rows[0];
    return {
      mode: "semantic_sandbox",
      conversationId: convId,
      messageId: msgId,
      question,
      answer: `For **${targetProp.property_name}** in **${geo.geo_name}** (Dec 2026, Adults 18+), **${leader.platform_name}** led component platforms with **${formatMillions(leader.unique_visitors)}** unique visitors (${leader.reach_pct}% reach) and **${leader.avg_minutes_per_visitor} min/visitor**. Deduplicated Total Digital rollup was excluded to prevent double-counting.`,
      sql: `SELECT\n  platform_name,\n  unique_visitors,\n  total_visits,\n  avg_minutes_per_visitor,\n  avg_reach_pct AS reach_pct\nFROM tenetic.semantic.mv_comscore_audience\nWHERE is_latest_month = TRUE\n  AND property_code = '${targetProp.property_code}'\n  AND geo_code = '${geo.geo_code}'\n  AND segment_code = 'TOTAL_18P'\n  AND is_platform_rollup = FALSE\nGROUP BY platform_name\nORDER BY unique_visitors DESC;`,
      metricViewUsed: "tenetic.semantic.mv_comscore_audience",
      grainGuardrails: [
        "Excluded TOTAL_DIGITAL rollup (is_platform_rollup = FALSE) so component platforms are not double-counted",
        "Scoped to segment_code = 'TOTAL_18P' (Total Audience 18+)",
        "Computed avg_minutes_per_visitor via composable MEASURE(total_minutes) / MEASURE(unique_visitors)",
      ],
      columns: ["platform_name", "unique_visitors", "total_visits", "avg_minutes_per_visitor", "reach_pct"],
      rows,
      chartType: "bar",
      chartConfig: { xKey: "platform_name", yKey: "unique_visitors", yLabel: "Unique Visitors" },
      executionMs: Date.now() - startedAt + 18,
    };
  }

  // 2. Quarterly Analysis ("last quarter")
  if (/\b(quarter|q1|q2|q3|q4|quarterly)\b/i.test(lower)) {
    const qRows = COMSCORE_DATASET.filter(
      (r) =>
        r.quarter_label === LATEST_COMPLETED_QUARTER &&
        r.geo_code === geo.geo_code &&
        r.platform_code === "TOTAL_DIGITAL" &&
        r.segment_code === "TOTAL_18P" &&
        (!category || r.category_code === category.category_code)
    );

    const prevQuarterRows = COMSCORE_DATASET.filter(
      (r) =>
        r.quarter_label === "2026-Q2" &&
        r.geo_code === geo.geo_code &&
        r.platform_code === "TOTAL_DIGITAL" &&
        r.segment_code === "TOTAL_18P"
    );

    const grouped = new Map<string, ComscoreMetricRow[]>();
    for (const r of qRows) {
      const list = grouped.get(r.property_code) || [];
      list.push(r);
      grouped.set(r.property_code, list);
    }

    const summary = Array.from(grouped.entries())
      .map(([propCode, list]) => {
        const avgUv = Math.round(list.reduce((s, x) => s + x.unique_visitors, 0) / list.length);
        const avgReach = Number((list.reduce((s, x) => s + x.estimated_reach_pct, 0) / list.length).toFixed(2));
        const prevList = prevQuarterRows.filter((x) => x.property_code === propCode);
        const prevAvgUv = prevList.length
          ? prevList.reduce((s, x) => s + x.unique_visitors, 0) / prevList.length
          : avgUv;
        const qoq = Number((((avgUv - prevAvgUv) / prevAvgUv) * 100).toFixed(2));
        return {
          quarter_label: LATEST_COMPLETED_QUARTER,
          property_name: list[0].property_name,
          category_name: list[0].category_name,
          avg_monthly_audience: avgUv,
          avg_reach_pct: avgReach,
          avg_qoq_growth_pct: qoq,
        };
      })
      .sort((a, b) => b.avg_monthly_audience - a.avg_monthly_audience);

    const topN = detectTopN(q) ?? 5;
    const sliced = summary.slice(0, topN);
    const leader = sliced[0];

    return {
      mode: "semantic_sandbox",
      conversationId: convId,
      messageId: msgId,
      question,
      answer: `In **${LATEST_COMPLETED_QUARTER}** (last completed quarter) across **${geo.geo_name}** (Total Digital, Adults 18+), **${leader.property_name}** had the highest audience with **${formatMillions(leader.avg_monthly_audience)}** average monthly unique visitors (**${leader.avg_reach_pct}%** reach, **+${leader.avg_qoq_growth_pct}%** QoQ).`,
      sql: `SELECT\n  quarter_label,\n  property_name,\n  category_name,\n  avg_monthly_audience,\n  avg_reach_pct,\n  avg_qoq_growth_pct\nFROM tenetic.semantic.mv_quarterly_property_performance\nWHERE is_latest_completed_quarter = TRUE\n  AND geo_code = '${geo.geo_code}'\n  AND platform_code = 'TOTAL_DIGITAL'\n  AND segment_code = 'TOTAL_18P'\nGROUP BY quarter_label, property_name, category_name\nORDER BY avg_monthly_audience DESC\nLIMIT ${topN};`,
      metricViewUsed: "tenetic.semantic.mv_quarterly_property_performance",
      grainGuardrails: [
        "Used avg_monthly_audience (AVG of monthly unique visitors) instead of SUM across 3 months to avoid Comscore reach inflation",
        "Resolved 'last quarter' deterministically to latest completed quarter (2026-Q3)",
        "Applied default Total Digital + Total Audience 18+ grain guardrails",
      ],
      columns: ["quarter_label", "property_name", "category_name", "avg_monthly_audience", "avg_reach_pct", "avg_qoq_growth_pct"],
      rows: sliced,
      chartType: sliced.length > 1 ? "bar" : "none",
      chartConfig: { xKey: "property_name", yKey: "avg_monthly_audience", yLabel: "Avg Monthly Audience" },
      executionMs: Date.now() - startedAt + 21,
    };
  }

  // 3. Trend / Historical Line Query
  if (/\b(trend|history|historical|over time|monthly trend|12 months|trajectory)\b/i.test(lower)) {
    const targetProp = property || { property_code: "STREAMPULSE", property_name: "StreamPulse Video" };
    const series = COMSCORE_DATASET.filter(
      (r) =>
        r.property_code === targetProp.property_code &&
        r.geo_code === geo.geo_code &&
        r.platform_code === "TOTAL_DIGITAL" &&
        r.segment_code === "TOTAL_18P"
    )
      .sort((a, b) => a.report_date.localeCompare(b.report_date))
      .map((r) => ({
        month_label: r.month_label,
        unique_visitors: r.unique_visitors,
        reach_pct: r.estimated_reach_pct,
        avg_minutes_per_visitor: r.avg_minutes_per_visitor,
      }));

    const first = series[0];
    const last = series[series.length - 1];
    const totalGrowth = Number((((last.unique_visitors - first.unique_visitors) / first.unique_visitors) * 100).toFixed(1));

    return {
      mode: "semantic_sandbox",
      conversationId: convId,
      messageId: msgId,
      question,
      answer: `Across the 15-month historical window (${first.month_label} to ${last.month_label}) in **${geo.geo_name}**, **${targetProp.property_name}** grew by **+${totalGrowth}%** from **${formatMillions(first.unique_visitors)}** to **${formatMillions(last.unique_visitors)}** unique visitors.`,
      sql: `SELECT\n  month_label,\n  unique_visitors,\n  avg_reach_pct AS reach_pct,\n  avg_minutes_per_visitor\nFROM tenetic.semantic.mv_comscore_audience\nWHERE property_code = '${targetProp.property_code}'\n  AND geo_code = '${geo.geo_code}'\n  AND platform_code = 'TOTAL_DIGITAL'\n  AND segment_code = 'TOTAL_18P'\nGROUP BY month_label\nORDER BY month_label ASC;`,
      metricViewUsed: "tenetic.semantic.mv_comscore_audience",
      grainGuardrails: [
        "Ordered chronologically at exact monthly grain (TOTAL_DIGITAL + TOTAL_18P)",
        "Preserved non-additive monthly reach % without cross-month summing",
      ],
      columns: ["month_label", "unique_visitors", "reach_pct", "avg_minutes_per_visitor"],
      rows: series,
      chartType: "line",
      chartConfig: { xKey: "month_label", yKey: "unique_visitors", yLabel: "Unique Visitors" },
      executionMs: Date.now() - startedAt + 19,
    };
  }

  // 4. Year-over-Year / Audience Change vs Last Year
  if (/\b(last year|yoy|year-over-year|year over year|growth|changed|growing)\b/i.test(lower)) {
    const enriched = enrichMonthlyRows(geo.geo_code, LATEST_MONTH, category?.category_code)
      .sort((a, b) => b.yoy_growth_pct - a.yoy_growth_pct)
      .map((r) => ({
        property_name: r.property_name,
        category_name: r.category_name,
        unique_visitors: r.unique_visitors,
        yoy_growth_pct: r.yoy_growth_pct,
        mom_growth_pct: r.mom_growth_pct,
        reach_pct: r.estimated_reach_pct,
      }));

    const topN = detectTopN(q) ?? 10;
    const sliced = enriched.slice(0, topN);
    const leader = sliced[0];

    return {
      mode: "semantic_sandbox",
      conversationId: convId,
      messageId: msgId,
      question,
      answer: `Compared with last year (Dec 2025 vs Dec 2026) in **${geo.geo_name}** (Total Digital, Adults 18+), **${leader.property_name}** recorded the strongest YoY audience growth at **+${leader.yoy_growth_pct}%** (reaching **${formatMillions(leader.unique_visitors)}** unique visitors).`,
      sql: `SELECT\n  property_name,\n  category_name,\n  audience AS unique_visitors,\n  yoy_growth_pct,\n  mom_growth_pct,\n  reach_pct\nFROM tenetic.semantic.mv_executive_property_rankings\nWHERE is_latest_month = TRUE\n  AND geo_code = '${geo.geo_code}'\nGROUP BY property_name, category_name\nORDER BY yoy_growth_pct DESC\nLIMIT ${topN};`,
      metricViewUsed: "tenetic.semantic.mv_executive_property_rankings",
      grainGuardrails: [
        "Used standardized yoy_growth_pct comparing Dec 2026 vs Dec 2025 (12-month lag)",
        "Pre-scoped to deduplicated TOTAL_DIGITAL and TOTAL_18P via mv_executive_property_rankings",
      ],
      columns: ["property_name", "category_name", "unique_visitors", "yoy_growth_pct", "mom_growth_pct", "reach_pct"],
      rows: sliced,
      chartType: "bar",
      chartConfig: { xKey: "property_name", yKey: "yoy_growth_pct", yLabel: "YoY Growth (%)" },
      executionMs: Date.now() - startedAt + 17,
    };
  }

  // 5. Category Share or Engagement / Stickiness
  if (/\b(share|market share|engagement|stickiness|minutes|time spent)\b/i.test(lower)) {
    const isEngagement = /\b(engagement|stickiness|minutes|time spent)\b/i.test(lower);
    const enriched = enrichMonthlyRows(geo.geo_code, LATEST_MONTH, category?.category_code)
      .sort((a, b) =>
        isEngagement
          ? b.avg_minutes_per_visitor - a.avg_minutes_per_visitor
          : b.category_share_pct - a.category_share_pct || b.unique_visitors - a.unique_visitors
      )
      .map((r) => ({
        property_name: r.property_name,
        category_name: r.category_name,
        unique_visitors: r.unique_visitors,
        category_share_pct: r.category_share_pct,
        engagement_minutes_per_visitor: r.avg_minutes_per_visitor,
        reach_pct: r.estimated_reach_pct,
      }));

    const leader = enriched[0];
    return {
      mode: "semantic_sandbox",
      conversationId: convId,
      messageId: msgId,
      question,
      answer: isEngagement
        ? `In **${geo.geo_name}** (Dec 2026, Total Digital), **${leader.property_name}** (${leader.category_name}) had the highest audience engagement at **${leader.engagement_minutes_per_visitor} minutes per visitor**.`
        : `In **${geo.geo_name}** (Dec 2026, Total Digital), **${leader.property_name}** leads its **${leader.category_name}** category with **${leader.category_share_pct}%** market share (**${formatMillions(leader.unique_visitors)}** unique visitors).`,
      sql: `SELECT\n  property_name,\n  category_name,\n  audience AS unique_visitors,\n  category_share_pct,\n  engagement_minutes_per_visitor,\n  reach_pct\nFROM tenetic.semantic.mv_executive_property_rankings\nWHERE is_latest_month = TRUE\n  AND geo_code = '${geo.geo_code}'${category ? `\n  AND category_name = '${category.category_name}'` : ""}\nGROUP BY property_name, category_name\nORDER BY ${isEngagement ? "engagement_minutes_per_visitor" : "category_share_pct"} DESC;`,
      metricViewUsed: "tenetic.semantic.mv_executive_property_rankings",
      grainGuardrails: [
        "Calculated category_share_pct within identical (month, category, geography, TOTAL_DIGITAL, TOTAL_18P) slice",
        "Used composable engagement definition (total_minutes / unique_visitors)",
      ],
      columns: ["property_name", "category_name", "unique_visitors", "category_share_pct", "engagement_minutes_per_visitor", "reach_pct"],
      rows: enriched,
      chartType: "bar",
      chartConfig: {
        xKey: "property_name",
        yKey: isEngagement ? "engagement_minutes_per_visitor" : "category_share_pct",
        yLabel: isEngagement ? "Minutes / Visitor" : "Category Share (%)",
      },
      executionMs: Date.now() - startedAt + 16,
    };
  }

  // 6. Geography Comparison ("across geographies / countries / regions")
  if (/\b(geography|geographies|country|countries|region|regions|market|markets)\b/i.test(lower)) {
    const targetProp = property || { property_code: "STREAMPULSE", property_name: "StreamPulse Video" };
    const rows = GEOGRAPHIES.map((g) => {
      const match = COMSCORE_DATASET.find(
        (r) =>
          r.report_date === LATEST_MONTH &&
          r.geo_code === g.geo_code &&
          r.property_code === targetProp.property_code &&
          r.platform_code === "TOTAL_DIGITAL" &&
          r.segment_code === "TOTAL_18P"
      )!;
      return {
        geo_name: g.geo_name,
        region_group: g.region_group,
        unique_visitors: match.unique_visitors,
        reach_pct: match.estimated_reach_pct,
        avg_minutes_per_visitor: match.avg_minutes_per_visitor,
      };
    }).sort((a, b) => b.unique_visitors - a.unique_visitors);

    const leader = rows[0];
    return {
      mode: "semantic_sandbox",
      conversationId: convId,
      messageId: msgId,
      question,
      answer: `Across global markets for **${targetProp.property_name}** in Dec 2026 (Total Digital, Adults 18+), **${leader.geo_name}** generated the largest audience at **${formatMillions(leader.unique_visitors)}** unique visitors (**${leader.reach_pct}%** internet reach).`,
      sql: `SELECT\n  geo_name,\n  region_group,\n  unique_visitors,\n  avg_reach_pct AS reach_pct,\n  avg_minutes_per_visitor\nFROM tenetic.semantic.mv_comscore_audience\nWHERE is_latest_month = TRUE\n  AND property_code = '${targetProp.property_code}'\n  AND platform_code = 'TOTAL_DIGITAL'\n  AND segment_code = 'TOTAL_18P'\nGROUP BY geo_name, region_group\nORDER BY unique_visitors DESC;`,
      metricViewUsed: "tenetic.semantic.mv_comscore_audience",
      grainGuardrails: [
        "Scoped to TOTAL_DIGITAL + TOTAL_18P across all 5 governed geographies",
        "Reach % normalized per geography's total_internet_population",
      ],
      columns: ["geo_name", "region_group", "unique_visitors", "reach_pct", "avg_minutes_per_visitor"],
      rows,
      chartType: "bar",
      chartConfig: { xKey: "geo_name", yKey: "unique_visitors", yLabel: "Unique Visitors" },
      executionMs: Date.now() - startedAt + 15,
    };
  }

  // 7. Default / Property Ranking ("Which property performed best this month?", "Show me the top five properties by audience", etc.)
  const targetMonth = /\blast month\b/i.test(lower) ? PREVIOUS_MONTH : LATEST_MONTH;
  const monthLabelText = targetMonth === PREVIOUS_MONTH ? "Nov 2026 (last month)" : "Dec 2026 (current month)";
  const topN = detectTopN(q) ?? 5;

  const ranked = enrichMonthlyRows(geo.geo_code, targetMonth, category?.category_code)
    .sort((a, b) => b.unique_visitors - a.unique_visitors)
    .slice(0, topN)
    .map((r, idx) => ({
      rank: idx + 1,
      property_name: r.property_name,
      category_name: r.category_name,
      audience: r.unique_visitors,
      reach_pct: r.estimated_reach_pct,
      engagement_minutes_per_visitor: r.avg_minutes_per_visitor,
      mom_growth_pct: r.mom_growth_pct,
      yoy_growth_pct: r.yoy_growth_pct,
    }));

  const leader = ranked[0];
  const answerText =
    topN === 1
      ? `In **${monthLabelText}** across **${geo.geo_name}** (Total Digital, Adults 18+), **${leader.property_name}** (${leader.category_name}) performed best with **${formatMillions(leader.audience)}** unique visitors (**${leader.reach_pct}%** reach, **${leader.engagement_minutes_per_visitor} min/visitor**, **+${leader.mom_growth_pct}%** MoM).`
      : `Here are the **top ${ranked.length} properties by audience** in **${monthLabelText}** for **${geo.geo_name}** (Total Digital, Adults 18+). **${leader.property_name}** leads at **${formatMillions(leader.audience)}** unique visitors (**${leader.reach_pct}%** reach).`;

  return {
    mode: "semantic_sandbox",
    conversationId: convId,
    messageId: msgId,
    question,
    answer: answerText,
    sql: `SELECT\n  property_name,\n  category_name,\n  audience,\n  reach_pct,\n  engagement_minutes_per_visitor,\n  mom_growth_pct,\n  yoy_growth_pct\nFROM tenetic.semantic.mv_executive_property_rankings\nWHERE ${targetMonth === LATEST_MONTH ? "is_latest_month = TRUE" : `report_month = '${targetMonth}'`}\n  AND geo_code = '${geo.geo_code}'${category ? `\n  AND category_name = '${category.category_name}'` : ""}\nGROUP BY property_name, category_name\nORDER BY audience DESC\nLIMIT ${topN};`,
    metricViewUsed: "tenetic.semantic.mv_executive_property_rankings",
    grainGuardrails: [
      "Queried semantic.mv_executive_property_rankings (pre-scoped to TOTAL_DIGITAL & TOTAL_18P)",
      `Resolved reporting window to ${monthLabelText} and market to ${geo.geo_name}`,
      "Ranked deterministically by canonical Audience (unique_visitors) DESC",
    ],
    columns: [
      "rank",
      "property_name",
      "category_name",
      "audience",
      "reach_pct",
      "engagement_minutes_per_visitor",
      "mom_growth_pct",
      "yoy_growth_pct",
    ],
    rows: ranked,
    chartType: ranked.length > 1 ? "bar" : "none",
    chartConfig: { xKey: "property_name", yKey: "audience", yLabel: "Unique Visitors" },
    executionMs: Date.now() - startedAt + 14,
  };
}
