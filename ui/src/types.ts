export interface HealthStatus {
  status: string;
  latestReportMonth: string;
  supabase: {
    configured: boolean;
    mode: "supabase_live" | "databricks_sql" | "local_dataset";
  };
  databricksGenie: {
    configured: boolean;
    mode: "databricks_live" | "semantic_sandbox";
    catalog: string;
    specialistCount?: number;
  };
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

export interface SpecialistAgent {
  domain: string;
  name: string;
  shortLabel: string;
  badgeColor: string;
  description: string;
  spaceId: string;
  metricViews: string[];
  sampleQuestions: string[];
}

export interface GenieResponse {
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
  };
  executionMs: number;
  supervisor?: SupervisorMetadata;
}

export interface LiveTelemetry {
  mode: "supabase_live" | "databricks_sql" | "local_dataset";
  latestMonth: string;
  totalUsVisitors: number;
  activeProperties: number;
  globalMarkets: number;
  avgEngagementMinutes: number;
  topProperty: {
    name: string;
    visitors: number;
    reachPct: number;
    category: string;
  } | null;
  topEngagementProperty: {
    name: string;
    minutesPerVisitor: number;
  } | null;
}

export interface LiveFeedRow {
  record_id: string;
  report_date: string;
  month_label: string;
  property_code: string;
  property_name: string;
  parent_company: string;
  category_code: string;
  category_name: string;
  geo_code: string;
  geo_name: string;
  platform_code: string;
  platform_name: string;
  is_platform_rollup: boolean;
  segment_code: string;
  segment_name: string;
  unique_visitors: number;
  total_visits: number;
  total_minutes: number;
  estimated_reach_pct: number;
  avg_minutes_per_visitor: number;
  source_batch_id: string;
  ingested_at: string;
}

export interface ArchitectureMetadata {
  medallionLayers: Array<{
    layer: string;
    platform: string;
    tables: string[];
    purpose: string;
  }>;
  standardizedMetrics: Array<{
    name: string;
    column: string;
    formula: string;
    guardrail: string;
  }>;
}

export interface ValidationReport {
  mode: "databricks_live" | "semantic_sandbox";
  total: number;
  passed: number;
  paraphraseConsistencyPassed: boolean;
  results: Array<{
    id: string;
    category: string;
    question: string;
    paraphrase_group: string;
    mode: "databricks_live" | "semantic_sandbox";
    passed: boolean;
    checks: {
      question_interpretation: boolean;
      data_usage: boolean;
      metric_usage: boolean;
      filtering: boolean;
      aggregation: boolean;
      final_result: boolean;
    };
    generatedSql: string;
    metricViewUsed: string;
    answerPreview: string;
    topPropertyObserved: string;
    executionMs: number;
  }>;
}
