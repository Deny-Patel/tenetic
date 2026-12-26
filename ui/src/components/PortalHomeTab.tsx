import React from "react";
import {
  Sparkles,
  ArrowRight,
  Radio,
  Globe2,
  Layers,
  Bot,
  Activity,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type { LiveTelemetry, SpecialistAgent } from "../types";

interface PortalHomeTabProps {
  telemetry: LiveTelemetry | null;
  agents: SpecialistAgent[];
  onLaunchAskAi: (domain?: string, presetQuestion?: string) => void;
  onNavigateTab: (tab: "supabase" | "medallion" | "validation") => void;
}

const BADGE_CLASSES: Record<string, string> = {
  sky: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  indigo: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
  emerald: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  amber: "border-amber-500/40 bg-amber-500/10 text-amber-300",
};

export const PortalHomeTab: React.FC<PortalHomeTabProps> = ({
  telemetry,
  agents,
  onLaunchAskAi,
  onNavigateTab,
}) => {
  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/60 p-7 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
              <Bot className="h-3.5 w-3.5" />
              <span>MULTI-AGENT GENIE SUPERVISOR • COMSCORE INTELLIGENCE</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              Transforming Comscore Intelligence into Governed Natural-Language Decisions
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Tenetic connects live Supabase REST feeds through a 4-tier Databricks Medallion &amp;
              Platinum Lakehouse into curated Unity Catalog Metric Views—orchestrated by a
              weighted Supervisor Router across 4 domain-specialized Databricks Genie Agents.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => onLaunchAskAi()}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400"
              >
                <Sparkles className="h-4 w-4" />
                Launch Genie Supervisor
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigateTab("supabase")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
              >
                <Radio className="h-4 w-4 text-emerald-400" />
                Inspect Live Supabase Feed
              </button>
            </div>
          </div>

          {/* Live Executive Snapshot Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-sky-400">
                Live US Market Pulse ({telemetry?.latestMonth?.slice(0, 7) || "2026-12"})
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {telemetry?.mode === "supabase_live"
                  ? "Supabase Live"
                  : telemetry?.mode === "databricks_sql"
                    ? "Databricks Live SQL"
                    : "Local Sync"}
              </span>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                <div className="text-[11px] text-slate-400">#1 Audience Leader (Total Digital)</div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-base font-bold text-white">
                    {telemetry?.topProperty?.name || "StreamPulse Video"}
                  </span>
                  <span className="font-mono text-sm font-semibold text-sky-300">
                    {telemetry?.topProperty
                      ? `${(telemetry.topProperty.visitors / 1_000_000).toFixed(2)}M`
                      : "96.98M"}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {telemetry?.topProperty?.category || "Entertainment & Streaming"} •{" "}
                  {telemetry?.topProperty?.reachPct ?? 34.89}% US Reach
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[11px] text-slate-400">Top Stickiness</div>
                  <div className="mt-1 text-sm font-bold text-emerald-300">
                    {telemetry?.topEngagementProperty?.minutesPerVisitor ?? 74.2} min/vis
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {telemetry?.topEngagementProperty?.name || "StreamPulse Video"}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[11px] text-slate-400">US Digital Volume</div>
                  <div className="mt-1 text-sm font-bold text-indigo-300">
                    {telemetry ? `${(telemetry.totalUsVisitors / 1_000_000).toFixed(1)}M` : "491.0M"}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Across {telemetry?.activeProperties ?? 10} properties
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Architecture KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Governed Digital Properties</span>
            <Activity className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {telemetry?.activeProperties ?? 10}
          </div>
          <div className="mt-1 text-xs text-slate-400">Deduplicated via Silver DQ &amp; Gold</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Global Comscore Markets</span>
            <Globe2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {telemetry?.globalMarkets ?? 5}
          </div>
          <div className="mt-1 text-xs text-slate-400">US, UK, Canada, India, Germany</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Unity Catalog Metric Views</span>
            <Layers className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">3 Views</div>
          <div className="mt-1 text-xs text-slate-400">YAML v1.1 composable MEASURE()</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Genie Specialist Agents</span>
            <ShieldCheck className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{agents.length || 4} Agents</div>
          <div className="mt-1 text-xs text-slate-400">REST + Managed MCP Dual-Protocol</div>
        </div>
      </section>

      {/* 4 Domain Specialist Genie Agents */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white">
              Multi-Agent Genie Supervisor Routing Domains
            </h3>
            <p className="text-xs text-slate-400">
              Each specialist Databricks Genie Space is restricted strictly to its curated{" "}
              <code className="text-sky-300">tenetic.semantic.mv_*</code> Metric Views. Click any
              domain to launch a pre-routed query.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab("validation")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Run 7-Case Genie Validation Benchmark →
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {agents.map((agent) => (
            <div
              key={agent.domain}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-slate-700"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${
                      BADGE_CLASSES[agent.badgeColor] || BADGE_CLASSES.sky
                    }`}
                  >
                    {agent.shortLabel}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    Space: {agent.spaceId ? `${agent.spaceId.slice(0, 12)}...` : "sandbox"}
                  </span>
                </div>
                <h4 className="mt-3 text-base font-semibold text-white">{agent.name}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{agent.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {agent.metricViews.map((mv) => (
                    <span
                      key={mv}
                      className="rounded bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-sky-300"
                    >
                      {mv.replace("tenetic.", "")}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <button
                  onClick={() => onLaunchAskAi(agent.domain, agent.sampleQuestions[0])}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-600"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Ask This Specialist
                </button>
                <button
                  onClick={() => onNavigateTab("medallion")}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  View Lineage →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
