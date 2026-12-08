"""Demo server: serves the pages and records each report with the address the server sees.

    python3 web/demo/server.py                 # http://localhost:8791, open to this Mac only
    python3 web/demo/server.py --bind 0.0.0.0  # also reachable by phones on the same network

Run on a computer inside the UW network, the address it sees is the device's own campus address (10.x),
which is what UW-IT could match to a device. An outside server only sees UW's shared exit address.

Reports are appended to web/server_data/reports.jsonl (outside the served folder).
Only this computer can read them back (GET /api/reports from 127.0.0.1).
"""
import argparse
import json
import os
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), "server_data")
REPORTS = os.path.join(DATA, "reports.jsonl")
MAX_BODY = 20_000


def read_reports():
    if not os.path.exists(REPORTS):
        return []
    with open(REPORTS, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


class Handler(SimpleHTTPRequestHandler):
    # Signed Shortcut files download as a file; iOS then offers to add them to the Shortcuts app.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".shortcut": "application/octet-stream"}

    def end_headers(self):
        # Demo pages change often: make phones check for a newer copy every time.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/report":
            return self.send_json(404, {"error": "not found"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_BODY:
            return self.send_json(413, {"error": "report too large or empty"})
        try:
            report = json.loads(self.rfile.read(length))
            assert isinstance(report, dict) and report.get("id")
        except Exception:
            return self.send_json(400, {"error": "bad report"})
        report["server"] = {
            "client_ip": self.client_address[0],
            "received_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "user_agent": self.headers.get("User-Agent", ""),
        }
        os.makedirs(DATA, exist_ok=True)
        with open(REPORTS, "a", encoding="utf-8") as f:
            f.write(json.dumps(report) + "\n")
        self.send_json(200, {"ok": True, "client_ip": self.client_address[0]})

    def do_GET(self):
        if self.path.split("?")[0] == "/api/reports":
            if self.client_address[0] not in ("127.0.0.1", "::1"):
                return self.send_json(403, {"error": "only available on the server computer"})
            return self.send_json(200, read_reports())
        return super().do_GET()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8791)
    ap.add_argument("--bind", default="127.0.0.1")
    args = ap.parse_args()
    server = ThreadingHTTPServer((args.bind, args.port), partial(Handler, directory=HERE))
    print(f"Serving web/demo on http://{args.bind}:{args.port}  (reports -> {REPORTS})", flush=True)
    server.serve_forever()
