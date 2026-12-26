import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Sparkles,
  Zap,
  Brain,
  Copy,
  Check,
  Download,
  BarChart2,
  Table2,
  Loader2,
  X,
  Bot,
  RotateCcw,
} from "lucide-react";
import type { GenieResponse, SpecialistAgent } from "../types";
import { DataChart } from "./DataChart";
import { exportRowsToCsv } from "../utils/exportBrief";

type AssistantSpeed = "instant" | "hybrid" | "live_genie";

interface ChatTurn {
  id: string;
  question: string;
  response?: GenieResponse;
  error?: string;
}

interface TeneticCopilotProps {
  variant: "embedded" | "floating";
  open?: boolean;
  onClose?: () => void;
  externalDomain?: string;
  externalPrompt?: string;
  onConsumeExternalPrompt?: () => void;
}

const DEFAULT_SUGGESTIONS = [
  "Which property performed best this month?",
  "Show me the top five properties by audience.",
  "Compare audience and engagement across platforms for StreamPulse Video this month.",
  "What is each property's category market share in the United Kingdom this month?",
];

const SPECIALIST_BADGE_COLORS: Record<string, string> = {
  sky: "border-[#95B9FF] bg-[#DCE8FF] text-[#001A63]",
  indigo: "border-indigo-200 bg-indigo-50 text-indigo-800",
  emerald: "border-[#5ACC9B]/60 bg-[#5ACC9B]/20 text-[#001A63]",
  amber: "border-amber-200 bg-amber-50 text-amber-900",
};

function renderPlainExecutiveText(text: string): React.ReactNode {
  const cleaned = text
    .replace(/tenetic\.semantic\.\w+/gi, "governed audience view")
    .replace(/\bSemantic Sandbox\b/gi, "Tenetic Genie");
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-bold text-[#001A63]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function formatCellValue(col: string, val: string | number | null): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "number") {
    if (
      col.includes("pct") ||
      col.includes("share") ||
      col.includes("growth") ||
      col.includes("reach")
    ) {
      return `${val}%`;
    }
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
    return val.toLocaleString();
  }
  return String(val);
}

function cleanColumnName(col: string): string {
  return col
    .replace(/_/g, " ")
    .replace(/\bpct\b/gi, "%")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TeneticCopilot: React.FC<TeneticCopilotProps> = ({
  variant,
  open = true,
  onClose,
  externalDomain,
  externalPrompt,
  onConsumeExternalPrompt,
}) => {
  const [agents, setAgents] = useState<SpecialistAgent[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>("auto");
  const [speed, setSpeed] = useState<AssistantSpeed>("instant");
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("Routing to specialist Genie agent...");
  const [activeAgentDomain, setActiveAgentDomain] = useState<string | null>(null);
  const [viewModeByTurn, setViewModeByTurn] = useState<Record<string, "chart" | "table">>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [convBySpace, setConvBySpace] = useState<Record<string, string>>({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastPromptRef = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/supervisor/agents")
      .then((r) => r.json())
      .then((d) => setAgents(d.agents || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (externalDomain) setSelectedDomain(externalDomain);
    if (externalPrompt && lastPromptRef.current !== externalPrompt) {
      lastPromptRef.current = externalPrompt;
      void askQuestion(externalPrompt, externalDomain);
      onConsumeExternalPrompt?.();
    }
  }, [externalDomain, externalPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, loading]);

  const activeSpecialist = agents.find((a) => a.domain === selectedDomain);
  const suggestedPrompts = activeSpecialist?.sampleQuestions?.length
    ? activeSpecialist.sampleQuestions
    : DEFAULT_SUGGESTIONS;

  async function askQuestion(
    rawQ: string,
    overrideDomain?: string,
    overrideSpeed?: AssistantSpeed
  ) {
    const q = rawQ.trim();
    if (!q || loading) return;

    const useDomain = overrideDomain ?? selectedDomain;
    const useSpeed = overrideSpeed ?? speed;
    const turnId = `msg-${Date.now()}`;

    setInput("");
    setLoading(true);
    setActiveAgentDomain(useDomain !== "auto" ? useDomain : null);
    setStatusText(
      useDomain !== "auto"
        ? `Asking ${agents.find((a) => a.domain === useDomain)?.name || "Genie Specialist"}...`
        : "Supervisor Genie routing your question..."
    );

    const lastSpace = turns[turns.length - 1]?.response?.supervisor?.spaceId;

    try {
      const res = await fetch("/api/supervisor/ask-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          domain: useDomain === "auto" ? undefined : useDomain,
          speedMode: useSpeed,
          conversationId: lastSpace ? convBySpace[lastSpace] : undefined,
          conversationSpaceId: lastSpace,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Unable to complete request (${res.status}).`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalPayload: GenieResponse | null = null;
      let errText: string | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const chunk = buffer.slice(0, boundary).trim();
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf("\n\n");
          if (!chunk) continue;

          let evtName = "message";
          let dataLine = "";
          for (const line of chunk.split("\n")) {
            if (line.startsWith("event:")) evtName = line.slice(6).trim();
            if (line.startsWith("data:")) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;

          try {
            const parsed = JSON.parse(dataLine);
            if (evtName === "progress") {
              if (parsed.domain) setActiveAgentDomain(parsed.domain);
              setStatusText(
                parsed.specialistName
                  ? `${parsed.specialistName}: ${parsed.detail || "analyzing..."}`
                  : parsed.detail || "Genie analyzing..."
              );
            } else if (evtName === "result") {
              finalPayload = parsed as GenieResponse;
            } else if (evtName === "error") {
              errText = parsed.error || "Query execution failed.";
            }
          } catch {
            // Ignore partial JSON frames
          }
        }
      }

      if (errText) throw new Error(errText);
      if (!finalPayload) throw new Error("No Genie response received.");

      if (finalPayload.supervisor?.domain) {
        setActiveAgentDomain(finalPayload.supervisor.domain);
      }
      if (finalPayload.supervisor?.spaceId && finalPayload.conversationId) {
        setConvBySpace((prev) => ({
          ...prev,
          [finalPayload!.supervisor!.spaceId]: finalPayload!.conversationId,
        }));
      }

      setTurns((prev) => [...prev, { id: turnId, question: q, response: finalPayload! }]);
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          id: turnId,
          question: q,
          error: err instanceof Error ? err.message : "Something went wrong.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy(turn: ChatTurn) {
    if (!turn.response) return;
    await navigator.clipboard.writeText(turn.response.answer.replace(/\*\*([^*]+)\*\*/g, "$1"));
    setCopiedId(turn.id);
    setTimeout(() => setCopiedId((c) => (c === turn.id ? null : c)), 1800);
  }

  if (variant === "floating" && !open) return null;

  const isFloating = variant === "floating";

  return (
    <div
      className={
        isFloating
          ? "fixed bottom-5 right-5 z-50 flex h-[610px] max-h-[84vh] w-[calc(100vw-2rem)] max-w-[440px] flex-col overflow-hidden rounded-3xl border border-[#D8E5F4] bg-white shadow-2xl shadow-[#001A63]/20"
          : "flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[#D8E5F4] bg-white shadow-xl shadow-[#001A63]/5"
      }
    >
      {/* Corporate AI Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#001A63] via-[#143AA2] to-[#2072E5] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
            <Bot className="h-4 w-4 text-[#5ACC9B]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold tracking-tight">
                Tenetic Genie Supervisor
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#5ACC9B]/20 px-2 py-0.5 text-[10px] font-bold text-[#5ACC9B]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5ACC9B]" />
                {agents.length || 4} Agents
              </span>
            </div>
            <p className="text-[11px] text-[#DCE8FF]">
              Auto-route or choose a specialist Genie agent below
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Speed Selector */}
          <div className="inline-flex rounded-lg bg-black/25 p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setSpeed("instant")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                speed === "instant"
                  ? "bg-[#5ACC9B] text-[#001A63]"
                  : "text-[#DCE8FF] hover:bg-white/10"
              }`}
              title="Instant response (<50ms)"
            >
              <Zap className="h-3 w-3" /> Fast
            </button>
            <button
              type="button"
              onClick={() => setSpeed("hybrid")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                speed === "hybrid"
                  ? "bg-white text-[#001A63]"
                  : "text-[#DCE8FF] hover:bg-white/10"
              }`}
              title="Verified Cache + Live Genie Agent"
            >
              <Sparkles className="h-3 w-3" /> Hybrid
            </button>
            <button
              type="button"
              onClick={() => setSpeed("live_genie")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${
                speed === "live_genie"
                  ? "bg-[#95B9FF] text-[#001A63]"
                  : "text-[#DCE8FF] hover:bg-white/10"
              }`}
              title="Always query fresh live Genie agent"
            >
              <Brain className="h-3 w-3" /> Live
            </button>
          </div>

          {turns.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setTurns([]);
                setActiveAgentDomain(null);
              }}
              className="rounded-lg p-1.5 text-[#DCE8FF] hover:bg-white/15 hover:text-white"
              title="Clear chat"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          {isFloating && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#DCE8FF] hover:bg-white/15 hover:text-white"
              aria-label="Close Tenetic Genie AI"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Genie Specialist Agent Selector Strip */}
      <div className="border-b border-[#E1EAF5] bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDomain("auto")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
              selectedDomain === "auto"
                ? "border-[#001A63] bg-[#001A63] text-white"
                : "border-[#D8E5F4] bg-[#F2F6FB] text-[#0A205C] hover:border-[#2072E5]"
            }`}
          >
            <Sparkles className="h-3 w-3 text-[#5ACC9B]" />
            Auto-Route Genie
          </button>

          {agents.map((agent) => {
            const isSelected = selectedDomain === agent.domain;
            const isRecentlyRouted = activeAgentDomain === agent.domain && selectedDomain === "auto";
            return (
              <button
                key={agent.domain}
                type="button"
                onClick={() =>
                  setSelectedDomain((cur) => (cur === agent.domain ? "auto" : agent.domain))
                }
                title={agent.description}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  isSelected
                    ? "border-[#2072E5] bg-[#DCE8FF] font-bold text-[#001A63]"
                    : isRecentlyRouted
                      ? "border-[#5ACC9B] bg-[#5ACC9B]/15 text-[#001A63]"
                      : "border-[#E1EAF5] bg-[#F2F6FB] text-[#3D3D3D] hover:border-[#2072E5] hover:text-[#001A63]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isSelected || isRecentlyRouted ? "bg-[#5ACC9B]" : "bg-[#95B9FF]"
                  }`}
                />
                <span>{agent.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Transcript Body */}
      <div
        className={`flex-1 space-y-4 overflow-y-auto bg-[#F2F6FB] p-4 sm:p-5 ${
          isFloating ? "" : "min-h-[340px] max-h-[560px]"
        }`}
      >
        {turns.length === 0 && !loading && (
          <div className="rounded-2xl border border-[#E1EAF5] bg-white p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DCE8FF] text-[#001A63]">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0 space-y-3">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#001A63]">
                    {activeSpecialist
                      ? `${activeSpecialist.name} Ready`
                      : "Ask Any Consumer or Media Intelligence Question"}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#3D3D3D]">
                    {activeSpecialist
                      ? activeSpecialist.description
                      : "Leave Auto-Route active or select a specialist Genie agent above to target a specific analytics domain."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {suggestedPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void askQuestion(q)}
                      className="rounded-xl border border-[#D8E5F4] bg-[#F2F6FB] px-3 py-1.5 text-left text-[11px] font-medium text-[#001A63] transition hover:border-[#2072E5] hover:bg-[#DCE8FF]/60"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {turns.map((turn) => {
          const resp = turn.response;
          const sup = resp?.supervisor;
          const activeView = viewModeByTurn[turn.id] || "chart";
          const hasChart = Boolean(
            resp?.chartConfig && resp.chartType !== "none" && resp.rows.length > 1
          );

          return (
            <div key={turn.id} className="space-y-3">
              {/* User Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#001A63] px-4 py-2.5 text-xs font-medium text-white shadow-xs">
                  {turn.question}
                </div>
              </div>

              {/* Error */}
              {turn.error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  {turn.error}
                </div>
              )}

              {/* Assistant Response with Active Specialist Genie Badge */}
              {resp && (
                <div className="min-w-0 space-y-3 rounded-2xl rounded-tl-sm border border-[#E1EAF5] bg-white p-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sup && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${
                            SPECIALIST_BADGE_COLORS[sup.badgeColor] || SPECIALIST_BADGE_COLORS.sky
                          }`}
                        >
                          <Bot className="h-3 w-3" />
                          {sup.specialistName}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-[#5A78A6]">
                      {sup?.cached
                        ? `Cached (${resp.executionMs}ms)`
                        : resp.mode === "databricks_live"
                          ? `Live Genie (${(resp.executionMs / 1000).toFixed(1)}s)`
                          : `Fast (${resp.executionMs}ms)`}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#0A205C] sm:text-[13px]">
                    {renderPlainExecutiveText(resp.answer)}
                  </p>

                  {/* View Switcher & Actions */}
                  {resp.rows.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {hasChart ? (
                        <div className="inline-flex rounded-lg border border-[#E1EAF5] bg-[#F2F6FB] p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              setViewModeByTurn((p) => ({ ...p, [turn.id]: "chart" }))
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                              activeView === "chart"
                                ? "bg-white font-bold text-[#001A63] shadow-2xs"
                                : "text-[#5A78A6]"
                            }`}
                          >
                            <BarChart2 className="h-3 w-3" /> Chart
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setViewModeByTurn((p) => ({ ...p, [turn.id]: "table" }))
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                              activeView === "table"
                                ? "bg-white font-bold text-[#001A63] shadow-2xs"
                                : "text-[#5A78A6]"
                            }`}
                          >
                            <Table2 className="h-3 w-3" /> Table
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#5A78A6]">
                          Summary Metrics
                        </span>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopy(turn)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E1EAF5] bg-[#F2F6FB] px-2 py-1 text-[11px] font-semibold text-[#001A63] hover:bg-[#DCE8FF]"
                        >
                          {copiedId === turn.id ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copiedId === turn.id ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => exportRowsToCsv(resp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E1EAF5] bg-[#F2F6FB] px-2 py-1 text-[11px] font-semibold text-[#001A63] hover:bg-[#DCE8FF]"
                        >
                          <Download className="h-3 w-3" /> CSV
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Chart or Compact Data Table */}
                  {hasChart && activeView === "chart" && resp.chartConfig && (
                    <DataChart
                      rows={resp.rows}
                      chartType={resp.chartType}
                      xKey={resp.chartConfig.xKey}
                      yKey={resp.chartConfig.yKey}
                      yLabel={resp.chartConfig.yLabel}
                    />
                  )}

                  {resp.rows.length > 0 && (!hasChart || activeView === "table") && (
                    <div className="w-full max-w-full overflow-x-auto rounded-xl border border-[#E1EAF5]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="bg-[#F2F6FB] text-[#5A78A6]">
                          <tr>
                            {resp.columns.map((col) => (
                              <th
                                key={col}
                                className="whitespace-nowrap border-b border-[#E1EAF5] px-3 py-2 font-semibold"
                              >
                                {cleanColumnName(col)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EAF5]">
                          {resp.rows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-[#F2F6FB]/60">
                              {resp.columns.map((col) => (
                                <td
                                  key={col}
                                  className="whitespace-nowrap px-3 py-2 text-[#0A205C]"
                                >
                                  {formatCellValue(col, row[col])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Suggested Follow-Ups */}
                  {sup?.followUps && sup.followUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-[#E1EAF5] pt-2.5">
                      {sup.followUps.slice(0, 2).map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          disabled={loading}
                          onClick={() => void askQuestion(fq, "auto")}
                          className="rounded-full border border-[#D8E5F4] bg-[#F2F6FB] px-2.5 py-1 text-[11px] font-medium text-[#001A63] hover:border-[#2072E5] hover:bg-[#DCE8FF]/60"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#E1EAF5] bg-white px-4 py-3 text-xs font-medium text-[#001A63] shadow-2xs">
            <Loader2 className="h-4 w-4 animate-spin text-[#2072E5]" />
            <span>{statusText}</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askQuestion(input);
        }}
        className="flex items-center gap-2 border-t border-[#E1EAF5] bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            activeSpecialist
              ? `Ask ${activeSpecialist.name}...`
              : "Ask Tenetic Genie (auto-routes to best specialist)..."
          }
          className="min-w-0 flex-1 rounded-xl border border-[#D8E5F4] bg-[#F2F6FB] px-3.5 py-2 text-xs font-medium text-[#0A205C] placeholder-[#5A78A6] focus:border-[#2072E5] focus:bg-white focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#001A63] via-[#2667D8] to-[#2072E5] px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-95 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          Ask
        </button>
      </form>
    </div>
  );
};
