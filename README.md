# TENETIC — Comscore Intelligence Analytics & Genie Platform

End-to-end analytics platform built from the **Tenetic Project Overview & Requirements Document**, connecting **Supabase REST API** (live operational Comscore Intelligence feed) to a **Databricks Medallion + Platinum Lakehouse**, governed **Unity Catalog Metric Views**, **Databricks AI/BI Genie**, and a **React + TypeScript UI Layer** exposing Genie to business users.

---

## Architecture Overview

```text
Supabase PostgREST (/rest/v1/*)
  ├── comscore_audience_metrics + dimension tables
  └── v_live_comscore_feed
        │
        ▼ (01_bronze_supabase_ingestion.py — Range pagination + updated_at watermarks)
Databricks Unity Catalog: tenetic.bronze.*
        │
        ▼ (02_silver_cleansing_conformance.py — Deduplication, casing, null/RI checks + quarantine)
Databricks Unity Catalog: tenetic.silver.* (+ silver_quarantine_records)
        │
        ▼ (03_gold_star_schema.sql — Conformed Star Schema with PK/FK constraints)
Databricks Unity Catalog: tenetic.gold.*
        │
        ▼ (04_platinum_analytics_marts.sql — Pre-computed MoM/QoQ/YoY, Share, Rankings, Quarterly grain)
Databricks Unity Catalog: tenetic.platinum.*
        │
        ▼ (05_metric_views.sql — YAML v1.1 Metric Views with composable MEASURE())
Databricks Unity Catalog: tenetic.semantic.mv_*
        │
        ▼ (Genie Space API + Instructions + Certified SQL + Validation Suite)
Databricks AI/BI Genie Agent
        │
        ▼ (Express BFF API + React/Vite/Tailwind UI)
Tenetic Web Application (Genie Assistant • Live Supabase Feed • Medallion Hub • Validation Lab)
```

---

## Project Structure

- **`.env.example`** — Environment configuration for Supabase REST API, Databricks SQL Warehouse, and Databricks Genie Space.
- **`supabase/`**
  - `migrations/001_comscore_schema.sql` — PostgreSQL schema, RLS policies, and `v_live_comscore_feed` PostgREST view.
  - `seed/002_seed_comscore_data.sql` — 15 months (2025-10 to 2026-12) of Comscore Intelligence data across 10 properties, 6 categories, 5 geographies, 5 platforms, and 4 audience segments, plus raw quality edge cases for Silver layer testing.
  - `scripts/push_live_batch.mjs` — Node.js script to query or push live records via Supabase `/rest/v1/*`.
- **`databricks/`**
  - `databricks.yml` & `resources/tenetic_pipeline_job.yml` — Databricks Asset Bundle (DAB) orchestrating all Lakehouse stages.
  - `src/pipelines/00_unity_catalog_setup.sql` — Creates `bronze`, `silver`, `gold`, `platinum`, `semantic`, and `governance` schemas.
  - `src/pipelines/01_bronze_supabase_ingestion.py` — PySpark incremental ingestion from Supabase PostgREST API.
  - `src/pipelines/02_silver_cleansing_conformance.py` — Cleansing, standardization, deduplication, and `silver_quarantine_records` routing.
  - `src/pipelines/03_gold_star_schema.sql` — Conformed Star Schema (`dim_*` + `fact_comscore_audience_monthly`).
  - `src/pipelines/04_platinum_analytics_marts.sql` — Consumption-ready Platinum KPI marts (`platinum_property_monthly_kpi`, `platinum_quarterly_property_summary`, `platinum_executive_rankings`, `platinum_category_geo_benchmarks`).
  - `src/semantic/05_metric_views.sql` — Unity Catalog Metric Views (`mv_comscore_audience`, `mv_quarterly_property_performance`, `mv_executive_property_rankings`) using `WITH METRICS LANGUAGE YAML`.
  - `genie/genie_instructions.md`, `genie/sample_questions.sql`, `genie/genie_space_config.json`, `genie/create_or_update_genie_space.py` — Databricks Genie Space configuration and provisioning script.
  - `genie/validation_suite.json` & `genie/validate_genie.py` — Automated Section 17.7 Genie validation benchmark.
- **`ui/`**
  - `server/` — Express TypeScript API connecting to **Live Supabase REST API** & **Databricks Genie Conversation API** (with automatic local Semantic Sandbox fallback when cloud credentials are not yet configured).
  - `src/` — React + Vite + Tailwind CSS UI exposing Genie Chat, Live Supabase Feed Explorer, Medallion & Metric Views Hub, and Genie Validation Lab.

---

## Quick Start

### 1. Run the Genie UI & API Locally (Immediate)
```powershell
cd ui
npm install
npm run dev
```
- UI runs at `http://localhost:5173`
- BFF API runs at `http://localhost:3001`
- Without `.env` credentials, the app runs in **Semantic Sandbox + Local Dataset** mode using the exact Comscore dataset and Unity Catalog Metric View definitions.

### 2. Connect Live Supabase REST API
1. Copy `.env.example` to `.env` and fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. Run `supabase/migrations/001_comscore_schema.sql` and `supabase/seed/002_seed_comscore_data.sql` in the Supabase SQL Editor.
3. Verify live REST access:
   ```powershell
   node supabase/scripts/push_live_batch.mjs check
   ```

### 3. Deploy Databricks Medallion + Platinum + Metric Views + Genie
1. Store your Supabase credentials in Databricks Secrets (`tenetic-secrets`: `supabase_url`, `supabase_service_key`).
2. Deploy via Databricks Asset Bundles:
   ```powershell
   cd databricks
   databricks bundle validate
   databricks bundle deploy -t prod
   databricks bundle run tenetic_medallion_platinum_pipeline -t prod
   ```
3. Provision the Genie Space and add `DATABRICKS_GENIE_SPACE_ID` to `.env`:
   ```powershell
   python databricks/genie/create_or_update_genie_space.py
   ```
4. Restart `ui` (`npm run dev`) — the UI header badges automatically switch to **Live REST API** and **Databricks Live**.
