import React, { useState } from "react";

interface DataChartProps {
  rows: Array<Record<string, string | number | null>>;
  chartType: "bar" | "line" | "none";
  xKey: string;
  yKey: string;
  yLabel: string;
}

function formatAxisValue(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
  return String(v);
}

const DONUT_COLORS = [
  "#001A63",
  "#2072E5",
  "#5ACC9B",
  "#2667D8",
  "#143AA2",
  "#3388FF",
];

export const DataChart: React.FC<DataChartProps> = ({
  rows,
  chartType,
  xKey,
  yKey,
  yLabel,
}) => {
  const [mode, setMode] = useState<"primary" | "donut">("primary");

  if (chartType === "none" || rows.length < 2) return null;

  const data = rows.slice(0, 15).map((r) => ({
    label: String(r[xKey] ?? ""),
    value: Number(r[yKey] ?? 0),
  }));

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const canShowDonut = chartType === "bar" && data.every((d) => d.value > 0) && data.length <= 10;

  if (mode === "donut" && canShowDonut) {
    const sliceData = data.slice(0, 6);
    const total = Math.max(
      sliceData.reduce((s, d) => s + d.value, 0),
      1
    );
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (
      <div className="rounded-xl border border-[#E1EAF5] bg-[#F2F6FB] p-4">
        <div className="mb-3 flex items-center justify-between text-xs text-[#5A78A6]">
          <span className="font-semibold text-[#0A205C]">{yLabel} Share Distribution</span>
          <div className="inline-flex rounded-md border border-[#E1EAF5] bg-white p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode("primary")}
              className="rounded px-2 py-0.5 text-[#5A78A6] hover:text-[#0A205C]"
            >
              Bar
            </button>
            <button
              type="button"
              onClick={() => setMode("donut")}
              className="rounded bg-[#DCE8FF] px-2 py-0.5 font-semibold text-[#001A63]"
            >
              Donut
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <svg viewBox="0 0 150 150" className="h-36 w-36 shrink-0">
            {sliceData.map((d, idx) => {
              const frac = d.value / total;
              const segLen = frac * circumference;
              const dashArray = `${segLen} ${circumference - segLen}`;
              const dashOffset = -offset;
              offset += segLen;
              return (
                <circle
                  key={idx}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="transparent"
                  stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                  strokeWidth="20"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 75 75)"
                >
                  <title>{`${d.label}: ${(frac * 100).toFixed(1)}%`}</title>
                </circle>
              );
            })}
            <text x="75" y="72" textAnchor="middle" className="fill-[#5A78A6] text-[9px]">
              TOTAL
            </text>
            <text x="75" y="86" textAnchor="middle" className="fill-[#0A205C] text-[12px] font-bold">
              {formatAxisValue(total)}
            </text>
          </svg>
          <div className="flex-1 space-y-1.5 text-xs">
            {sliceData.map((d, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 truncate text-[#3D3D3D]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                  />
                  {d.label}
                </span>
                <span className="font-mono font-medium text-[#0A205C]">
                  {((d.value / total) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (chartType === "line") {
    const width = 680;
    const height = 210;
    const padX = 52;
    const padY = 24;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;
    const minVal = Math.min(...data.map((d) => d.value)) * 0.92;
    const range = Math.max(maxVal - minVal, 1);

    const points = data.map((d, i) => {
      const x = padX + (i / Math.max(data.length - 1, 1)) * plotW;
      const y = padY + plotH - ((d.value - minVal) / range) * plotH;
      return { x, y, ...d };
    });
    const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

    return (
      <div className="rounded-xl border border-[#E1EAF5] bg-[#F2F6FB] p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-[#5A78A6]">
          <span className="font-semibold text-[#0A205C]">{yLabel} Trend</span>
          <span>
            {data[0]?.label} — {data[data.length - 1]?.label}
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
          {[0, 0.5, 1].map((t) => {
            const y = padY + plotH * (1 - t);
            const val = minVal + range * t;
            return (
              <g key={t}>
                <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#D8E5F4" strokeDasharray="3 3" />
                <text x={padX - 8} y={y + 4} textAnchor="end" className="fill-[#5A78A6] text-[10px]">
                  {formatAxisValue(val)}
                </text>
              </g>
            );
          })}
          <polyline fill="none" stroke="#2072E5" strokeWidth="2.5" points={polyline} />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="3.5" className="fill-[#001A63] stroke-white" strokeWidth="1.5">
                <title>{`${p.label}: ${p.value.toLocaleString()}`}</title>
              </circle>
              {i % Math.ceil(points.length / 5) === 0 || i === points.length - 1 ? (
                <text x={p.x} y={height - 4} textAnchor="middle" className="fill-[#5A78A6] text-[10px]">
                  {p.label}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E1EAF5] bg-[#F2F6FB] p-4">
      <div className="mb-3 flex items-center justify-between text-xs text-[#5A78A6]">
        <span className="font-semibold text-[#0A205C]">{yLabel} Comparison</span>
        <div className="flex items-center gap-2">
          <span>Top {data.length}</span>
          {canShowDonut && (
            <div className="inline-flex rounded-md border border-[#E1EAF5] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMode("primary")}
                className="rounded bg-[#DCE8FF] px-2 py-0.5 font-semibold text-[#001A63]"
              >
                Bar
              </button>
              <button
                type="button"
                onClick={() => setMode("donut")}
                className="rounded px-2 py-0.5 text-[#5A78A6] hover:text-[#0A205C]"
              >
                Donut
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="space-y-2.5">
        {data.map((d, idx) => {
          const pct = Math.max(4, Math.round((Math.max(0, d.value) / maxVal) * 100));
          return (
            <div key={idx} className="grid grid-cols-[minmax(88px,150px)_minmax(0,1fr)_64px] items-center gap-3 text-xs">
              <span className="truncate font-semibold text-[#0A205C]" title={d.label}>
                {d.label}
              </span>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#DCE8FF]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#001A63] via-[#2667D8] to-[#2072E5] transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-right font-mono font-medium text-[#0A205C]">
                {yLabel.includes("%") ? `${d.value}%` : formatAxisValue(d.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
