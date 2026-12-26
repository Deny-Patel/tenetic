import type { GenieResponse } from "../types";

export function exportRowsToCsv(resp: GenieResponse): void {
  if (!resp.rows.length || !resp.columns.length) return;
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = resp.columns.map(escape).join(",");
  const body = resp.rows
    .map((r) => resp.columns.map((c) => escape(r[c])).join(","))
    .join("\n");
  const blob = new Blob([`${header}\n${body}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tenetic_${resp.supervisor?.domain || "genie"}_${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function downloadExecutiveReportHtml(resp: GenieResponse): void {
  const generatedAt = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const tableRows = resp.rows
    .map(
      (r) =>
        `<tr>${resp.columns
          .map((c) => `<td>${escapeHtml(r[c] === null || r[c] === undefined ? "—" : String(r[c]))}</td>`)
          .join("")}</tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Tenetic Executive Brief — ${escapeHtml(resp.supervisor?.specialistName || "Genie")}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 36px; background: #f8fafc; }
  .sheet { max-width: 840px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 32px; }
  .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 20px; }
  .brand { font-size: 20px; font-weight: 800; color: #0f172a; }
  .badge { display: inline-block; background: #0284c7; color: #fff; font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px; margin-left: 8px; }
  .meta { text-align: right; font-size: 12px; color: #64748b; font-family: monospace; }
  .qbox { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; padding: 14px 18px; margin-bottom: 20px; }
  .lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.6px; font-weight: 700; color: #0284c7; margin-bottom: 4px; }
  .ans { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; line-height: 1.6; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
  th { background: #0f172a; color: #fff; text-align: left; padding: 8px 10px; }
  td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; }
  .sql { background: #0f172a; color: #bae6fd; padding: 14px; border-radius: 10px; font-family: monospace; font-size: 11px; white-space: pre-wrap; }
  .ftr { margin-top: 20px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <div>
        <span class="brand">TENETIC</span>
        <span class="badge">${escapeHtml(resp.supervisor?.shortLabel || "GENIE SUPERVISOR")}</span>
        <div style="font-size:12px;color:#64748b;margin-top:4px;">Comscore Intelligence Lakehouse • Executive Analytics Brief</div>
      </div>
      <div class="meta">
        <div>Generated: ${escapeHtml(generatedAt)}</div>
        <div>Mode: ${escapeHtml(resp.mode)} (${escapeHtml(resp.supervisor?.transport || "rest")})</div>
      </div>
    </div>
    <div class="qbox">
      <div class="lbl">Executive Question</div>
      <div style="font-size:15px;font-weight:600;">${escapeHtml(resp.question)}</div>
    </div>
    <div class="ans">
      <div class="lbl">Business Answer (${escapeHtml(resp.supervisor?.specialistName || "Databricks Genie")})</div>
      <div>${escapeHtml(resp.answer).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")}</div>
    </div>
    ${
      resp.rows.length
        ? `<div class="lbl">Analytical Results (${resp.rows.length} rows)</div>
           <table><thead><tr>${resp.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr></thead><tbody>${tableRows}</tbody></table>`
        : ""
    }
    <div class="lbl">Audit & Lineage • ${escapeHtml(resp.metricViewUsed)}</div>
    <div class="sql">${escapeHtml(resp.sql)}</div>
    <div class="ftr">
      <span>Space ID: ${escapeHtml(resp.supervisor?.spaceId || "—")} • Tier: ${escapeHtml(resp.supervisor?.routingTier || "—")}</span>
      <span>Latency: ${resp.executionMs} ms</span>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tenetic_executive_brief_${Date.now()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCombinedExecutiveDeckHtml(items: GenieResponse[]): void {
  if (!items.length) return;
  const generatedAt = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const sections = items
    .map(
      (resp, idx) => `
      <div style="margin-bottom:28px;padding:20px;border:1px solid #e7e5e4;border-radius:12px;background:#ffffff;">
        <div style="font-size:11px;font-weight:700;color:#0f4c5c;text-transform:uppercase;margin-bottom:6px;">
          Insight #${idx + 1} • ${escapeHtml(resp.supervisor?.specialistName || "Genie")} • ${escapeHtml(resp.metricViewUsed)}
        </div>
        <h3 style="margin:0 0 8px 0;font-size:16px;color:#1c1917;">${escapeHtml(resp.question)}</h3>
        <p style="margin:0 0 12px 0;font-size:13px;line-height:1.6;color:#44403c;">${escapeHtml(resp.answer).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")}</p>
        ${
          resp.rows.length
            ? `<table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;">
                <thead><tr>${resp.columns.map((c) => `<th style="background:#0f4c5c;color:#fff;text-align:left;padding:6px 8px;">${escapeHtml(c)}</th>`).join("")}</tr></thead>
                <tbody>${resp.rows
                  .slice(0, 10)
                  .map(
                    (r) =>
                      `<tr>${resp.columns.map((c) => `<td style="border-bottom:1px solid #e7e5e4;padding:6px 8px;">${escapeHtml(String(r[c] ?? "—"))}</td>`).join("")}</tr>`
                  )
                  .join("")}</tbody>
              </table>`
            : ""
        }
        <pre style="background:#1c1917;color:#a5f3fc;padding:10px;border-radius:8px;font-size:10px;overflow-x:auto;">${escapeHtml(resp.sql)}</pre>
      </div>`
    )
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>Tenetic Executive Deck (${items.length} Insights)</title></head>
  <body style="font-family:system-ui,-apple-system,sans-serif;background:#faf9f5;color:#1c1917;padding:36px;">
    <div style="max-width:860px;margin:0 auto;">
      <div style="border-bottom:2px solid #0f4c5c;padding-bottom:12px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:flex-end;">
        <div>
          <div style="font-size:22px;font-weight:800;color:#0f4c5c;">TENETIC • Pinned Executive Deck</div>
          <div style="font-size:12px;color:#57534e;">Comscore Intelligence Multi-Agent Genie Supervisor</div>
        </div>
        <div style="font-size:11px;color:#57534e;font-family:monospace;">${escapeHtml(generatedAt)} • ${items.length} Insights</div>
      </div>
      ${sections}
    </div>
  </body></html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tenetic_executive_deck_${items.length}_insights.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
