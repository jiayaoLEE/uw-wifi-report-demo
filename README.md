# UW Wi-Fi report demo

A student pilot that lets anyone report a campus Wi-Fi problem in about 10 seconds by scanning a QR code. **This is a demo and not an official UW-IT service.** In the public demo, reports are saved only in your own browser and are not sent anywhere.

Live demo: https://jiayaolee.github.io/uw-wifi-report-demo/

## Pages

| Page | Who uses it | What it does |
|---|---|---|
| `index.html?loc=KNE-120` | Students (opened from a QR code) | Pick the problem and network. The page adds the time and place and runs a quick response-time test. After sending, it shows reports from that building this week, tips, and an optional pre-filled email to help@uw.edu |
| `shortcut.html` | Students with an iPhone, iPad or Mac | How to add and use the optional Shortcut, which fills in the SSID, BSSID, signal, noise and channel |
| `qr.html` | Pilot organizers | Printable QR posters, one per location, two per letter page |
| `admin.html` | Pilot organizers | Problem spots, a copyable same-day alert for each confirmed spot, the daily email to UW-IT (last 24 hours), all reports, and CSV export |

- Open `index.html` without `loc` and the page asks where you are.
- Wi-Fi details from the Shortcut come after `#` in the link, so browsers never send them to the server. They leave the phone only when the student taps Send.
- "Load a sample week" on the dashboard fills it with **made-up** data for demonstration only.

## Filtering rules (`js/triage.js`)

- **Dropped:** reports sent from cellular data where the problem is "very slow" or "one site won't load", and reports from non-UW networks.
- **Kept and flagged:** "can't connect" or "keeps dropping" sent from cellular, because the phone fell back after Wi-Fi failed.
- **Confirmed spot:** 3 or more different devices in the same building within 15 minutes.
- **Hints for UW-IT:** legacy network, 2.4 GHz band, signal weaker than −75 dBm, or possibly one site rather than Wi-Fi. A spot where most reports are on one access point is called out separately.

## Run locally

```bash
python3 -m http.server 8790 --bind 127.0.0.1
```

Then open http://localhost:8790/qr.html. The pages need a local server; opening the HTML files directly won't work.

To also record reports from phones on the same network, run the small demo server. It saves each report with the address it sees to `../server_data/reports.jsonl`, and only the computer running it can read them back on the dashboard:

```bash
python3 server.py --bind 0.0.0.0
```

Run the filtering tests:

```bash
node --test test/triage.test.mjs
```

## Publishing

In the project this folder is `web/demo`. `tools/publish_demo.sh` copies only this folder to the public repo and GitHub Pages. The Shortcut file in `downloads/` opens the published address; to change it, rebuild with `tools/build_mac_test_shortcut.py --public --page <address>/index.html`.

## Not in the demo yet

- A backend that receives reports and checks whether they really came from the UW network. Here the student picks the network.
- Saving reports while offline and sending them later.
- Confirmed room numbers in `js/locations.js` before posters go up.
