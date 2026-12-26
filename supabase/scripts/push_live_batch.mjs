/**
 * Tenetic - Supabase REST API Live Data Client & Batch Pusher
 * -----------------------------------------------------------------------------
 * Demonstrates reading and pushing live Comscore Intelligence operational rows
 * directly via Supabase PostgREST (/rest/v1/*) endpoints.
 *
 * Usage:
 *   node supabase/scripts/push_live_batch.mjs check
 *   node supabase/scripts/push_live_batch.mjs push
 */

import fs from "node:fs";
import path from "node:path";

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadDotEnv();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_URL.includes("your-project-ref")) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY in .env"
  );
  process.exit(1);
}

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
};

async function checkFeed() {
  const url = `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/v_live_comscore_feed?select=report_date,property_name,geo_code,platform_name,segment_name,unique_visitors,estimated_reach_pct&order=report_date.desc,unique_visitors.desc&limit=10`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Supabase REST error ${res.status}: ${await res.text()}`);
  }
  const rows = await res.json();
  console.log(`Fetched ${rows.length} live Comscore rows from Supabase REST API:`);
  console.table(rows);
}

async function pushLiveBatch() {
  const batchId = `live_api_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "_")}`;
  const sampleLiveRows = [
    {
      source_record_key: `2026-12-01|STREAMPULSE|US|TOTAL_DIGITAL|TOTAL_18P|${Date.now()}`,
      report_date: "2026-12-01",
      grain_level: "MONTHLY",
      property_code: "STREAMPULSE",
      category_code: "ENT",
      geo_code: "US",
      platform_code: "TOTAL_DIGITAL",
      segment_code: "TOTAL_18P",
      unique_visitors: 94850000,
      total_visits: 268400000,
      total_minutes: 7112600000.0,
      page_views: 615000000,
      avg_daily_visitors: 11158823,
      source_batch_id: batchId,
    },
    {
      source_record_key: `2026-12-01|APEX_NEWS|US|TOTAL_DIGITAL|TOTAL_18P|${Date.now()}`,
      report_date: "2026-12-01",
      grain_level: "MONTHLY",
      property_code: "APEX_NEWS",
      category_code: "NEWS",
      geo_code: "US",
      platform_code: "TOTAL_DIGITAL",
      segment_code: "TOTAL_18P",
      unique_visitors: 59320000,
      total_visits: 184200000,
      total_minutes: 884160000.0,
      page_views: 425000000,
      avg_daily_visitors: 6978823,
      source_batch_id: batchId,
    },
  ];

  const url = `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/comscore_audience_metrics`;
  const res = await fetch(url, {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify(sampleLiveRows),
  });
  if (!res.ok) {
    throw new Error(`Supabase insert failed ${res.status}: ${await res.text()}`);
  }
  const inserted = await res.json();
  console.log(`Inserted ${inserted.length} live rows into Supabase (batch ${batchId}).`);
}

const cmd = process.argv[2] || "check";
if (cmd === "push") {
  await pushLiveBatch();
} else {
  await checkFeed();
}
