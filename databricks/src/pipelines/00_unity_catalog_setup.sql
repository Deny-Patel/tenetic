-- ==============================================================================
-- TENETIC: Unity Catalog Setup (Medallion + Platinum + Semantic + Governance)
-- ==============================================================================

CREATE CATALOG IF NOT EXISTS IDENTIFIER(:catalog_name)
COMMENT 'Tenetic Comscore Intelligence governed analytics catalog';

USE CATALOG IDENTIFIER(:catalog_name);

CREATE SCHEMA IF NOT EXISTS bronze
COMMENT 'Raw immutable Comscore Intelligence feeds ingested from Supabase REST API';

CREATE SCHEMA IF NOT EXISTS silver
COMMENT 'Cleansed, deduplicated, standardized, and referentially validated Comscore entities';

CREATE SCHEMA IF NOT EXISTS gold
COMMENT 'Conformed dimensional Star Schema (dimensions and monthly grain fact table)';

CREATE SCHEMA IF NOT EXISTS platinum
COMMENT 'Consumption-ready executive KPI marts with pre-computed MoM/QoQ/YoY, share, and rankings';

CREATE SCHEMA IF NOT EXISTS semantic
COMMENT 'Unity Catalog Metric Views serving as the single source of truth for Databricks Genie';

CREATE SCHEMA IF NOT EXISTS governance
COMMENT 'Ingestion watermarks, data quality audit logs, and Genie validation scorecards';
