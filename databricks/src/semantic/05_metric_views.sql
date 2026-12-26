-- ==============================================================================
-- TENETIC - Semantic Layer: Unity Catalog Metric Views (YAML v1.1)
-- ==============================================================================
-- Centralized business definitions, dimensions, and composable measures exposed
-- to Databricks Genie so natural-language questions resolve consistently
-- without exposing joins, grain pitfalls, or raw table complexity.
-- ==============================================================================

USE CATALOG IDENTIFIER(:catalog_name);

-- ------------------------------------------------------------------------------
-- 1. mv_comscore_audience
-- Primary Comscore Intelligence Metric View across Properties, Categories,
-- Geographies, Platforms, Segments, and Monthly Time Periods.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW semantic.mv_comscore_audience
WITH METRICS LANGUAGE YAML
COMMENT 'Canonical Comscore Intelligence Metric View for audience, reach, engagement, growth, and share.'
AS $$
version: 1.1
comment: "Canonical Comscore Intelligence audience, reach, engagement, and growth metric view"
source: platinum.platinum_property_monthly_kpi

fields:
  - name: report_month
    expr: report_month
    comment: "First day of the reporting month (DATE)"

  - name: month_label
    expr: month_label
    comment: "YYYY-MM month label"

  - name: month_name
    expr: month_name
    comment: "Human-readable month name (e.g. Dec 2026)"

  - name: quarter_label
    expr: quarter_label
    comment: "Calendar quarter label (e.g. 2026-Q4)"

  - name: year_num
    expr: year_num
    comment: "Calendar reporting year"

  - name: is_latest_month
    expr: is_latest_month
    comment: "TRUE if this row belongs to the latest reporting month ('this month')"

  - name: is_latest_completed_quarter
    expr: is_latest_completed_quarter
    comment: "TRUE if this row belongs to the latest completed quarter ('last quarter')"

  - name: property_code
    expr: property_code
    comment: "Canonical property identifier"

  - name: property_name
    expr: property_name
    comment: "Digital property / publisher name"

  - name: parent_company
    expr: parent_company
    comment: "Corporate media owner"

  - name: category_name
    expr: category_name
    comment: "Industry category (News & Information, Entertainment & Streaming, etc.)"

  - name: vertical_group
    expr: vertical_group
    comment: "Macro industry vertical"

  - name: geo_code
    expr: geo_code
    comment: "Geography ISO code (US, UK, CA, IN, DE)"

  - name: geo_name
    expr: geo_name
    comment: "Country / Market name"

  - name: region_group
    expr: region_group
    comment: "Macro geographic region (North America, EMEA, APAC)"

  - name: platform_name
    expr: platform_name
    comment: "Platform (Total Digital, Desktop, Mobile Web, Mobile App, Connected TV)"

  - name: platform_code
    expr: platform_code
    comment: "Platform code; use TOTAL_DIGITAL when no specific device platform is requested"

  - name: is_platform_rollup
    expr: is_platform_rollup
    comment: "TRUE for deduplicated Total Digital; never sum TRUE and FALSE together"

  - name: segment_name
    expr: segment_name
    comment: "Audience demographic segment (Total Audience 18+, Adults 18-34, Adults 35-54, Adults 55+)"

  - name: segment_code
    expr: segment_code
    comment: "Audience segment code; default to TOTAL_18P when unspecified"

measures:
  - name: unique_visitors
    expr: SUM(unique_visitors)
    comment: "Total unique audience visitors within the selected slice (filter platform_code = 'TOTAL_DIGITAL' and segment_code = 'TOTAL_18P' unless broken down)"
    format:
      type: number
      decimal_places:
        type: exact
        places: 0

  - name: total_visits
    expr: SUM(total_visits)
    comment: "Total user visits / sessions"
    format:
      type: number
      decimal_places:
        type: exact
        places: 0

  - name: total_minutes
    expr: SUM(total_minutes)
    comment: "Total audience engagement minutes"
    format:
      type: number
      decimal_places:
        type: exact
        places: 0

  - name: page_views
    expr: SUM(page_views)
    comment: "Total page views"

  - name: avg_minutes_per_visitor
    expr: MEASURE(total_minutes) / NULLIF(MEASURE(unique_visitors), 0)
    comment: "Engagement intensity: average minutes spent per unique visitor"
    format:
      type: number
      decimal_places:
        type: exact
        places: 2

  - name: visits_per_visitor
    expr: MEASURE(total_visits) / NULLIF(MEASURE(unique_visitors), 0)
    comment: "Visit frequency per unique visitor"
    format:
      type: number
      decimal_places:
        type: exact
        places: 2

  - name: avg_reach_pct
    expr: AVG(reach_pct)
    comment: "Average percentage of internet population reached"
    format:
      type: percentage
      decimal_places:
        type: exact
        places: 2

  - name: avg_mom_growth_pct
    expr: AVG(mom_audience_growth_pct)
    comment: "Month-over-Month unique visitor growth percentage"
    format:
      type: percentage
      decimal_places:
        type: exact
        places: 2

  - name: avg_yoy_growth_pct
    expr: AVG(yoy_audience_growth_pct)
    comment: "Year-over-Year unique visitor growth percentage"
    format:
      type: percentage
      decimal_places:
        type: exact
        places: 2

  - name: avg_category_share_pct
    expr: AVG(category_market_share_pct)
    comment: "Average share of category unique audience (%)"
    format:
      type: percentage
      decimal_places:
        type: exact
        places: 2

  - name: active_properties
    expr: COUNT(DISTINCT property_code)
    comment: "Count of distinct digital properties"
$$;

-- ------------------------------------------------------------------------------
-- 2. mv_quarterly_property_performance
-- Grain-safe quarterly metric view (prevents summing monthly unique visitors)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW semantic.mv_quarterly_property_performance
WITH METRICS LANGUAGE YAML
COMMENT 'Quarterly Comscore Metric View using average monthly unique visitors to prevent multi-month double counting.'
AS $$
version: 1.1
comment: "Quarterly property performance and QoQ growth metric view"
source: platinum.platinum_quarterly_property_summary

fields:
  - name: quarter_label
    expr: quarter_label
    comment: "Calendar quarter (e.g. 2026-Q3, 2026-Q4)"

  - name: year_num
    expr: year_num

  - name: quarter_num
    expr: quarter_num

  - name: is_latest_completed_quarter
    expr: is_latest_completed_quarter
    comment: "TRUE for the latest completed quarter ('last quarter')"

  - name: property_name
    expr: property_name

  - name: category_name
    expr: category_name

  - name: geo_code
    expr: geo_code

  - name: geo_name
    expr: geo_name

  - name: platform_code
    expr: platform_code

  - name: platform_name
    expr: platform_name

  - name: segment_code
    expr: segment_code

  - name: segment_name
    expr: segment_name

measures:
  - name: avg_monthly_audience
    expr: SUM(avg_monthly_unique_visitors)
    comment: "Quarterly Audience: average monthly unique visitors across the quarter"

  - name: peak_monthly_audience
    expr: MAX(peak_monthly_unique_visitors)
    comment: "Highest single-month unique visitors achieved in the quarter"

  - name: quarterly_total_visits
    expr: SUM(quarterly_total_visits)
    comment: "Total visits across all months of the quarter"

  - name: quarterly_total_minutes
    expr: SUM(quarterly_total_minutes)
    comment: "Total engagement minutes across the quarter"

  - name: avg_qoq_growth_pct
    expr: AVG(qoq_growth_pct)
    comment: "Quarter-over-Quarter audience growth percentage"

  - name: avg_reach_pct
    expr: AVG(avg_reach_pct)
    comment: "Average quarterly internet population reach %"
$$;

-- ------------------------------------------------------------------------------
-- 3. mv_executive_property_rankings
-- Pre-filtered to Total Digital + Total Audience 18+ for instant executive Q&A
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW semantic.mv_executive_property_rankings
WITH METRICS LANGUAGE YAML
COMMENT 'Executive leaderboard Metric View pre-scoped to Total Digital and Total Audience 18+.'
AS $$
version: 1.1
comment: "Executive property rankings, reach, growth, and market share (Total Digital, Total Audience 18+)"
source: platinum.platinum_executive_rankings

fields:
  - name: report_month
    expr: report_month

  - name: month_name
    expr: month_name

  - name: quarter_label
    expr: quarter_label

  - name: is_latest_month
    expr: is_latest_month

  - name: property_name
    expr: property_name

  - name: parent_company
    expr: parent_company

  - name: category_name
    expr: category_name

  - name: geo_code
    expr: geo_code

  - name: geo_name
    expr: geo_name

measures:
  - name: audience
    expr: SUM(unique_visitors)
    comment: "Total Digital Unique Visitors (Adults 18+)"

  - name: reach_pct
    expr: AVG(reach_pct)
    comment: "Internet population reach percentage"

  - name: engagement_minutes_per_visitor
    expr: AVG(avg_minutes_per_visitor)
    comment: "Average engagement minutes per visitor"

  - name: mom_growth_pct
    expr: AVG(mom_audience_growth_pct)
    comment: "Month-over-Month growth %"

  - name: yoy_growth_pct
    expr: AVG(yoy_audience_growth_pct)
    comment: "Year-over-Year growth %"

  - name: category_share_pct
    expr: AVG(category_market_share_pct)
    comment: "Market share within category (%)"

  - name: best_geo_rank
    expr: MIN(audience_rank_in_geo)
    comment: "Top rank achieved in geography (1 = highest)"
$$;
