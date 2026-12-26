-- ==============================================================================
-- TENETIC - Certified Example SQL Queries for Databricks Genie Knowledge Store
-- ==============================================================================

-- Q1: "Which property performed best this month?" / "Which property had the highest audience?"
SELECT
    property_name,
    category_name,
    geo_name,
    audience AS unique_visitors,
    reach_pct,
    mom_growth_pct
FROM semantic.mv_executive_property_rankings
WHERE is_latest_month = TRUE
  AND geo_code = 'US'
GROUP BY property_name, category_name, geo_name
ORDER BY audience DESC
LIMIT 1;

-- Q2: "Show me the top five properties by audience." (PDF Section 18)
SELECT
    property_name,
    category_name,
    audience AS unique_visitors,
    reach_pct,
    engagement_minutes_per_visitor,
    yoy_growth_pct
FROM semantic.mv_executive_property_rankings
WHERE is_latest_month = TRUE
  AND geo_code = 'US'
GROUP BY property_name, category_name
ORDER BY audience DESC
LIMIT 5;

-- Q3: "Which property had the highest audience last quarter?" (PDF Section 4 & 17.6)
SELECT
    quarter_label,
    property_name,
    category_name,
    avg_monthly_audience,
    avg_qoq_growth_pct,
    avg_reach_pct
FROM semantic.mv_quarterly_property_performance
WHERE is_latest_completed_quarter = TRUE
  AND geo_code = 'US'
  AND platform_code = 'TOTAL_DIGITAL'
  AND segment_code = 'TOTAL_18P'
GROUP BY quarter_label, property_name, category_name
ORDER BY avg_monthly_audience DESC
LIMIT 1;

-- Q4: "How has audience changed compared with last year?" (PDF Section 2)
SELECT
    property_name,
    category_name,
    audience AS current_month_visitors,
    yoy_growth_pct,
    mom_growth_pct
FROM semantic.mv_executive_property_rankings
WHERE is_latest_month = TRUE
  AND geo_code = 'US'
GROUP BY property_name, category_name
ORDER BY yoy_growth_pct DESC;

-- Q5: "Compare audience across platforms for StreamPulse Video this month"
SELECT
    platform_name,
    unique_visitors,
    total_visits,
    avg_minutes_per_visitor,
    avg_reach_pct
FROM semantic.mv_comscore_audience
WHERE is_latest_month = TRUE
  AND property_code = 'STREAMPULSE'
  AND geo_code = 'US'
  AND segment_code = 'TOTAL_18P'
  AND is_platform_rollup = FALSE
GROUP BY platform_name
ORDER BY unique_visitors DESC;

-- Q6: "What is the category market share in the United States this month?"
SELECT
    category_name,
    property_name,
    audience,
    category_share_pct
FROM semantic.mv_executive_property_rankings
WHERE is_latest_month = TRUE
  AND geo_code = 'US'
GROUP BY category_name, property_name
ORDER BY category_name, audience DESC;
