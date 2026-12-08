import { triage, spots, summaryEmail, alertEmail, toCsv, fmtDateTime, oneApDominates, SYMPTOMS, NETWORK_OPTIONS, MIN_DEVICES } from "./triage.js";
import { loadReports, replaceReports, clearReports, loadServerReports } from "./store.js";
import { sampleWeek } from "./seed.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const symptomLabel = (v) => (SYMPTOMS.find((s) => s.value === v) || {}).label || v;

$("try-shortcut").href = "index.html?loc=KNE-120&ssid=eduroam&bssid=70:90:41:71:e4:41&rssi=-76&noise=-94&channel=36";

// Dashboard overview covers 7 days; the summary email covers the last 24 hours,
// because UW-IT keeps its logs for only 7 days and needs reports while they still exist.
const DAY = 864e5;
const range = (days) => { const to = new Date(); return { from: new Date(to.getTime() - days * DAY), to }; };
let currentSpots = [];

let serverReports = []; // from web/demo/server.py, when this page is opened on the server computer

async function refreshServer() {
  serverReports = (await loadServerReports()) || [];
  render();
}

// Local reports plus anything the server received from other devices (same id = same report).
function merged() {
  const byId = new Map(loadReports().map((r) => [r.id, r]));
  for (const r of serverReports) byId.set(r.id, { ...byId.get(r.id), ...r });
  return [...byId.values()];
}

function render() {
  const all = triage(merged()).sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  const week = all.filter((r) => Date.parse(r.time) >= range(7).from.getTime());
  const list = spots(week);
  currentSpots = list;
  const excluded = week.filter((r) => r.status === "excluded").length;

  $("metrics").innerHTML = [
    ["Reports this week", week.length],
    ["About UW Wi-Fi", week.length - excluded],
    ["Problem spots", list.length],
    ["Filtered out", excluded],
  ].map(([k, v]) => `<div class="metric"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");

  $("spots").innerHTML = list.length ? list.map((s) => `
    <div class="spot">
      <div class="t">${esc(s.place)}</div>
      <div class="s">${fmtDateTime(s.start)} · ${s.count} reports from ${s.devices} devices · ${esc(symptomLabel(s.symptoms))}</div>
      ${oneApDominates(s) ? `<div class="s">${s.topBssidCount} of ${s.withAp} on AP …${esc(s.topBssid.slice(-5))}${s.medianRssi != null ? `, median ${s.medianRssi} dBm` : ""}</div>` : ""}
      ${s.medianLatency != null ? `<div class="s">Median response ${Math.round(s.medianLatency)} ms</div>` : ""}
      <button class="btn small copy-alert" type="button" data-i="${list.indexOf(s)}" style="margin-top:8px">Copy same-day alert</button>
    </div>`).join("")
    : `<div class="spot empty">No spot has reports from ${MIN_DEVICES} devices yet. Load the sample week, or send reports from three browsers.</div>`;

  const day = range(1);
  $("email").textContent = summaryEmail(all, day);

  $("rows").innerHTML = all.length ? all.map((r) => `
    <tr>
      <td>${fmtDateTime(new Date(r.time))}</td>
      <td>${esc(r.place)}</td>
      <td>${esc(symptomLabel(r.symptom))}</td>
      <td>${esc(r.ssid || (NETWORK_OPTIONS.find((n) => n.value === r.network) || {}).label || r.network)}</td>
      <td>${r.bssid ? "…" + esc(r.bssid.slice(-5)) : ""}</td>
      <td>${r.rssi != null ? r.rssi + " dBm" : ""}</td>
      <td>${r.test && r.test.medianMs != null ? r.test.medianMs + " ms" : "failed"}</td>
      <td>${esc(r.device ? r.device.platform : "")}</td>
      <td>${esc(r.server ? r.server.client_ip : "")}</td>
      <td>${esc(r.mac || "")}</td>
      <td><span class="badge ${r.status}">${r.status}</span></td>
      <td class="wrap">${esc([...(r.reasons || []), ...(r.flags || []), r.note].filter(Boolean).join(" · "))}</td>
    </tr>`).join("")
    : `<tr><td colspan="12" class="empty">No reports yet. Send one from the report page, or load the sample week.</td></tr>`;

  return all;
}

function toast(msg) {
  $("toast").textContent = msg;
  setTimeout(() => ($("toast").textContent = ""), 2500);
}

$("seed").addEventListener("click", () => {
  const mine = loadReports().filter((r) => !String(r.id).startsWith("seed-"));
  replaceReports([...sampleWeek(), ...mine]);
  render();
  toast("Sample week loaded. It's made-up data.");
});

$("clear").addEventListener("click", () => {
  if (!confirm("Delete all reports saved in this browser?")) return;
  clearReports();
  render();
});

$("csv").addEventListener("click", () => {
  const blob = new Blob([toCsv(triage(merged()))], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "reports.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});

$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("email").textContent);
    toast("Copied");
  } catch {
    toast("Couldn't copy. Select the text instead.");
  }
});

$("spots").addEventListener("click", async (e) => {
  const b = e.target.closest(".copy-alert");
  if (!b) return;
  try {
    await navigator.clipboard.writeText(alertEmail(currentSpots[+b.dataset.i]));
    toast("Alert copied. Send it to UW-IT today.");
  } catch {
    toast("Couldn't copy.");
  }
});

window.addEventListener("storage", render); // refresh when a report is sent from another tab
render();
refreshServer();
setInterval(refreshServer, 10000); // pick up reports from phones
