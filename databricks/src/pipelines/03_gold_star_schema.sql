-- ==============================================================================
-- TENETIC - Gold Layer: Conformed Dimensional Star Schema (Unity Catalog)
-- ==============================================================================
-- Resolves Section 6.3 (Data Relationships), 6.4 (Data Granularity), and
-- 6.5 (Data Consistency). Adds PK/FK constraints for Unity Catalog governance
-- and Databricks Genie join discovery.
-- ==============================================================================

USE CATALOG IDENTIFIER(:catalog_name);

-- 1. dim_category
CREATE OR REPLACE TABLE gold.dim_category (
    category_key     STRING NOT NULL COMMENT 'Surrogate key (category_code)',
    category_name    STRING NOT NULL COMMENT 'Business category display name',
    vertical_group   STRING NOT NULL COMMENT 'Top-level industry vertical',
    description      STRING,
    CONSTRAINT pk_dim_category PRIMARY KEY (category_key)
) USING DELTA
COMMENT 'Conformed Comscore Intelligence industry category dimension';

INSERT OVERWRITE gold.dim_category
SELECT
    category_code AS category_key,
    category_name,
    vertical_group,
    description
FROM silver.silver_categories;

-- 2. dim_property
CREATE OR REPLACE TABLE gold.dim_property (
    property_key     STRING NOT NULL COMMENT 'Surrogate key (property_code)',
    property_name    STRING NOT NULL COMMENT 'Digital property display name',
    parent_company   STRING NOT NULL COMMENT 'Media owner / parent corporate group',
    category_key     STRING NOT NULL COMMENT 'Primary category code',
    property_type    STRING NOT NULL COMMENT 'Publisher, OTT, Marketplace, etc.',
    is_active        BOOLEAN NOT NULL,
    CONSTRAINT pk_dim_property PRIMARY KEY (property_key)
) USING DELTA
COMMENT 'Conformed Comscore digital property / publisher dimension';

INSERT OVERWRITE gold.dim_property
SELECT
    p.property_code AS property_key,
    p.property_name,
    p.parent_company,
    COALESCE(c.category_code, 'UNKNOWN') AS category_key,
    p.property_type,
    COALESCE(p.is_active, TRUE) AS is_active
FROM silver.silver_properties p
LEFT JOIN silver.silver_categories c ON p.category_id = c.category_id;

-- 3. dim_geography
CREATE OR REPLACE TABLE gold.dim_geography (
    geo_key                   STRING NOT NULL COMMENT 'ISO-style geography code (US, UK, CA, IN, DE)',
    geo_name                  STRING NOT NULL COMMENT 'Country / Market name',
    region_group              STRING NOT NULL COMMENT 'Macro region (North America, EMEA, APAC)',
    total_internet_population BIGINT NOT NULL COMMENT 'Total universe internet population for Reach %',
    CONSTRAINT pk_dim_geography PRIMARY KEY (geo_key)
) USING DELTA
COMMENT 'Conformed geography dimension with internet universe denominator';

INSERT OVERWRITE gold.dim_geography
SELECT
    geo_code AS geo_key,
    geo_name,
    region_group,
    total_internet_population
FROM silver.silver_geographies;

-- 4. dim_platform
CREATE OR REPLACE TABLE gold.dim_platform (
    platform_key     STRING NOT NULL COMMENT 'Platform code (TOTAL_DIGITAL, DESKTOP, MOBILE_WEB, MOBILE_APP, CTV)',
    platform_name    STRING NOT NULL COMMENT 'Human-readable platform name',
    device_family    STRING NOT NULL COMMENT 'Device classification',
    is_rollup        BOOLEAN NOT NULL COMMENT 'TRUE for deduplicated Total Digital; do not sum with component platforms',
    CONSTRAINT pk_dim_platform PRIMARY KEY (platform_key)
) USING DELTA
COMMENT 'Platform dimension. IMPORTANT: TOTAL_DIGITAL is deduplicated and must not be summed with individual device platforms.';

INSERT OVERWRITE gold.dim_platform
SELECT
    platform_code AS platform_key,
    platform_name,
    device_family,
    is_rollup
FROM silver.silver_platforms;

-- 5. dim_audience_segment
CREATE OR REPLACE TABLE gold.dim_audience_segment (
    segment_key       STRING NOT NULL COMMENT 'Segment code (TOTAL_18P, ADULTS_18_34, etc.)',
    segment_name      STRING NOT NULL COMMENT 'Demographic segment display name',
    demographic_group STRING NOT NULL,
    age_bracket       STRING NOT NULL,
    is_total_audience BOOLEAN NOT NULL COMMENT 'TRUE for Total Audience 18+ rollup',
    CONSTRAINT pk_dim_audience_segment PRIMARY KEY (segment_key)
) USING DELTA
COMMENT 'Audience demographic segment dimension';

INSERT OVERWRITE gold.dim_audience_segment
SELECT
    segment_code AS segment_key,
    segment_name,
    demographic_group,
    age_bracket,
    is_total_audience
FROM silver.silver_audience_segments;

-- 6. dim_date
CREATE OR REPLACE TABLE gold.dim_date (
    date_key            DATE NOT NULL COMMENT 'Month start date (YYYY-MM-01)',
    year_num            INT NOT NULL,
    quarter_num         INT NOT NULL,
    quarter_label       STRING NOT NULL COMMENT 'e.g. 2026-Q4',
    month_num           INT NOT NULL,
    month_label         STRING NOT NULL COMMENT 'e.g. 2026-12',
    month_name          STRING NOT NULL,
    is_latest_month     BOOLEAN NOT NULL COMMENT 'TRUE for the most recent available reporting month',
    is_latest_completed_quarter BOOLEAN NOT NULL COMMENT 'TRUE for the latest completed calendar quarter',
    CONSTRAINT pk_dim_date PRIMARY KEY (date_key)
) USING DELTA
COMMENT 'Monthly reporting calendar dimension with relative current/prior period flags';

INSERT OVERWRITE gold.dim_date
WITH bounds AS (
    SELECT MAX(report_date) AS max_date FROM silver.silver_comscore_audience_metrics
),
distinct_dates AS (
    SELECT DISTINCT report_date FROM silver.silver_comscore_audience_metrics
)
SELECT
    d.report_date AS date_key,
    YEAR(d.report_date) AS year_num,
    QUARTER(d.report_date) AS quarter_num,
    CONCAT(YEAR(d.report_date), '-Q', QUARTER(d.report_date)) AS quarter_label,
    MONTH(d.report_date) AS month_num,
    DATE_FORMAT(d.report_date, 'yyyy-MM') AS month_label,
    DATE_FORMAT(d.report_date, 'MMM yyyy') AS month_name,
    d.report_date = b.max_date AS is_latest_month,
    (
        YEAR(d.report_date) = YEAR(ADD_MONTHS(TRUNC(b.max_date, 'QUARTER'), -3))
        AND QUARTER(d.report_date) = QUARTER(ADD_MONTHS(TRUNC(b.max_date, 'QUARTER'), -3))
    ) AS is_latest_completed_quarter
FROM distinct_dates d
CROSS JOIN bounds b;

-- 7. fact_comscore_audience_monthly
CREATE OR REPLACE TABLE gold.fact_comscore_audience_monthly (
    record_id          STRING NOT NULL,
    date_key           DATE NOT NULL,
    property_key       STRING NOT NULL,
    category_key       STRING NOT NULL,
    geo_key            STRING NOT NULL,
    platform_key       STRING NOT NULL,
    segment_key        STRING NOT NULL,
    unique_visitors    BIGINT NOT NULL COMMENT 'Deduplicated monthly unique audience visitors',
    total_visits       BIGINT NOT NULL COMMENT 'Total monthly sessions / visits',
    total_minutes      DECIMAL(18, 2) NOT NULL COMMENT 'Total audience engagement minutes',
    page_views         BIGINT NOT NULL,
    avg_daily_visitors BIGINT NOT NULL,
    source_batch_id    STRING,
    _gold_loaded_at    TIMESTAMP,
    CONSTRAINT pk_fact_comscore PRIMARY KEY (date_key, property_key, geo_key, platform_key, segment_key),
    CONSTRAINT fk_fact_date FOREIGN KEY (date_key) REFERENCES gold.dim_date(date_key) NOT ENFORCED,
    CONSTRAINT fk_fact_property FOREIGN KEY (property_key) REFERENCES gold.dim_property(property_key) NOT ENFORCED,
    CONSTRAINT fk_fact_category FOREIGN KEY (category_key) REFERENCES gold.dim_category(category_key) NOT ENFORCED,
    CONSTRAINT fk_fact_geo FOREIGN KEY (geo_key) REFERENCES gold.dim_geography(geo_key) NOT ENFORCED,
    CONSTRAINT fk_fact_platform FOREIGN KEY (platform_key) REFERENCES gold.dim_platform(platform_key) NOT ENFORCED,
    CONSTRAINT fk_fact_segment FOREIGN KEY (segment_key) REFERENCES gold.dim_audience_segment(segment_key) NOT ENFORCED
) USING DELTA
COMMENT 'Gold fact table at exact grain: (Month x Property x Geography x Platform x Audience Segment)';

INSERT OVERWRITE gold.fact_comscore_audience_monthly
SELECT
    s.record_id,
    s.report_date AS date_key,
    s.property_code AS property_key,
    COALESCE(s.category_code, p.category_key) AS category_key,
    s.geo_code AS geo_key,
    s.platform_code AS platform_key,
    s.segment_code AS segment_key,
    s.unique_visitors,
    s.total_visits,
    s.total_minutes,
    s.page_views,
    s.avg_daily_visitors,
    s.source_batch_id,
    current_timestamp() AS _gold_loaded_at
FROM silver.silver_comscore_audience_metrics s
JOIN gold.dim_property p ON s.property_code = p.property_key;
