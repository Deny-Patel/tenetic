"""
TENETIC - Databricks Genie Space Provisioner
============================================
Creates or updates the Tenetic Comscore Intelligence Genie Space via Databricks
REST API, wiring the governed Unity Catalog Metric Views and Platinum marts.
"""

from __future__ import annotations

import argparse
import json
import os
import urllib.request
from pathlib import Path


def api_request(host: str, token: str, method: str, path: str, body: dict | None = None) -> dict:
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


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default=os.getenv("DATABRICKS_HOST", ""))
    parser.add_argument("--token", default=os.getenv("DATABRICKS_TOKEN", ""))
    parser.add_argument("--warehouse-id", default=os.getenv("DATABRICKS_WAREHOUSE_ID", ""))
    parser.add_argument("--catalog", default=os.getenv("DATABRICKS_CATALOG", "tenetic"))
    parser.add_argument("--space-id", default=os.getenv("DATABRICKS_GENIE_SPACE_ID", ""))
    args = parser.parse_args()

    if not args.host or not args.token or not args.warehouse_id:
        raise SystemExit("Provide --host, --token, and --warehouse-id (or set DATABRICKS_* env vars).")

    base_dir = Path(__file__).resolve().parent
    config = json.loads((base_dir / "genie_space_config.json").read_text(encoding="utf-8"))
    instructions = (base_dir / "genie_instructions.md").read_text(encoding="utf-8")

    table_identifiers = [
        t.replace("tenetic.", f"{args.catalog}.", 1) for t in config["semantic_tables"]
    ]

    serialized_space = json.dumps(
        {
            "version": 1,
            "data_sources": {
                "tables": [{"identifier": tid} for tid in sorted(table_identifiers)]
            },
            "instructions": {
                "text_instructions": [{"content": [instructions]}]
            },
        }
    )

    payload = {
        "title": config["title"],
        "description": config["description"],
        "warehouse_id": args.warehouse_id,
        "serialized_space": serialized_space,
    }

    if args.space_id:
        result = api_request(args.host, args.token, "PATCH", f"/api/2.0/genie/spaces/{args.space_id}", payload)
        print(f"Updated Genie Space: {result.get('space_id', args.space_id)}")
    else:
        result = api_request(args.host, args.token, "POST", "/api/2.0/genie/spaces", payload)
        print(f"Created Genie Space: {result.get('space_id')}")
        print("Add this space_id to .env as DATABRICKS_GENIE_SPACE_ID.")


if __name__ == "__main__":
    main()
