-- ==============================================================================
-- TENETIC: Seed Comscore Intelligence Data in Supabase
-- ==============================================================================
-- Populates 15 months (2025-10-01 through 2026-12-01) across properties,
-- categories, geographies, platforms, and audience segments, plus realistic
-- raw source anomalies (duplicates, nulls, negative values, casing mismatches)
-- that Databricks Silver layer cleanses and quarantines.
-- ==============================================================================

-- 1. Categories
INSERT INTO public.categories (category_code, category_name, vertical_group, description) VALUES
('NEWS', 'News & Information', 'Publishing & Media', 'Digital journalism, breaking news, and editorial portals'),
('ENT', 'Entertainment & Streaming', 'Video & Media', 'OTT video streaming, film, and digital entertainment'),
('ECOM', 'Retail & E-Commerce', 'Commerce', 'Online marketplaces and direct-to-consumer retail'),
('FIN', 'Finance & Markets', 'Financial Services', 'Personal finance, market data, and investing platforms'),
('TECH', 'Technology & SaaS', 'Technology', 'Consumer tech news, reviews, and developer ecosystems'),
('SPORTS', 'Sports & Live Media', 'Publishing & Media', 'Live sports scores, fantasy leagues, and sports video')
ON CONFLICT (category_code) DO NOTHING;

-- 2. Properties
INSERT INTO public.properties (property_code, property_name, parent_company, category_id, property_type)
SELECT v.property_code, v.property_name, v.parent_company, c.category_id, v.property_type
FROM (VALUES
    ('APEX_NEWS',   'Apex Digital News',      'Apex Media Corp',       'NEWS',   'Multi-Platform Publisher'),
    ('STREAMPULSE', 'StreamPulse Video',      'StreamPulse Inc.',      'ENT',    'OTT Streaming Network'),
    ('NOVACOMM',    'NovaCommerce Hub',       'Nova Retail Group',     'ECOM',   'E-Commerce Marketplace'),
    ('FINSIGHT',    'FinSight Markets',       'FinSight Holdings',     'FIN',    'Financial Intelligence Portal'),
    ('CLOUDTECH',   'CloudTech Daily',        'Vanguard Digital',      'TECH',   'Tech Editorial Network'),
    ('METROSPORTS', 'MetroSports Live',       'Apex Media Corp',       'SPORTS', 'Sports Media Network'),
    ('GLOBALWIRE',  'GlobalWire Media',       'GlobalWire Ltd.',       'NEWS',   'International News Network'),
    ('CINEMAFLUX',  'CinemaFlux Plus',        'Flux Entertainment',    'ENT',    'SVOD & AVOD Platform'),
    ('MARKETNEST',  'MarketNest Direct',      'Nova Retail Group',     'ECOM',   'Omnichannel Retail'),
    ('WEALTHPULSE', 'WealthPulse Advisory',   'FinSight Holdings',     'FIN',    'Wealth & Banking Media')
) AS v(property_code, property_name, parent_company, cat_code, property_type)
JOIN public.categories c ON c.category_code = v.cat_code
ON CONFLICT (property_code) DO NOTHING;

-- 3. Geographies
INSERT INTO public.geographies (geo_code, geo_name, region_group, total_internet_population) VALUES
('US', 'United States',  'North America', 278000000),
('UK', 'United Kingdom', 'EMEA',           62500000),
('CA', 'Canada',         'North America',  34500000),
('IN', 'India',          'APAC',          765000000),
('DE', 'Germany',        'EMEA',           74000000)
ON CONFLICT (geo_code) DO NOTHING;

-- 4. Platforms
INSERT INTO public.platforms (platform_code, platform_name, device_family, is_rollup) VALUES
('TOTAL_DIGITAL', 'Total Digital',      'Cross-Platform Rollup', TRUE),
('DESKTOP',       'Desktop',            'PC / Web',              FALSE),
('MOBILE_WEB',    'Mobile Web',         'Mobile Browser',        FALSE),
('MOBILE_APP',    'Mobile App',         'Native Mobile',         FALSE),
('CTV',           'Connected TV',       'Smart TV / OTT',        FALSE)
ON CONFLICT (platform_code) DO NOTHING;

-- 5. Audience Segments
INSERT INTO public.audience_segments (segment_code, segment_name, demographic_group, age_bracket, is_total_audience) VALUES
('TOTAL_18P',  'Total Audience 18+', 'All Adults',       '18+',   TRUE),
('ADULTS_18_34', 'Adults 18-34',     'Young Adults',     '18-34', FALSE),
('ADULTS_35_54', 'Adults 35-54',     'Core Working Age', '35-54', FALSE),
('ADULTS_55P',   'Adults 55+',       'Mature Adults',    '55+',   FALSE)
ON CONFLICT (segment_code) DO NOTHING;

-- 6. Generate 15 Months of Realistic Comscore Intelligence Fact Data (2025-10 to 2026-12)
WITH months AS (
    SELECT
        gs::DATE AS report_date,
        ROW_NUMBER() OVER (ORDER BY gs) AS month_idx
    FROM generate_series('2025-10-01'::DATE, '2026-12-01'::DATE, '1 month'::INTERVAL) gs
),
prop_base AS (
    SELECT * FROM (VALUES
        ('APEX_NEWS',   'NEWS',   42000000::BIGINT, 0.022::NUMERIC, 4.8::NUMERIC),
        ('STREAMPULSE', 'ENT',    58500000::BIGINT, 0.034::NUMERIC, 26.5::NUMERIC),
        ('NOVACOMM',    'ECOM',   49000000::BIGINT, 0.028::NUMERIC, 9.2::NUMERIC),
        ('FINSIGHT',    'FIN',    24500000::BIGINT, 0.019::NUMERIC, 7.6::NUMERIC),
        ('CLOUDTECH',   'TECH',   19800000::BIGINT, 0.026::NUMERIC, 6.4::NUMERIC),
        ('METROSPORTS', 'SPORTS', 31200000::BIGINT, 0.021::NUMERIC, 11.3::NUMERIC),
        ('GLOBALWIRE',  'NEWS',   35600000::BIGINT, 0.014::NUMERIC, 5.1::NUMERIC),
        ('CINEMAFLUX',  'ENT',    44100000::BIGINT, 0.031::NUMERIC, 22.8::NUMERIC),
        ('MARKETNEST',  'ECOM',   28400000::BIGINT, 0.017::NUMERIC, 7.9::NUMERIC),
        ('WEALTHPULSE', 'FIN',    16200000::BIGINT, 0.025::NUMERIC, 8.8::NUMERIC)
    ) AS t(property_code, category_code, base_uv, monthly_growth, mins_per_visit)
),
geo_factor AS (
    SELECT * FROM (VALUES
        ('US', 1.00::NUMERIC),
        ('UK', 0.28::NUMERIC),
        ('CA', 0.16::NUMERIC),
        ('IN', 1.32::NUMERIC),
        ('DE', 0.24::NUMERIC)
    ) AS g(geo_code, gf)
),
plat_factor AS (
    SELECT * FROM (VALUES
        ('TOTAL_DIGITAL', 1.00::NUMERIC),
        ('DESKTOP',       0.34::NUMERIC),
        ('MOBILE_WEB',    0.42::NUMERIC),
        ('MOBILE_APP',    0.46::NUMERIC),
        ('CTV',           0.19::NUMERIC)
    ) AS pl(platform_code, pf)
),
seg_factor AS (
    SELECT * FROM (VALUES
        ('TOTAL_18P',    1.00::NUMERIC),
        ('ADULTS_18_34', 0.36::NUMERIC),
        ('ADULTS_35_54', 0.41::NUMERIC),
        ('ADULTS_55P',   0.23::NUMERIC)
    ) AS s(segment_code, sf)
)
INSERT INTO public.comscore_audience_metrics (
    source_record_key,
    report_date,
    grain_level,
    property_code,
    category_code,
    geo_code,
    platform_code,
    segment_code,
    unique_visitors,
    total_visits,
    total_minutes,
    page_views,
    avg_daily_visitors,
    source_batch_id
)
SELECT
    CONCAT_WS('|', m.report_date, p.property_code, g.geo_code, pl.platform_code, s.segment_code) AS source_record_key,
    m.report_date,
    'MONTHLY' AS grain_level,
    p.property_code,
    p.category_code,
    g.geo_code,
    pl.platform_code,
    s.segment_code,
    GREATEST(
        1000,
        ROUND(
            p.base_uv
            * g.gf
            * pl.pf
            * s.sf
            * POWER(1 + p.monthly_growth, m.month_idx - 1)
            * (1 + 0.05 * SIN((m.month_idx + LENGTH(p.property_code))::NUMERIC))
        )::BIGINT
    ) AS unique_visitors,
    GREATEST(
        2000,
        ROUND(
            p.base_uv * g.gf * pl.pf * s.sf
            * POWER(1 + p.monthly_growth, m.month_idx - 1)
            * (2.6 + (LENGTH(p.category_code) % 3) * 0.4)
        )::BIGINT
    ) AS total_visits,
    ROUND(
        p.base_uv * g.gf * pl.pf * s.sf
        * POWER(1 + p.monthly_growth, m.month_idx - 1)
        * 2.8 * p.mins_per_visit,
        2
    ) AS total_minutes,
    GREATEST(
        5000,
        ROUND(
            p.base_uv * g.gf * pl.pf * s.sf
            * POWER(1 + p.monthly_growth, m.month_idx - 1)
            * 6.4
        )::BIGINT
    ) AS page_views,
    GREATEST(
        400,
        ROUND(
            (p.base_uv * g.gf * pl.pf * s.sf * POWER(1 + p.monthly_growth, m.month_idx - 1)) / 8.5
        )::BIGINT
    ) AS avg_daily_visitors,
    'seed_2025_2026_v1' AS source_batch_id
FROM months m
CROSS JOIN prop_base p
CROSS JOIN geo_factor g
CROSS JOIN plat_factor pl
CROSS JOIN seg_factor s
WHERE NOT (pl.platform_code = 'CTV' AND p.category_code NOT IN ('ENT', 'SPORTS'));

-- 7. Inject Realistic Raw Data Quality Edge Cases (PDF Section 6.2)
-- Silver Layer will deduplicate, trim/normalize casing, and quarantine invalid rows.
INSERT INTO public.comscore_audience_metrics (
    source_record_key, report_date, grain_level, property_code, category_code,
    geo_code, platform_code, segment_code, unique_visitors, total_visits,
    total_minutes, page_views, avg_daily_visitors, source_batch_id
) VALUES
-- Duplicate record with slightly older timestamp
('2026-11-01|STREAMPULSE|US|TOTAL_DIGITAL|TOTAL_18P', '2026-11-01', 'MONTHLY', 'streampulse ', 'ent', 'us', 'total_digital', 'total_18p', 91234567, 250000000, 6200000000.00, 580000000, 10700000, 'raw_dup_patch'),
-- Invalid negative visitors (quarantined in Silver)
('2026-11-01|BAD_NEG|US|DESKTOP|TOTAL_18P', '2026-11-01', 'MONTHLY', 'APEX_NEWS', 'NEWS', 'US', 'DESKTOP', 'TOTAL_18P', -15000, 1000, 5000.00, 2000, 100, 'raw_corrupt_feed'),
-- Null unique_visitors (quarantined in Silver)
('2026-11-01|BAD_NULL|UK|MOBILE_WEB|TOTAL_18P', '2026-11-01', 'MONTHLY', 'NOVACOMM', 'ECOM', 'UK', 'MOBILE_WEB', 'TOTAL_18P', NULL, NULL, NULL, NULL, NULL, 'raw_corrupt_feed'),
-- Unmapped orphan property code (quarantined in Silver referential integrity check)
('2026-11-01|ORPHAN_PROP|US|TOTAL_DIGITAL|TOTAL_18P', '2026-11-01', 'MONTHLY', 'UNKNOWN_MEDIA_XYZ', 'NEWS', 'US', 'TOTAL_DIGITAL', 'TOTAL_18P', 450000, 900000, 3200000.00, 1800000, 52000, 'raw_orphan_feed');
