// Filtering and grouping rules. No DOM here, so the same file runs in the browser and in `node --test`.
//
// A report looks like:
// { id, deviceId, time (ISO string), locId, building, place, symptom, network,
//   ssid?, bssid?, rssi?, noise?, channel?,            <- only when sent from the iPhone Shortcut
//   test: { medianMs, failPct, samples }, device: { platform, os }, note }

export const UW_NETWORKS = ["eduroam", "Husky Guest", "University of Washington", "UW MPSK"];

export const NETWORK_OPTIONS = [
  ...UW_NETWORKS.map((n) => ({ value: n, label: n })),
  { value: "unsure", label: "Not sure" },
  { value: "cellular", label: "On cellular data" },
  { value: "other", label: "Other Wi-Fi" },
];

export const SYMPTOMS = [
  { value: "no-connect", label: "Can't connect", icon: "wifi-off" },
  { value: "slow", label: "Very slow", icon: "slow" },
  { value: "drops", label: "Keeps dropping", icon: "drop" },
  { value: "site", label: "One site or app won't load", icon: "site" },
];

export const WINDOW_MIN = 15; // reports this close together, in the same building, count as one event
export const MIN_DEVICES = 3; // distinct devices needed to call it confirmed
const WINDOW_MS = WINDOW_MIN * 60 * 1000;

const symptomLabel = (v) => (SYMPTOMS.find((s) => s.value === v) || {}).label || v;
const ms = (r) => new Date(r.time).getTime();

// Decide whether one report says anything about UW Wi-Fi, and attach hints for UW-IT.
export function screen(r) {
  const reasons = [];
  const flags = [];
  // A phone that can't join or keeps losing Wi-Fi falls back to cellular, so those reports still count.
  const wifiFailed = r.symptom === "no-connect" || r.symptom === "drops";
  if (r.ssid && !UW_NETWORKS.includes(r.ssid)) reasons.push(`Connected to "${r.ssid}", not a UW network`);
  else if (r.network === "cellular" && !wifiFailed) reasons.push("Sent over cellular data, so it isn't about UW Wi-Fi");
  else if (r.network === "other") reasons.push("Not on a UW network");

  if (r.network === "cellular" && wifiFailed) flags.push("Sent over cellular after Wi-Fi failed");
  if (r.symptom === "site") flags.push("Possibly one site or app, not Wi-Fi");
  if (r.network === "University of Washington") flags.push("Legacy network (being retired)");
  if (r.channel != null && r.channel >= 1 && r.channel <= 14) flags.push("2.4 GHz band");
  if (r.rssi != null && r.rssi < -75) flags.push("Weak signal");
  return { excluded: reasons.length > 0, reasons, flags };
}

// Label every report: "excluded", "confirmed" (part of a multi-device event) or "single".
export function triage(reports) {
  const screened = reports.map((r) => ({ ...r, ...screen(r) }));
  const kept = screened.filter((r) => !r.excluded);
  for (const r of screened) {
    if (r.excluded) { r.status = "excluded"; continue; }
    const t = ms(r);
    const devices = new Set(
      kept.filter((o) => o.building === r.building && Math.abs(ms(o) - t) <= WINDOW_MS).map((o) => o.deviceId),
    );
    r.status = devices.size >= MIN_DEVICES ? "confirmed" : "single";
  }
  return screened;
}

export function median(xs) {
  const v = xs.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function mostCommon(xs) {
  const counts = new Map();
  for (const x of xs) if (x != null) counts.set(x, (counts.get(x) || 0) + 1);
  let best = null, n = 0;
  for (const [k, c] of counts) if (c > n) { best = k; n = c; }
  return { value: best, count: n };
}

// Group confirmed reports into problem spots: same building, no gap longer than the window.
export function spots(triaged) {
  const confirmed = triaged.filter((r) => r.status === "confirmed").sort((a, b) => ms(a) - ms(b));
  const groups = [];
  for (const r of confirmed) {
    const g = groups.find((x) => x.building === r.building && ms(r) - x.end <= WINDOW_MS);
    if (g) { g.reports.push(r); g.end = ms(r); } else groups.push({ building: r.building, start: ms(r), end: ms(r), reports: [r] });
  }
  return groups.map((g) => {
    const withAp = g.reports.filter((r) => r.bssid);
    const top = mostCommon(withAp.map((r) => r.bssid));
    const networks = {};
    for (const r of g.reports) networks[r.network] = (networks[r.network] || 0) + 1;
    return {
      building: g.building,
      place: mostCommon(g.reports.map((r) => r.place)).value,
      start: new Date(g.start),
      end: new Date(g.end),
      count: g.reports.length,
      devices: new Set(g.reports.map((r) => r.deviceId)).size,
      networks,
      symptoms: mostCommon(g.reports.map((r) => r.symptom)).value,
      withAp: withAp.length,
      topBssid: top.value,
      topBssidCount: top.count,
      medianRssi: median(withAp.map((r) => r.rssi)),
      medianLatency: median(g.reports.map((r) => r.test && r.test.medianMs)),
    };
  }).sort((a, b) => b.count - a.count);
}

// Worth pointing out to UW-IT only when most reports sit on one AP (devices not roaming).
export const oneApDominates = (s) => s.topBssidCount >= 2 && s.topBssidCount / s.withAp >= 0.5;

const TZ = "America/Los_Angeles";
const fmtDay = (d) => d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
const fmtTime = (d) => d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
export const fmtDateTime = (d) => `${fmtDay(d)}, ${fmtTime(d)}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// Lines describing one problem spot, shared by the daily summary and the same-day alert.
function spotLines(s, prefix = "") {
  const nets = Object.entries(s.networks).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ");
  const rssi = s.medianRssi != null ? ` (median ${s.medianRssi} dBm)` : "";
  const out = [
    `${prefix}${s.place}, ${fmtDay(s.start)} ${fmtTime(s.start)}–${fmtTime(s.end)}: ${plural(s.count, "report")} from ${plural(s.devices, "device")}`,
    `   Most common problem: ${symptomLabel(s.symptoms)}. Networks: ${nets}.`,
  ];
  if (oneApDominates(s)) out.push(`   ${s.topBssidCount} of ${s.withAp} reports with access point data were on BSSID ${s.topBssid}${rssi}.`);
  else if (s.withAp) out.push(`   ${plural(s.withAp, "report")} had access point data, spread across different access points${rssi}.`);
  if (s.medianLatency != null) out.push(`   Median response time: ${Math.round(s.medianLatency)} ms.`);
  return out;
}

// Short same-day alert for one confirmed spot, so UW-IT can check its logs while they still exist (kept 7 days).
export function alertEmail(s, { sender = "[Your name]" } = {}) {
  return [
    `Subject: Wi-Fi problem confirmed: ${s.place}, ${fmtDay(s.start)} ${fmtTime(s.start)}`,
    "",
    "Hi [Name],",
    "",
    `${plural(s.devices, "device")} reported Wi-Fi problems in the same building within ${WINDOW_MIN} minutes:`,
    "",
    ...spotLines(s),
    "",
    "Full details will be in tomorrow's summary.",
    "",
    "Best,",
    sender,
  ].join("\n");
}

// Plain-text daily summary to UW-IT. The person running the pilot reads it before sending.
export function summaryEmail(triaged, { from, to, sender = "[Your name]" }) {
  const inRange = triaged.filter((r) => ms(r) >= from.getTime() && ms(r) <= to.getTime());
  const excluded = inRange.filter((r) => r.status === "excluded");
  const singles = inRange.filter((r) => r.status === "single");
  const list = spots(inRange);
  const cellular = excluded.filter((r) => r.network === "cellular").length;
  const lines = [
    `Subject: Student Wi-Fi reports, ${fmtDay(from)} to ${fmtDay(to)}`,
    "",
    "Hi [Name],",
    "",
    "Here is the latest summary from the student Wi-Fi report pilot.",
    `${plural(inRange.length, "report")} came in. ${inRange.length - excluded.length} are about UW Wi-Fi, and ${plural(list.length, "problem spot")} had reports from ${MIN_DEVICES} or more devices within ${WINDOW_MIN} minutes.`,
    "",
  ];
  if (list.length) {
    lines.push("Problem spots, largest first:");
    list.forEach((s, i) => lines.push(...spotLines(s, `${i + 1}. `)));
    lines.push("");
  }
  lines.push(`Single reports not yet confirmed: ${singles.length} (in the attached CSV).`);
  lines.push(`Filtered out: ${excluded.length} (${cellular} sent over cellular data, ${excluded.length - cellular} on other networks).`);
  lines.push("", "Attached: reports.csv", "", "Best,", sender);
  return lines.join("\n");
}

const CSV_COLUMNS = ["time", "place", "building", "symptom", "network", "ssid", "bssid", "rssi", "noise", "channel",
  "latency_ms", "fail_pct", "platform", "os", "status", "flags", "note", "device_id", "id"];

export function toCsv(triaged) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = triaged.map((r) => [r.time, r.place, r.building, r.symptom, r.network, r.ssid, r.bssid, r.rssi, r.noise,
    r.channel, r.test && r.test.medianMs, r.test && r.test.failPct, r.device && r.device.platform, r.device && r.device.os,
    r.status, (r.flags || []).concat(r.reasons || []).join("; "), r.note, r.deviceId, r.id].map(esc).join(","));
  return [CSV_COLUMNS.join(","), ...rows].join("\n");
}
