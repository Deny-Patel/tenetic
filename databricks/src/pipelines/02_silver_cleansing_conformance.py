"""
TENETIC - Silver Layer: Data Quality, Deduplication & Conformance
=================================================================
Solves Section 6.2-6.5 of the Tenetic Requirements Document:
  - Standardizes casing & trims whitespace on natural business keys
  - Casts dates, integers, and decimals safely
  - Deduplicates on grain (report_date, grain_level, property_code, geo_code, platform_code, segment_code)
  - Validates positive metrics and non-null required measures
  - Checks referential integrity against cleansed Silver dimensions
  - Routes bad/orphan records into silver_quarantine_records for data stewardship
"""

from __future__ import annotations

import argparse
from pyspark.sql import SparkSession, Window
from pyspark.sql import functions as F


def clean_code(col_name: str):
    return F.upper(F.trim(F.col(col_name)))


def run_silver(catalog: str) -> None:
    spark = SparkSession.builder.appName("Tenetic_Silver_Cleansing_Conformance").getOrCreate()

    # --------------------------------------------------------------------------
    # 1. Cleanse & Standardize Dimensions
    # --------------------------------------------------------------------------
    df_cat = (
        spark.table(f"{catalog}.bronze.bronze_categories")
        .withColumn("category_code", clean_code("category_code"))
        .withColumn("category_name", F.trim(F.col("category_name")))
        .withColumn("vertical_group", F.trim(F.col("vertical_group")))
        .dropDuplicates(["category_code"])
    )
    df_cat.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_categories"
    )

    df_prop = (
        spark.table(f"{catalog}.bronze.bronze_properties")
        .withColumn("property_code", clean_code("property_code"))
        .withColumn("property_name", F.trim(F.col("property_name")))
        .withColumn("parent_company", F.trim(F.col("parent_company")))
        .dropDuplicates(["property_code"])
    )
    df_prop.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_properties"
    )

    df_geo = (
        spark.table(f"{catalog}.bronze.bronze_geographies")
        .withColumn("geo_code", clean_code("geo_code"))
        .withColumn("geo_name", F.trim(F.col("geo_name")))
        .withColumn("region_group", F.trim(F.col("region_group")))
        .withColumn("total_internet_population", F.col("total_internet_population").cast("BIGINT"))
        .dropDuplicates(["geo_code"])
    )
    df_geo.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_geographies"
    )

    df_plat = (
        spark.table(f"{catalog}.bronze.bronze_platforms")
        .withColumn("platform_code", clean_code("platform_code"))
        .withColumn("platform_name", F.trim(F.col("platform_name")))
        .withColumn("is_rollup", F.col("is_rollup").cast("BOOLEAN"))
        .dropDuplicates(["platform_code"])
    )
    df_plat.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_platforms"
    )

    df_seg = (
        spark.table(f"{catalog}.bronze.bronze_audience_segments")
        .withColumn("segment_code", clean_code("segment_code"))
        .withColumn("segment_name", F.trim(F.col("segment_name")))
        .withColumn("is_total_audience", F.col("is_total_audience").cast("BOOLEAN"))
        .dropDuplicates(["segment_code"])
    )
    df_seg.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_audience_segments"
    )

    # --------------------------------------------------------------------------
    # 2. Cleanse, Validate & Deduplicate Comscore Audience Metrics
    # --------------------------------------------------------------------------
    raw_metrics = (
        spark.table(f"{catalog}.bronze.bronze_comscore_audience_metrics")
        .withColumn("report_date_clean", F.to_date(F.col("report_date")))
        .withColumn("grain_level_clean", F.coalesce(clean_code("grain_level"), F.lit("MONTHLY")))
        .withColumn("property_code_clean", clean_code("property_code"))
        .withColumn("category_code_clean", clean_code("category_code"))
        .withColumn("geo_code_clean", clean_code("geo_code"))
        .withColumn("platform_code_clean", clean_code("platform_code"))
        .withColumn("segment_code_clean", clean_code("segment_code"))
        .withColumn("updated_ts", F.to_timestamp(F.col("updated_at")))
    )

    # Referential integrity flags (use distinct ref column names to avoid ambiguous joins)
    checked = (
        raw_metrics.alias("m")
        .join(df_prop.select(F.col("property_code").alias("_ref_prop")), F.col("m.property_code_clean") == F.col("_ref_prop"), "left")
        .join(df_geo.select(F.col("geo_code").alias("_ref_geo")), F.col("m.geo_code_clean") == F.col("_ref_geo"), "left")
        .join(df_plat.select(F.col("platform_code").alias("_ref_plat")), F.col("m.platform_code_clean") == F.col("_ref_plat"), "left")
        .join(df_seg.select(F.col("segment_code").alias("_ref_seg")), F.col("m.segment_code_clean") == F.col("_ref_seg"), "left")
        .withColumn(
            "quarantine_reason",
            F.when(F.col("report_date_clean").isNull(), F.lit("INVALID_REPORT_DATE"))
            .when(F.col("unique_visitors").isNull() | (F.col("unique_visitors") <= 0), F.lit("INVALID_OR_NULL_UNIQUE_VISITORS"))
            .when(F.col("total_visits").isNull() | (F.col("total_visits") < 0), F.lit("INVALID_OR_NULL_TOTAL_VISITS"))
            .when(F.col("total_minutes").isNull() | (F.col("total_minutes") < 0), F.lit("INVALID_OR_NULL_TOTAL_MINUTES"))
            .when(F.col("_ref_prop").isNull(), F.lit("ORPHAN_PROPERTY_CODE"))
            .when(F.col("_ref_geo").isNull(), F.lit("ORPHAN_GEO_CODE"))
            .when(F.col("_ref_plat").isNull(), F.lit("ORPHAN_PLATFORM_CODE"))
            .when(F.col("_ref_seg").isNull(), F.lit("ORPHAN_SEGMENT_CODE"))
            .otherwise(F.lit(None).cast("STRING")),
        )
    )

    # Quarantine failing rows for governance audit
    quarantined = checked.filter(F.col("quarantine_reason").isNotNull()).select(
        "record_id",
        "source_record_key",
        "report_date",
        "property_code",
        "geo_code",
        "platform_code",
        "segment_code",
        "unique_visitors",
        "total_visits",
        "total_minutes",
        "source_batch_id",
        "quarantine_reason",
        F.current_timestamp().alias("_quarantined_at"),
    )
    quarantined.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_quarantine_records"
    )

    # Deduplicate valid rows keeping latest updated_ts / _ingested_ts
    dedup_window = Window.partitionBy(
        "report_date_clean",
        "grain_level_clean",
        "property_code_clean",
        "geo_code_clean",
        "platform_code_clean",
        "segment_code_clean",
    ).orderBy(F.col("updated_ts").desc_nulls_last(), F.col("_ingested_ts").desc_nulls_last())

    valid_deduped = (
        checked.filter(F.col("quarantine_reason").isNull())
        .withColumn("_row_num", F.row_number().over(dedup_window))
        .filter(F.col("_row_num") == 1)
        .select(
            F.col("record_id"),
            F.col("report_date_clean").alias("report_date"),
            F.col("grain_level_clean").alias("grain_level"),
            F.col("property_code_clean").alias("property_code"),
            F.col("category_code_clean").alias("category_code"),
            F.col("geo_code_clean").alias("geo_code"),
            F.col("platform_code_clean").alias("platform_code"),
            F.col("segment_code_clean").alias("segment_code"),
            F.col("unique_visitors").cast("BIGINT").alias("unique_visitors"),
            F.col("total_visits").cast("BIGINT").alias("total_visits"),
            F.col("total_minutes").cast("DECIMAL(18,2)").alias("total_minutes"),
            F.coalesce(F.col("page_views"), F.lit(0)).cast("BIGINT").alias("page_views"),
            F.coalesce(F.col("avg_daily_visitors"), F.lit(0)).cast("BIGINT").alias("avg_daily_visitors"),
            F.col("source_batch_id"),
            F.col("updated_ts").alias("source_updated_at"),
            F.current_timestamp().alias("_silver_processed_at"),
        )
    )

    valid_deduped.write.format("delta").mode("overwrite").option("overwriteSchema", "true").saveAsTable(
        f"{catalog}.silver.silver_comscore_audience_metrics"
    )
    print(
        f"[Silver] Cleansed rows: {valid_deduped.count()}, Quarantined rows: {quarantined.count()}"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog", default="tenetic")
    args = parser.parse_args()
    run_silver(args.catalog)
