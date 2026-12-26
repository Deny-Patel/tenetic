-- ==============================================================================
-- TENETIC - Platinum Layer: Business-Aligned Executive KPI & Semantic Marts
-- ==============================================================================
-- Transforms Gold Star Schema into consumption-ready, grain-safe Platinum
-- data products with standardized KPIs (Audience, Reach, Engagement, MoM/QoQ/YoY
-- Growth, Market Share, and Rankings). Prevents double-counting across rollups.
-- ==============================================================================

USE CATALOG IDENTIFIER(:catalog_name);

-- ------------------------------------------------------------------------------
-- 1. platinum_property_monthly_kpi
-- Full denormalized monthly mart with Reach, Engagement, MoM/QoQ/YoY, Share, Rank
-- ------------------------------------------------------------------------------
CREATE OR REPLACE TABLE platinum.platinum_property_monthly_kpi
USING DELTA
COMMENT 'Platinum monthly KPI mart with standardized Reach, Engagement, MoM/QoQ/YoY growth, Share, and Rankings.'
AS
WITH base AS (
    SELECT
        f.date_key AS report_month,
        d.year_num,
        d.quarter_num,
        d.quarter_label,
        d.month_label,
        d.month_name,
        d.is_latest_month,
        d.is_latest_completed_quarter,
        f.property_key AS property_code,
        p.property_name,
        p.parent_company,
        p.property_type,
        f.category_key AS category_code,
        c.category_name,
        c.vertical_group,
        f.geo_key AS geo_code,
        g.geo_name,
        g.region_group,
        g.total_internet_population,
        f.platform_key AS platform_code,
        pl.platform_name,
        pl.is_rollup AS is_platform_rollup,
        f.segment_key AS segment_code,
        s.segment_name,
        s.is_total_audience,
        f.unique_visitors,
        f.total_visits,
        f.total_minutes,
        f.page_views,
        f.avg_daily_visitors,
        -- Standardized Derived KPIs
        ROUND((CAST(f.unique_visitors AS DOUBLE) / g.total_internet_population) * 100.0, 2) AS reach_pct,
        ROUND(CAST(f.total_minutes AS DOUBLE) / NULLIF(f.unique_visitors, 0), 2) AS avg_minutes_per_visitor,
        ROUND(CAST(f.total_visits AS DOUBLE) / NULLIF(f.unique_visitors, 0), 2) AS visits_per_visitor,
        ROUND(CAST(f.total_minutes AS DOUBLE) / NULLIF(f.total_visits, 0), 2) AS avg_minutes_per_visit
    FROM gold.fact_comscore_audience_monthly f
    JOIN gold.dim_date d ON f.date_key = d.date_key
    JOIN gold.dim_property p ON f.property_key = p.property_key
    JOIN gold.dim_category c ON f.category_key = c.category_key
    JOIN gold.dim_geography g ON f.geo_key = g.geo_key
    JOIN gold.dim_platform pl ON f.platform_key = pl.platform_key
    JOIN gold.dim_audience_segment s ON f.segment_key = s.segment_key
),
with_lags AS (
    SELECT
        *,
        LAG(unique_visitors, 1) OVER (
            PARTITION BY property_code, geo_code, platform_code, segment_code
            ORDER BY report_month
        ) AS prev_month_unique_visitors,
        LAG(unique_visitors, 3) OVER (
            PARTITION BY property_code, geo_code, platform_code, segment_code
            ORDER BY report_month
        ) AS prev_quarter_month_unique_visitors,
        LAG(unique_visitors, 12) OVER (
            PARTITION BY property_code, geo_code, platform_code, segment_code
            ORDER BY report_month
        ) AS prev_year_unique_visitors,
        SUM(unique_visitors) OVER (
            PARTITION BY report_month, category_code, geo_code, platform_code, segment_code
        ) AS category_total_visitors_in_slice,
        DENSE_RANK() OVER (
            PARTITION BY report_month, geo_code, platform_code, segment_code
            ORDER BY unique_visitors DESC
        ) AS audience_rank_in_geo,
        DENSE_RANK() OVER (
            PARTITION BY report_month, category_code, geo_code, platform_code, segment_code
            ORDER BY unique_visitors DESC
        ) AS audience_rank_in_category
    FROM base
)
SELECT
    *,
    ROUND(((unique_visitors - prev_month_unique_visitors) * 100.0) / NULLIF(prev_month_unique_visitors, 0), 2) AS mom_audience_growth_pct,
    ROUND(((unique_visitors - prev_quarter_month_unique_visitors) * 100.0) / NULLIF(prev_quarter_month_unique_visitors, 0), 2) AS qoq_audience_growth_pct,
    ROUND(((unique_visitors - prev_year_unique_visitors) * 100.0) / NULLIF(prev_year_unique_visitors, 0), 2) AS yoy_audience_growth_pct,
    ROUND((unique_visitors * 100.0) / NULLIF(category_total_visitors_in_slice, 0), 2) AS category_market_share_pct
FROM with_lags;

-- ------------------------------------------------------------------------------
-- 2. platinum_quarterly_property_summary
-- Grain-safe quarterly aggregation (average monthly unique visitors, total engagement)
-- Solves: "Which property had the highest audience last quarter?"
-- ------------------------------------------------------------------------------
CREATE OR REPLACE TABLE platinum.platinum_quarterly_property_summary
USING DELTA
COMMENT 'Platinum quarterly property summary. Uses average monthly unique visitors to prevent inflating reach across months.'
AS
WITH qtr AS (
    SELECT
        year_num,
        quarter_num,
        quarter_label,
        BOOL_OR(is_latest_completed_quarter) AS is_latest_completed_quarter,
        property_code,
        property_name,
        parent_company,
        category_code,
        category_name,
        geo_code,
        geo_name,
        platform_code,
        platform_name,
        is_platform_rollup,
        segment_code,
        segment_name,
        is_total_audience,
        ROUND(AVG(unique_visitors), 0) AS avg_monthly_unique_visitors,
        MAX(unique_visitors) AS peak_monthly_unique_visitors,
        SUM(total_visits) AS quarterly_total_visits,
        SUM(total_minutes) AS quarterly_total_minutes,
        ROUND(AVG(reach_pct), 2) AS avg_reach_pct,
        ROUND(SUM(total_minutes) / NULLIF(AVG(unique_visitors), 0), 2) AS quarterly_minutes_per_visitor
    FROM platinum.platinum_property_monthly_kpi
    GROUP BY
        year_num, quarter_num, quarter_label,
        property_code, property_name, parent_company,
        category_code, category_name,
        geo_code, geo_name,
        platform_code, platform_name, is_platform_rollup,
        segment_code, segment_name, is_total_audience
)
SELECT
    *,
    LAG(avg_monthly_unique_visitors, 1) OVER (
        PARTITION BY property_code, geo_code, platform_code, segment_code
        ORDER BY year_num, quarter_num
    ) AS prev_quarter_avg_visitors,
    ROUND(
        ((avg_monthly_unique_visitors - LAG(avg_monthly_unique_visitors, 1) OVER (
            PARTITION BY property_code, geo_code, platform_code, segment_code
            ORDER BY year_num, quarter_num
        )) * 100.0) / NULLIF(LAG(avg_monthly_unique_visitors, 1) OVER (
            PARTITION BY property_code, geo_code, platform_code, segment_code
            ORDER BY year_num, quarter_num
        ), 0),
        2
    ) AS qoq_growth_pct,
    DENSE_RANK() OVER (
        PARTITION BY quarter_label, geo_code, platform_code, segment_code
        ORDER BY avg_monthly_unique_visitors DESC
    ) AS quarterly_audience_rank
FROM qtr;

-- ------------------------------------------------------------------------------
-- 3. platinum_executive_rankings
-- Curated Total Digital + Total Audience 18+ executive leaderboard
-- ------------------------------------------------------------------------------
CREATE OR REPLACE TABLE platinum.platinum_executive_rankings
USING DELTA
COMMENT 'Curated executive leaderboard filtered to deduplicated Total Digital and Total Audience 18+.'
AS
SELECT
    report_month,
    month_label,
    month_name,
    quarter_label,
    is_latest_month,
    property_code,
    property_name,
    parent_company,
    category_name,
    geo_code,
    geo_name,
    unique_visitors,
    reach_pct,
    avg_minutes_per_visitor,
    mom_audience_growth_pct,
    yoy_audience_growth_pct,
    category_market_share_pct,
    audience_rank_in_geo,
    audience_rank_in_category
FROM platinum.platinum_property_monthly_kpi
WHERE platform_code = 'TOTAL_DIGITAL'
  AND segment_code = 'TOTAL_18P';

-- ------------------------------------------------------------------------------
-- 4. platinum_category_geo_benchmarks
-- Category and geographic performance benchmark mart
-- ------------------------------------------------------------------------------
CREATE OR REPLACE TABLE platinum.platinum_category_geo_benchmarks
USING DELTA
COMMENT 'Category and geography benchmark metrics across platforms.'
AS
SELECT
    report_month,
    month_label,
    quarter_label,
    is_latest_month,
    category_code,
    category_name,
    vertical_group,
    geo_code,
    geo_name,
    region_group,
    platform_code,
    platform_name,
    is_platform_rollup,
    COUNT(DISTINCT property_code) AS active_properties,
    SUM(unique_visitors) AS category_gross_visitors,
    SUM(total_visits) AS category_total_visits,
    SUM(total_minutes) AS category_total_minutes,
    ROUND(AVG(reach_pct), 2) AS avg_property_reach_pct,
    ROUND(AVG(avg_minutes_per_visitor), 2) AS avg_engagement_minutes_per_visitor
FROM platinum.platinum_property_monthly_kpi
WHERE segment_code = 'TOTAL_18P'
GROUP BY
    report_month, month_label, quarter_label, is_latest_month,
    category_code, category_name, vertical_group,
    geo_code, geo_name, region_group,
    platform_code, platform_name, is_platform_rollup;
