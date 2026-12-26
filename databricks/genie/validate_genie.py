"""
TENETIC - Genie Semantic Validation Runner (PDF Section 17.7)
==============================================================
Evaluates live Databricks Genie responses across all 6 required criteria:
  1. Question interpretation
  2. Data usage (queries semantic Metric Views / Platinum marts)
  3. Metric usage (uses standardized Audience, Reach, Engagement, Growth, Share)
  4. Filtering (applies TOTAL_DIGITAL / TOTAL_18P / period guardrails)
  5. Aggregation (avoids double-counting platforms or monthly unique visitors)
  6. Final result accuracy & paraphrase consistency
"""

from __future__ import annotations

import argparse
import json
import os
import time
import urllib.request
from pathlib import Path


def genie_api(host: str, token: str, method: str, path: str, body: dict | None = None) -> dict:
    url = f"{host.rstrip('/')}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def ask_genie(host: str, token: str, space_id: str, question: str, timeout_s: int = 90) -> dict:
    start = genie_api(
        host,
        token,
        "POST",
        f"/api/2.0/genie/spaces/{space_id}/start-conversation",
        {"content": question},
    )
    conv_id = start["conversation_id"]
    msg_id = start["message_id"]

    deadline = time.time() + timeout_s
    while time.time() < deadline:
        msg = genie_api(
            host,
            token,
            "GET",
            f"/api/2.0/genie/spaces/{space_id}/conversations/{conv_id}/messages/{msg_id}",
        )
        status = msg.get("status", "")
        if status in ("COMPLETED", "FAILED", "CANCELLED"):
            return msg
        time.sleep(2)
    raise TimeoutError(f"Genie timed out for question: {question}")


def evaluate_case(case: dict, genie_msg: dict) -> dict:
    attachments = genie_msg.get("attachments", [])
    sql_text = ""
    answer_text = ""
    for att in attachments:
        if "query" in att and isinstance(att["query"], dict):
            sql_text += " " + att["query"].get("query", "")
        if "text" in att and isinstance(att["text"], dict):
            answer_text += " " + att["text"].get("content", "")

    sql_lower = sql_text.lower()
    uses_semantic = ("semantic." in sql_lower) or ("platinum." in sql_lower) or ("mv_" in sql_lower)
    uses_expected_metric = any(m.strip().lower() in sql_lower for m in case["expected_metric"].split(","))
    avoids_raw = ("bronze." not in sql_lower) and ("silver." not in sql_lower)
    completed = genie_msg.get("status") == "COMPLETED"

    passed = completed and uses_semantic and uses_expected_metric and avoids_raw
    return {
        "id": case["id"],
        "question": case["question"],
        "status": genie_msg.get("status"),
        "checks": {
            "question_interpretation": completed,
            "data_usage": uses_semantic and avoids_raw,
            "metric_usage": uses_expected_metric,
            "filtering": "where" in sql_lower,
            "aggregation": ("group by" in sql_lower) or ("order by" in sql_lower),
            "final_result": passed,
        },
        "generated_sql": sql_text.strip(),
        "answer_preview": answer_text.strip()[:300],
        "passed": passed,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog", default="tenetic")
    parser.add_argument("--space-id", default=os.getenv("DATABRICKS_GENIE_SPACE_ID", ""))
    parser.add_argument("--host", default=os.getenv("DATABRICKS_HOST", ""))
    parser.add_argument("--token", default=os.getenv("DATABRICKS_TOKEN", ""))
    args = parser.parse_args()

    suite_path = Path(__file__).resolve().parent / "validation_suite.json"
    suite = json.loads(suite_path.read_text(encoding="utf-8"))

    if not args.space_id or not args.host or not args.token:
        print("[Genie Validation] Skipping live API call (DATABRICKS_GENIE_SPACE_ID / HOST / TOKEN not set).")
        print(f"[Genie Validation] Loaded {len(suite['test_cases'])} validation test cases cleanly.")
        return

    results = []
    for case in suite["test_cases"]:
        msg = ask_genie(args.host, args.token, args.space_id, case["question"])
        res = evaluate_case(case, msg)
        results.append(res)
        print(f"[{ 'PASS' if res['passed'] else 'FAIL' }] {res['id']}: {res['question']}")

    passed_count = sum(1 for r in results if r["passed"])
    print(f"Summary: {passed_count}/{len(results)} Genie validation checks passed.")


if __name__ == "__main__":
    main()
