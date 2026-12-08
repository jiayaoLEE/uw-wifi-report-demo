import { LOCATIONS, findLocation } from "./locations.js";
import { NETWORK_OPTIONS, SYMPTOMS, UW_NETWORKS, screen, fmtDateTime } from "./triage.js";
import { runLatencyTest, describeDevice } from "./nettest.js";
import { getDeviceId, loadReports, saveReport, sendToServer, newId, getLastPlace, setLastPlace } from "./store.js";
import { ICONS, fillIcons } from "./icons.js";
import { SHORTCUT_URL } from "./config.js";

const $ = (id) => document.getElementById(id);
// The QR code puts the place in the query (?loc=KNE-120). The Shortcut puts Wi-Fi details after "#",
// which the browser never sends to the server, so they only leave the phone if the student taps Send.
const params = new URLSearchParams(location.search);
new URLSearchParams(location.hash.slice(1)).forEach((v, k) => params.set(k, v));
const num = (k) => (params.has(k) && params.get(k) !== "" && !Number.isNaN(+params.get(k)) ? +params.get(k) : null);

// Location comes from the QR code (?loc=KNE-120). Without it, the student picks one.
const qrLocation = findLocation(params.get("loc"));

// Values the iPhone Shortcut adds to the link. A web page can't read these on its own.
const shortcut = params.get("ssid")
  ? { ssid: params.get("ssid"), bssid: params.get("bssid") || null, rssi: num("rssi"), noise: num("noise"), channel: num("channel"),
      mac: params.get("mac") || null }
  : null;

const state = { symptom: null, network: null };

// ---------- render the form ----------
function renderPlace() {
  if (qrLocation) {
    $("place-line").innerHTML = `${ICONS.pin(18)}<span>${qrLocation.label}</span>`;
  } else {
    $("place-line").hidden = true;
    $("where-block").hidden = false;
    $("where").innerHTML = `<option value="">Choose a place</option>` +
      LOCATIONS.map((l) => `<option value="${l.id}">${l.label}</option>`).join("");
    // No QR code (for example opened by the Shortcut): start from the last place this phone reported from.
    const last = findLocation(getLastPlace());
    if (last) {
      $("where").value = last.id;
      $("where-hint").hidden = false;
    }
    $("where").addEventListener("change", () => {
      $("where-error").hidden = true;
      $("where-hint").hidden = true;
    });
  }
}

function radioGroup(container, items, className, key, render) {
  container.innerHTML = items.map((it) =>
    `<button type="button" role="radio" aria-checked="false" aria-label="${it.label.replace(/"/g, "&quot;")}" class="${className}" data-value="${it.value}">${render(it)}</button>`).join("");
  const buttons = [...container.querySelectorAll("button")];
  const select = (value) => {
    state[key] = value;
    buttons.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === value)));
    $(`${key}-error`).hidden = true;
  };
  buttons.forEach((b) => b.addEventListener("click", () => select(b.dataset.value)));
  return select;
}

renderPlace();
radioGroup($("symptoms"), SYMPTOMS, "option", "symptom", (s) => `${ICONS[s.icon](22)}<span>${s.label}</span>`);
const selectNetwork = radioGroup($("networks"), NETWORK_OPTIONS, "chip", "network", (n) => n.label);

// If the Wi-Fi won't connect, the useful question is which network they tried.
$("symptoms").addEventListener("click", () => {
  $("network-label").textContent = state.symptom === "no-connect"
    ? "Which network were you trying to join?"
    : "Which network are you on?";
});

if (shortcut) {
  selectNetwork(UW_NETWORKS.includes(shortcut.ssid) ? shortcut.ssid : "other");
  const bits = [shortcut.ssid];
  if (shortcut.rssi != null) bits.push(`${shortcut.rssi} dBm`);
  if (shortcut.channel != null) bits.push(`channel ${shortcut.channel}`);
  if (shortcut.bssid) bits.push(`AP …${shortcut.bssid.slice(-5)}`);
  if (shortcut.mac) bits.push(`MAC ${shortcut.mac}`);
  $("detected").innerHTML = `${ICONS.shortcut(18)}<span>Filled in by the Shortcut: ${bits.join(" · ")}</span>`;
  $("detected").hidden = false;
}

// ---------- connection test starts right away ----------
const testPromise = runLatencyTest({ onProgress: (p) => ($("test-bar").style.width = `${Math.round(p * 100)}%`) })
  .then((t) => {
    $("test-text").textContent = t.medianMs == null
      ? "Couldn't reach the internet. You can still send this report."
      : `Response time ${t.medianMs} ms · ${t.failPct}% of requests failed`;
    return t;
  })
  .catch(() => ({ medianMs: null, failPct: 100, samples: 0 }));

// ---------- submit ----------
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const loc = qrLocation || findLocation($("where").value);
  let ok = true;
  if (!loc) { $("where-error").hidden = false; ok = false; }
  if (!state.symptom) { $("symptom-error").hidden = false; ok = false; }
  if (!state.network) { $("network-error").hidden = false; ok = false; }
  if (!ok) {
    const firstError = document.querySelector(".error:not([hidden])");
    if (firstError) firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const btn = $("submit");
  btn.disabled = true;
  btn.textContent = "Finishing the connection test…";
  const test = await testPromise;

  const report = {
    id: newId(),
    deviceId: getDeviceId(),
    time: new Date().toISOString(),
    locId: loc.id,
    building: loc.building,
    place: loc.label,
    symptom: state.symptom,
    network: state.network,
    ...(shortcut || {}),
    test,
    device: describeDevice(),
    note: $("note").value.trim(),
    source: shortcut ? "shortcut" : qrLocation ? "qr" : "web",
  };
  saveReport(report);
  setLastPlace(loc.id);
  const seen = await sendToServer(report);
  showDone(report, seen);
});

// ---------- after sending ----------
function showDone(r, seen) {
  const check = screen(r);
  const weekAgo = Date.now() - 7 * 864e5;
  const here = loadReports().filter((x) => x.building === r.building && Date.parse(x.time) >= weekAgo && !screen(x).excluded).length;

  $("form").hidden = true;
  $("done").hidden = false;
  $("done-icon").innerHTML = ICONS.check(44);
  window.scrollTo(0, 0);

  let html = "";
  if (check.excluded) {
    $("done-title").textContent = "Thanks, but this one won't be counted";
    html += `<div class="tip warn">${check.reasons[0]}. If the UW Wi-Fi failed and your phone switched to cellular, report again and choose "Can't connect" or "Keeps dropping".</div>`;
  } else {
    html += `<div class="stat"><div class="k">Reports from ${r.building} this week</div><div class="v">${here}</div>` +
      `<div class="k">UW-IT gets them within a day.</div></div>`;
  }
  if (r.network === "University of Washington") {
    html += `<div class="tip info">Tip: the "University of Washington" network is unencrypted and being retired. eduroam is faster and secure. Connect to Husky Guest to set it up.</div>`;
  }
  if (r.channel != null && r.channel <= 14 && r.network !== "eduroam") {
    html += `<div class="tip info">Your device is on the slower 2.4 GHz band. eduroam uses only the faster 5 and 6 GHz bands.</div>`;
  }
  if (r.symptom === "site") {
    html += `<div class="tip info">If other sites load fine, the problem may be that one site or app rather than the Wi-Fi. Your report still helps UW-IT check.</div>`;
  }
  if (seen && seen.client_ip) {
    html += `<div class="tip warn">Demo test: the server saw this device at <b>${seen.client_ip}</b>. ` +
      `Compare it with Settings › Wi-Fi › (i) › IP Address. If they match, UW-IT could look up the device from the address and time.</div>`;
  }
  $("done-body").innerHTML = html;

  const email = $("email-btn");
  email.innerHTML = `${ICONS.mail(20)}<span>Email details to UW-IT</span>`;
  email.href = mailtoFor(r);
  email.hidden = check.excluded;
  email.nextElementSibling.hidden = check.excluded;
  showInvite(r);
  if (r.mac) email.nextElementSibling.textContent =
    "Optional. Opens an email to help@uw.edu with your report filled in, including the Wi-Fi address (MAC) the Shortcut read.";
}

// After the first report, invite Apple users (who have the Shortcuts app) to add the Shortcut.
function showInvite(r) {
  const apple = ["iPhone", "iPad", "Mac"].includes(r.device.platform);
  if (!apple || r.source === "shortcut") return;
  if (!SHORTCUT_URL) return; // nothing to offer yet
  const title = $("invite").querySelector(".invite-title");
  title.innerHTML = `${ICONS.shortcut(20)}<span>${title.textContent}</span>`;
  fillIcons($("invite"));
  $("invite").hidden = false;
}

function mailtoFor(r) {
  const symptom = SYMPTOMS.find((s) => s.value === r.symptom).label;
  const network = r.ssid || (r.network === "cellular"
    ? "Couldn't stay on UW Wi-Fi; phone switched to cellular"
    : (NETWORK_OPTIONS.find((n) => n.value === r.network) || {}).label);
  const lines = [
    "Hi UW-IT,",
    "",
    "I had a Wi-Fi problem on campus:",
    "",
    `Location: ${r.place}`,
    `Date and time: ${fmtDateTime(new Date(r.time))} (Pacific)`,
    `Network (SSID): ${network}`,
    `Problem: ${symptom}`,
  ];
  if (r.bssid) lines.push(`Access point (BSSID): ${r.bssid}`);
  if (r.rssi != null) lines.push(`Signal: ${r.rssi} dBm${r.channel != null ? `, channel ${r.channel}` : ""}`);
  if (r.test && r.test.medianMs != null) lines.push(`Response time: ${r.test.medianMs} ms, ${r.test.failPct}% of requests failed`);
  const { platform, os } = r.device;
  lines.push(`Device: ${!os ? platform : os.startsWith(platform) ? os : `${platform}, ${os}`}`);
  lines.push(r.mac
    ? `Wi-Fi MAC address: ${r.mac} (read by Shortcut)`
    : "Wi-Fi MAC address: [Settings > Wi-Fi > tap (i) next to the network > Wi-Fi Address]");
  if (r.note) lines.push(`Notes: ${r.note}`);
  lines.push("", `Report ID: ${r.id}`, "", "Thank you");
  const subject = `Wi-Fi problem: ${r.place}, ${fmtDateTime(new Date(r.time))}`;
  return `mailto:help@uw.edu?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

$("again").addEventListener("click", () => location.reload());
