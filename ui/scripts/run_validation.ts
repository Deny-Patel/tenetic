import { runValidationBenchmark } from "../server/services/validationService.js";

const report = await runValidationBenchmark();
console.log(`\nTenetic Genie Validation Report (${report.mode})`);
console.log(`Passed: ${report.passed}/${report.total}`);
console.log(`Paraphrase Consistency (VAL-01 vs VAL-01B): ${report.paraphraseConsistencyPassed ? "PASS" : "FAIL"}\n`);

for (const r of report.results) {
  console.log(`[${r.passed ? "PASS" : "FAIL"}] ${r.id} (${r.category}) -> ${r.metricViewUsed}`);
  console.log(`  Q: ${r.question}`);
  console.log(`  Checks: ${JSON.stringify(r.checks)}`);
}

if (report.passed !== report.total || !report.paraphraseConsistencyPassed) {
  process.exit(1);
}
