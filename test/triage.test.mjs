// Run: node --test web/demo/test/triage.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { screen, triage, spots, toCsv, summaryEmail, alertEmail } from "../js/triage.js";

const base = Date.parse("2026-12-01T18:30:00Z");
const at = (min) => new Date(base + min * 60000).toISOString();
const rep = (o) => ({ id: Math.random().toString(36).slice(2), building: "Kane Hall", place: "Kane Hall 120",
  symptom: "slow", network: "eduroam", time: at(0), deviceId: "d1", test: { medianMs: 300, failPct: 0 }, ...o });

test("cellular, other Wi-Fi and a non-UW SSID are excluded", () => {
  assert.equal(screen(rep({ network: "cellular" })).excluded, true);
  assert.equal(screen(rep({ network: "cellular", symptom: "site" })).excluded, true);
  assert.equal(screen(rep({ network: "other" })).excluded, true);
  assert.equal(screen(rep({ ssid: "Starbucks WiFi" })).excluded, true);
  assert.equal(screen(rep({ ssid: "Husky Guest", network: "Husky Guest" })).excluded, false);
  assert.equal(screen(rep({ network: "unsure" })).excluded, false);
});

test("can't connect or dropping over cellular still counts, with a flag", () => {
  for (const symptom of ["no-connect", "drops"]) {
    const s = screen(rep({ network: "cellular", symptom }));
    assert.equal(s.excluded, false);
    assert.deepEqual(s.flags, ["Sent over cellular after Wi-Fi failed"]);
  }
});

test("hints for UW-IT", () => {
  const f = screen(rep({ network: "University of Washington", channel: 6, rssi: -80, symptom: "site" })).flags;
  assert.deepEqual(f, ["Possibly one site or app, not Wi-Fi", "Legacy network (being retired)", "2.4 GHz band", "Weak signal"]);
  assert.deepEqual(screen(rep({ channel: 36, rssi: -60 })).flags, []);
});

test("3 devices in one building within 15 minutes are confirmed", () => {
  const t = triage([rep({ deviceId: "a" }), rep({ deviceId: "b", time: at(7) }), rep({ deviceId: "c", time: at(14) })]);
  assert.deepEqual(t.map((r) => r.status), ["confirmed", "confirmed", "confirmed"]);
});

test("one device reporting 3 times is not confirmed", () => {
  const t = triage([rep({ deviceId: "a" }), rep({ deviceId: "a", time: at(2) }), rep({ deviceId: "a", time: at(4) })]);
  assert.ok(t.every((r) => r.status === "single"));
});

test("reports far apart in time or in other buildings are not confirmed", () => {
  const t = triage([rep({ deviceId: "a" }), rep({ deviceId: "b", time: at(40) }), rep({ deviceId: "c", time: at(80) }),
    rep({ deviceId: "d", building: "Red Square", time: at(1) })]);
  assert.ok(t.every((r) => r.status === "single"));
});

test("excluded reports do not count toward a cluster", () => {
  const t = triage([rep({ deviceId: "a" }), rep({ deviceId: "b" }), rep({ deviceId: "c", network: "cellular" })]);
  assert.deepEqual(t.map((r) => r.status), ["single", "single", "excluded"]);
});

test("spots summarize the access point most reports were on", () => {
  const ap = "70:90:41:71:e4:41";
  const t = triage([rep({ deviceId: "a", bssid: ap, rssi: -74 }), rep({ deviceId: "b", bssid: ap, rssi: -76, time: at(3) }),
    rep({ deviceId: "c", bssid: "70:90:41:71:e4:61", rssi: -60, time: at(5) }), rep({ deviceId: "d", time: at(6) })]);
  const [s] = spots(t);
  assert.equal(s.count, 4);
  assert.equal(s.devices, 4);
  assert.equal(s.withAp, 3);
  assert.equal(s.topBssid, ap);
  assert.equal(s.topBssidCount, 2);
  assert.equal(s.medianRssi, -74);
});

test("CSV escapes commas and quotes", () => {
  const csv = toCsv(triage([rep({ note: 'says "slow", again' })]));
  assert.match(csv.split("\n")[1], /"says ""slow"", again"/);
});

test("daily summary lists the spot and the filtered count", () => {
  const t = triage([rep({ deviceId: "a" }), rep({ deviceId: "b", time: at(2) }), rep({ deviceId: "c", time: at(4) }),
    rep({ deviceId: "z", network: "cellular" })]);
  const text = summaryEmail(t, { from: new Date(base - 864e5), to: new Date(base + 864e5) });
  assert.match(text, /4 reports came in\. 3 are about UW Wi-Fi/);
  assert.match(text, /1\. Kane Hall 120, .*: 3 reports from 3 devices/);
  assert.match(text, /Filtered out: 1 \(1 sent over cellular data/);
});

test("same-day alert names the place, devices and access point", () => {
  const ap = "70:90:41:71:e4:41";
  const t = triage([rep({ deviceId: "a", bssid: ap }), rep({ deviceId: "b", bssid: ap, time: at(2) }), rep({ deviceId: "c", time: at(4) })]);
  const text = alertEmail(spots(t)[0]);
  assert.match(text, /^Subject: Wi-Fi problem confirmed: Kane Hall 120/);
  assert.match(text, /3 devices reported Wi-Fi problems in the same building within 15 minutes/);
  assert.match(text, /2 of 2 reports with access point data were on BSSID 70:90:41:71:e4:41/);
});
