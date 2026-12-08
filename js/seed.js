// Made-up week of reports so the dashboard has something to show. Not real data.
import { findLocation } from "./locations.js";

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleWeek(now = new Date()) {
  const rand = rng(288);
  const pick = (xs) => xs[Math.floor(rand() * xs.length)];
  const between = (a, b) => Math.round(a + rand() * (b - a));
  const reports = [];
  let n = 0;

  // Local midnight `daysAgo` days back, plus hours and minutes.
  const when = (daysAgo, h, m) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, between(0, 59), 0);
    return d;
  };
  const device = () => (rand() < 0.6
    ? { platform: "iPhone", os: pick(["iOS 26.1", "iOS 26.2", "iOS 27.1"]) }
    : rand() < 0.6 ? { platform: "Android", os: pick(["Android 15", "Android 16"]) } : { platform: "Mac", os: "macOS" });

  function add(locId, time, o = {}) {
    const loc = findLocation(locId);
    const withShortcut = o.bssid !== undefined ? !!o.bssid : rand() < 0.4;
    const network = o.network || pick(["eduroam", "eduroam", "University of Washington", "Husky Guest", "unsure"]);
    const r = {
      id: `seed-${++n}`,
      deviceId: o.deviceId || `seed-dev-${n}`,
      time: time.toISOString(),
      locId, building: loc.building, place: loc.label,
      symptom: o.symptom || pick(["slow", "slow", "drops", "no-connect", "site"]),
      network,
      test: o.test || { medianMs: between(30, 160), failPct: pick([0, 0, 0, 17]), samples: 6 },
      device: device(),
      note: o.note || "",
      source: withShortcut ? "shortcut" : "qr",
    };
    if (withShortcut && network !== "cellular") {
      Object.assign(r, {
        ssid: network === "unsure" ? "eduroam" : network === "other" ? "Starbucks WiFi" : network,
        bssid: o.bssid || `70:90:41:${between(16, 99)}:${pick(["a1", "b2", "c3", "d4"])}:${between(10, 99)}`,
        rssi: o.rssi ?? between(-78, -55),
        noise: between(-96, -90),
        channel: o.channel ?? (network === "University of Washington" ? pick([1, 6, 11, 36, 149]) : pick([36, 44, 149, 157, 5, 37])),
      });
      if (r.network === "unsure") r.network = r.ssid;
    }
    reports.push(r);
  }

  // Event 1: a lecture in Kane 120, devices stuck on one access point.
  const kaneAp = "70:90:41:71:e4:41";
  for (let i = 0; i < 14; i++) {
    const hasAp = i < 13;
    add("KNE-120", new Date(now.getTime() - 3 * 3600e3 + i * 50e3), { // a few hours ago, so it shows in the daily email
      symptom: pick(["slow", "slow", "drops"]),
      network: pick(["eduroam", "eduroam", "University of Washington"]),
      bssid: hasAp ? (i < 11 ? kaneAp : "70:90:41:71:e4:61") : null,
      rssi: i < 11 ? between(-78, -71) : between(-62, -55),
      test: { medianMs: between(220, 640), failPct: pick([0, 17, 33]), samples: 6 },
      note: i === 0 ? "Poll Everywhere wouldn't load" : "",
    });
  }
  // Event 2: Odegaard 2nd floor, afternoon.
  for (let i = 0; i < 9; i++) {
    add("OUGL-2", when(4, 14, 2 + i), { symptom: pick(["slow", "no-connect"]), test: { medianMs: between(140, 420), failPct: pick([0, 17]), samples: 6 } });
  }
  // Event 3: Red Square at lunch.
  for (let i = 0; i < 6; i++) {
    add("RSQ", when(3, 12, 18 + i * 2), { symptom: pick(["drops", "no-connect"]), rssi: between(-82, -74) });
  }
  // Single reports spread over the week.
  const singles = ["KNE-110", "KNE-130", "KNE-210", "OUGL-1", "OUGL-3", "SUZ-RR", "ALB-1", "PCAR-1", "RSQ"];
  for (let i = 0; i < 24; i++) {
    add(singles[i % singles.length], when(i % 7, 8 + ((i * 5) % 12), (i * 13) % 60));
  }
  // Reports that the filter should drop.
  for (let i = 0; i < 6; i++) add(pick(singles), when(i, 9 + i, 5), { network: "cellular", bssid: null });
  for (let i = 0; i < 2; i++) add(pick(singles), when(i + 1, 16, 40), { network: "other", bssid: "aa:bb:cc:00:11:22" });

  return reports.filter((r) => Date.parse(r.time) <= now.getTime());
}
