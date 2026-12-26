"""
TENETIC - Bronze Layer: Supabase REST API -> Unity Catalog Delta Lake
=====================================================================
Ingests raw Comscore Intelligence dimensions and operational metric feeds
from Supabase PostgREST (/rest/v1/*) with:
  - Range-based pagination (1,000 rows per page)
  - Incremental watermark support on updated_at for the metrics feed
  - Immutable raw storage with ingestion metadata (_ingested_at, _batch_id, _source_system)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any

from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.types import (
    BooleanType,
    DoubleType,
    LongType,
    StringType,
    StructField,
    StructType,
)


DIMENSION_ENDPOINTS = [
    ("categories", "bronze_categories"),
    ("properties", "bronze_properties"),
    ("geographies", "bronze_geographies"),
    ("platforms", "bronze_platforms"),
    ("audience_segments", "bronze_audience_segments"),
]


def get_supabase_credentials(spark: SparkSession, secret_scope: str) -> tuple[str, str]:
    """Resolve Supabase URL and API key from Databricks Secrets or environment."""
    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip() or os.getenv("SUPABASE_ANON_KEY", "").strip()

    try:
        from pyspark.dbutils import DBUtils  # type: ignore

        dbutils = DBUtils(spark)
        if not supabase_url:
            supabase_url = dbutils.secrets.get(scope=secret_scope, key="supabase_url").strip()
        if not supabase_key:
            supabase_key = dbutils.secrets.get(scope=secret_scope, key="supabase_service_key").strip()
    except Exception:
        pass

    if not supabase_url or not supabase_key:
        raise RuntimeError(
            "Missing Supabase credentials. Configure Databricks Secret Scope "
            f"'{secret_scope}' (supabase_url, supabase_service_key) or env vars."
        )
    return supabase_url.rstrip("/"), supabase_key


def fetch_postgrest_paginated(
    base_url: str,
    api_key: str,
    resource: str,
    watermark_iso: str | None = None,
    page_size: int = 1000,
) -> list[dict[str, Any]]:
    """Fetch all rows from a Supabase REST endpoint using PostgREST Range pagination."""
    rows: list[dict[str, Any]] = []
    offset = 0

    while True:
        params: dict[str, str] = {"select": "*", "order": "updated_at.asc"}
        if watermark_iso:
            params["updated_at"] = f"gt.{watermark_iso}"

        query_string = urllib.parse.urlencode(params)
        url = f"{base_url}/rest/v1/{resource}?{query_string}"
        req_headers = {
            "apikey": api_key,
            "Authorization": f"Bearer {api_key}",
            "Accept": "application/json",
            "User-Agent": "Tenetic-Databricks-Ingestion/1.0",
            "Connection": "close",
            "Range-Unit": "items",
            "Range": f"{offset}-{offset + page_size - 1}",
            "Prefer": "count=exact",
        }
        try:
            import requests  # type: ignore

            resp = requests.get(url, headers=req_headers, timeout=(10, 20))
            if not resp.ok:
                raise RuntimeError(f"HTTP {resp.status_code} calling {url}: {resp.text}")
            batch = resp.json()
        except ImportError:
            req = urllib.request.Request(url, headers=req_headers)
            try:
                with urllib.request.urlopen(req, timeout=20) as resp:
                    batch = json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as err:
                err_body = err.read().decode("utf-8", errors="replace")
                raise RuntimeError(f"HTTP {err.code} calling {url}: {err_body}") from err

        if not batch:
            break
        rows.extend(batch)
        if len(batch) < page_size:
            break
        offset += page_size

    return rows


def get_watermark(spark: SparkSession, catalog: str, table_name: str) -> str | None:
    """Read last successful updated_at watermark from governance.ingestion_watermarks."""
    spark.sql(
        f"""
        CREATE TABLE IF NOT EXISTS {catalog}.governance.ingestion_watermarks (
            source_table STRING,
            last_updated_at STRING,
            last_batch_id STRING,
            recorded_at TIMESTAMP
        ) USING DELTA
        """
    )
    df = spark.sql(
        f"""
        SELECT last_updated_at
        FROM {catalog}.governance.ingestion_watermarks
        WHERE source_table = '{table_name}'
        ORDER BY recorded_at DESC
        LIMIT 1
        """
    )
    row = df.first()
    return row["last_updated_at"] if row else None


def record_watermark(
    spark: SparkSession, catalog: str, table_name: str, last_updated_at: str, batch_id: str
) -> None:
    """Persist new incremental watermark after Bronze write succeeds."""
    spark.sql(
        f"""
        INSERT INTO {catalog}.governance.ingestion_watermarks
        VALUES ('{table_name}', '{last_updated_at}', '{batch_id}', current_timestamp())
        """
    )


def enrich_raw_records(records: list[dict[str, Any]], batch_id: str, resource: str) -> list[dict[str, Any]]:
    """Attach raw Bronze audit fields and serialized payload hash."""
    ingested_ts = datetime.now(timezone.utc).isoformat()
    enriched = []
    for rec in records:
        raw_json = json.dumps(rec, sort_keys=True, default=str)
        enriched.append(
            {
                **{k: (str(v) if isinstance(v, (dict, list)) else v) for k, v in rec.items()},
                "_ingested_at": ingested_ts,
                "_batch_id": batch_id,
                "_source_system": f"supabase_rest:/rest/v1/{resource}",
                "_payload_hash": hashlib.sha256(raw_json.encode("utf-8")).hexdigest(),
            }
        )
    return enriched


def log(msg: str) -> None:
    print(msg, flush=True)


def run_ingestion(catalog: str, supabase_url: str | None, secret_scope: str) -> None:
    log("[Bronze] Starting SparkSession...")
    spark = SparkSession.builder.appName("Tenetic_Bronze_Supabase_Ingestion").getOrCreate()
    log("[Bronze] Resolving Supabase credentials...")
    resolved_url, api_key = (
        (supabase_url.rstrip("/"), os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""))
        if supabase_url
        else get_supabase_credentials(spark, secret_scope)
    )
    if not api_key:
        _, api_key = get_supabase_credentials(spark, secret_scope)
    log(f"[Bronze] Credentials resolved for {resolved_url}")

    batch_id = f"bronze_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:8]}"

    # 1. Snapshot dimensions into Bronze
    for resource, target_table in DIMENSION_ENDPOINTS:
        log(f"[Bronze] Fetching {resource}...")
        raw_rows = fetch_postgrest_paginated(resolved_url, api_key, resource)
        log(f"[Bronze] Fetched {len(raw_rows)} rows for {resource}")
        if not raw_rows:
            log(f"[Bronze] No rows returned for {resource}")
            continue
        enriched = enrich_raw_records(raw_rows, batch_id, resource)
        keys = list(enriched[0].keys())
        non_null_sample = {k: any(r.get(k) is not None for r in enriched) for k in keys}
        normalized = [
            {k: ("" if not non_null_sample[k] else r.get(k)) for k in keys}
            for r in enriched
        ]
        log(f"[Bronze] Creating DataFrame for {target_table}...")
        df = spark.createDataFrame(normalized)
        log(f"[Bronze] Writing Delta table {catalog}.bronze.{target_table}...")
        (
            df.write.format("delta")
            .mode("overwrite")
            .option("overwriteSchema", "true")
            .saveAsTable(f"{catalog}.bronze.{target_table}")
        )
        log(f"[Bronze] Wrote {len(normalized)} rows to {catalog}.bronze.{target_table}")

    # 2. Incremental append for Comscore Audience Metrics feed
    log("[Bronze] Checking ingestion watermark...")
    watermark = get_watermark(spark, catalog, "comscore_audience_metrics")
    log(f"[Bronze] Fetching comscore_audience_metrics (watermark={watermark})...")
    metric_rows = fetch_postgrest_paginated(
        resolved_url, api_key, "comscore_audience_metrics", watermark_iso=watermark
    )
    log(f"[Bronze] Fetched {len(metric_rows)} metric rows")
    if metric_rows:
        enriched_metrics = enrich_raw_records(metric_rows, batch_id, "comscore_audience_metrics")
        metrics_schema = StructType(
            [
                StructField("record_id", StringType(), True),
                StructField("source_record_key", StringType(), True),
                StructField("report_date", StringType(), True),
                StructField("grain_level", StringType(), True),
                StructField("property_code", StringType(), True),
                StructField("category_code", StringType(), True),
                StructField("geo_code", StringType(), True),
                StructField("platform_code", StringType(), True),
                StructField("segment_code", StringType(), True),
                StructField("unique_visitors", LongType(), True),
                StructField("total_visits", LongType(), True),
                StructField("total_minutes", DoubleType(), True),
                StructField("page_views", LongType(), True),
                StructField("avg_daily_visitors", LongType(), True),
                StructField("source_batch_id", StringType(), True),
                StructField("ingested_at", StringType(), True),
                StructField("updated_at", StringType(), True),
                StructField("_ingested_at", StringType(), False),
                StructField("_batch_id", StringType(), False),
                StructField("_source_system", StringType(), False),
                StructField("_payload_hash", StringType(), False),
            ]
        )
        df_metrics = spark.createDataFrame(enriched_metrics, schema=metrics_schema)
        df_metrics = df_metrics.withColumn("_ingested_ts", F.to_timestamp("_ingested_at"))
        (
            df_metrics.write.format("delta")
            .mode("append")
            .option("mergeSchema", "true")
            .saveAsTable(f"{catalog}.bronze.bronze_comscore_audience_metrics")
        )
        max_updated = max(r["updated_at"] for r in metric_rows if r.get("updated_at"))
        record_watermark(spark, catalog, "comscore_audience_metrics", max_updated, batch_id)
        print(f"[Bronze] Appended {len(metric_rows)} rows; updated watermark to {max_updated}")
    else:
        print("[Bronze] No new comscore_audience_metrics rows since watermark:", watermark)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog", default="tenetic")
    parser.add_argument("--supabase-url", default="")
    parser.add_argument("--secret-scope", default="tenetic-secrets")
    args = parser.parse_args()
    run_ingestion(args.catalog, args.supabase_url or None, args.secret_scope)
