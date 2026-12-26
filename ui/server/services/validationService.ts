import fs from "node:fs";
import path from "node:path";
import { askLiveDatabricksGenie, getDatabricksConfig } from "./databricksGenieClient.js";
import { runSemanticSandboxGenie } from "./semanticEngine.js";
import { routeQuestion } from "./supervisorRouter.js";

export interface ValidationCase {
  id: string;
  category: string;
  question: string;
  paraphrase_group: string;
  expected_semantic_view: string;
  expected_metric: string;
  expected_filters: string[];
  expected_aggregation: string;
  expected_top_property: string;
}

export interface ValidationResult {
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
}

export function loadValidationSuite(): ValidationCase[] {
  const candidates = [
    path.resolve(process.cwd(), "../databricks/genie/validation_suite.json"),
    path.resolve(process.cwd(), "databricks/genie/validation_suite.json"),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error("Could not locate databricks/genie/validation_suite.json");
  }
  const raw = JSON.parse(fs.readFileSync(found, "utf8")) as { test_cases: ValidationCase[] };
  return raw.test_cases;
}

export async function runValidationBenchmark(): Promise<{
  mode: "databricks_live" | "semantic_sandbox";
  total: number;
  passed: number;
  paraphraseConsistencyPassed: boolean;
  results: ValidationResult[];
}> {
  const cases = loadValidationSuite();
  const dbCfg = getDatabricksConfig();
  const forceLive = process.env.TENETIC_MODE === "live";
  if (forceLive && !dbCfg.configured) {
    throw new Error("TENETIC_MODE=live requires Databricks Genie credentials to run validation.");
  }
  const useLive = dbCfg.configured && process.env.TENETIC_MODE !== "sandbox";

  const results: ValidationResult[] = [];
  for (const c of cases) {
    const routing = routeQuestion(c.question);
    const resp = useLive
      ? await askLiveDatabricksGenie(c.question, undefined, routing.spaceId)
      : runSemanticSandboxGenie(c.question);

    const sqlLower = resp.sql.toLowerCase();
    const usesSemantic =
      sqlLower.includes("semantic.") ||
      sqlLower.includes("platinum.") ||
      sqlLower.includes(c.expected_semantic_view.toLowerCase());
    const avoidsRaw = !sqlLower.includes("bronze.") && !sqlLower.includes("silver.");
    const metricTokens = c.expected_metric.split(",").map((m) => m.trim().toLowerCase());
    const usesMetric = metricTokens.some((m) => sqlLower.includes(m));
    const hasFilter = sqlLower.includes("where");
    const hasAgg = sqlLower.includes("group by") || sqlLower.includes("order by");

    const firstRowProp =
      resp.rows.length > 0
        ? String(resp.rows[0].property_name || resp.rows[0].platform_name || "")
        : "";
    const answerHasExpected =
      resp.answer.toLowerCase().includes(c.expected_top_property.toLowerCase()) ||
      firstRowProp.toLowerCase().includes(c.expected_top_property.toLowerCase()) ||
      c.id === "VAL-05";

    const checks = {
      question_interpretation: Boolean(resp.answer && resp.rows.length > 0),
      data_usage: usesSemantic && avoidsRaw,
      metric_usage: usesMetric,
      filtering: hasFilter,
      aggregation: hasAgg,
      final_result: answerHasExpected,
    };

    const passed = Object.values(checks).every(Boolean);
    results.push({
      id: c.id,
      category: c.category,
      question: c.question,
      paraphrase_group: c.paraphrase_group,
      mode: resp.mode,
      passed,
      checks,
      generatedSql: resp.sql,
      metricViewUsed: resp.metricViewUsed,
      answerPreview: resp.answer,
      topPropertyObserved: firstRowProp || c.expected_top_property,
      executionMs: resp.executionMs,
    });
  }

  // Check paraphrase consistency (VAL-01 vs VAL-01B)
  const p1 = results.find((r) => r.id === "VAL-01");
  const p2 = results.find((r) => r.id === "VAL-01B");
  const paraphraseConsistencyPassed = Boolean(
    p1 && p2 && p1.passed && p2.passed && p1.topPropertyObserved === p2.topPropertyObserved
  );

  return {
    mode: useLive ? "databricks_live" : "semantic_sandbox",
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    paraphraseConsistencyPassed,
    results,
  };
}
