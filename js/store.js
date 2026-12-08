// Demo storage: reports stay in this browser (localStorage).
// In the real pilot, saveReport() would POST to the server and keep a local queue while offline.
const KEY = "uwwifi.demo.reports";
const DEVICE_KEY = "uwwifi.demo.device";
let memory = []; // fallback when storage is blocked (private mode, etc.)

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

export function getDeviceId() {
  let id = read(DEVICE_KEY);
  if (!id) {
    id = "dev-" + Math.random().toString(36).slice(2, 10);
    write(DEVICE_KEY, id);
  }
  return id;
}

export function loadReports() {
  const raw = read(KEY);
  if (raw == null) return memory.slice();
  try { return JSON.parse(raw); } catch { return []; }
}

export function replaceReports(list) {
  memory = list.slice();
  write(KEY, JSON.stringify(list));
}

export function saveReport(report) {
  replaceReports([...loadReports(), report]);
}

export function clearReports() {
  replaceReports([]);
}

// Send to the demo server (web/demo/server.py) if it's running. Returns what the server saw, or null.
export async function sendToServer(report) {
  try {
    const res = await fetch("api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

// Reports the server stored (only answers on the server computer itself).
export async function loadServerReports() {
  try {
    const res = await fetch("api/reports", { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

// The last place this browser reported from, so the Shortcut (which doesn't know the place) can preselect it.
const PLACE_KEY = "uwwifi.lastPlace";
export const getLastPlace = () => read(PLACE_KEY);
export const setLastPlace = (locId) => write(PLACE_KEY, locId);

export const newId = () => "r-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
