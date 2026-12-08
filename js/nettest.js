// Quick response-time test that a web page is allowed to run.
// Each request is timed from send to response; a timeout or network error counts as a failure.
import { median } from "./triage.js";

export const TARGETS = [
  "https://www.google.com/generate_204",
  "https://www.washington.edu/favicon.ico",
];

async function timeOne(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    await fetch(`${url}?t=${Date.now()}`, { mode: "no-cors", cache: "no-store", signal: ctrl.signal });
    return performance.now() - t0;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function runLatencyTest({ rounds = 3, timeoutMs = 2000, onProgress } = {}) {
  const results = [];
  const total = rounds * TARGETS.length;
  for (let i = 0; i < rounds; i++) {
    for (const url of TARGETS) {
      results.push(await timeOne(url, timeoutMs));
      if (onProgress) onProgress(results.length / total);
    }
  }
  const ok = results.filter((x) => x != null);
  return {
    medianMs: ok.length ? Math.round(median(ok)) : null,
    failPct: Math.round((100 * (results.length - ok.length)) / results.length),
    samples: results.length,
  };
}

// Device type from the browser. The exact model is not available to web pages.
export function describeDevice() {
  const ua = navigator.userAgent;
  let platform = "Other", os = "";
  let m;
  // Safari 26+ freezes the OS number in the user agent (e.g. "iPhone OS 18_7"); its own
  // "Version/27.2.1" then matches the real iOS version, so prefer that when it's newer.
  const safari = ua.match(/Version\/(\d+)\.(\d+)/);
  const apple = (name, m) => (safari && +safari[1] >= 26 && +safari[1] > +m[1] ? `${name} ${safari[1]}.${safari[2]}` : `${name} ${m[1]}.${m[2]}`);
  if ((m = ua.match(/iPhone OS (\d+)[._](\d+)/))) { platform = "iPhone"; os = apple("iOS", m); }
  else if ((m = ua.match(/iPad.*OS (\d+)[._](\d+)/))) { platform = "iPad"; os = apple("iPadOS", m); }
  else if ((m = ua.match(/Android (\d+(\.\d+)?)/))) { platform = "Android"; os = `Android ${m[1]}`; }
  else if (/Macintosh/.test(ua)) { platform = navigator.maxTouchPoints > 1 ? "iPad" : "Mac"; os = "macOS"; }
  else if (/Windows/.test(ua)) { platform = "Windows"; os = "Windows"; }
  return { platform, os };
}
