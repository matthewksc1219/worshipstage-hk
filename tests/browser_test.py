#!/usr/bin/env python3
"""Browser test + screenshots using headless Chromium (no Playwright dependency).
Serves the repo over http://127.0.0.1, loads ?autotest=1 at iPad-first sizes,
checks in-page autotest (includes horizontal-overflow check), captures screenshots.
Screenshots stay local (not pushed to GitHub)."""
import http.server
import pathlib
import re
import shutil
import subprocess
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)

CANDIDATES = [
    pathlib.Path.home() / ".cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell",
    pathlib.Path(shutil.which("chromium") or "/nonexistent"),
    pathlib.Path(shutil.which("google-chrome") or "/nonexistent"),
]
CHROME = next((str(p) for p in CANDIDATES if p.exists()), None)
if not CHROME:
    print("FAIL - no headless Chromium found")
    sys.exit(1)

handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=str(ROOT), **kw)
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{port}/index.html"

checks = []
def ok(cond, name):
    checks.append((bool(cond), name))
    print(("  ok - " if cond else "  FAIL - ") + name)

def run_chrome(args, timeout=90):
    return subprocess.run([CHROME, "--headless", "--disable-gpu", "--no-sandbox",
                           "--hide-scrollbars", "--virtual-time-budget=8000"] + args,
                          capture_output=True, text=True, timeout=timeout)

SIZES = [("ipad-portrait", "820,1180"), ("ipad-landscape", "1180,820"),
         ("ipad-pro-landscape", "1366,1024"), ("split-view", "507,820"),
         ("iphone", "390,844"), ("desktop", "1280,900")]
for name, size in SIZES:
    res = run_chrome([f"--window-size={size}", "--dump-dom", BASE + "?autotest=1"])
    m = re.search(r"AUTOTEST (\d+)/(\d+) :: ([^<]+)", res.stdout)
    ok(m is not None and m.group(1) == m.group(2) and "FAIL" not in m.group(3),
       f"autotest pass at {name} {size} ({m.group(0)[:140] if m else 'missing'})")
    out = SHOTS / f"{name}.png"
    run_chrome([f"--window-size={size}", f"--screenshot={out}", BASE])
    ok(out.exists() and out.stat().st_size > 5000,
       f"{name} screenshot ({out.stat().st_size if out.exists() else 0} bytes)")

for name, size, query in [("ipad-landscape-slides", "1180,820", "?demo=slides"),
                          ("ipad-portrait-scripture", "820,1180", "?demo=scripture"),
                          ("ipad-landscape-import", "1180,820", "?demo=import"),
                          ("ipad-landscape-history", "1180,820", "?demo=history"),
                          ("ipad-portrait-history", "820,1180", "?demo=history"),
                          ("ipad-landscape-projector", "1180,820", "?demo=projector"),
                          ("projector-1920x1080", "1920,1080", "?demo=projector"),
                          ("projector-4x3", "1024,768", "?demo=projector"),
                          ("test-pattern-1920x1080", "1920,1080", "?demo=testpattern"),
                          ("ipad-portrait-lyrics", "820,1180", "?demo=lyrics"),
                          ("ipad-landscape-lyrics", "1180,820", "?demo=lyrics"),
                          ("ipad-portrait-announce", "820,1180", "?demo=announce"),
                          ("ipad-landscape-announce", "1180,820", "?demo=announce"),
                          ("ipad-landscape-stage", "1180,820", "?demo=stage"),
                          ("ipad-portrait-stage", "820,1180", "?demo=stage"),
                          ("ipad-landscape-service", "1180,820", "?demo=service"),
                          ("iphone-remote", "390,844", "?demo=remote"),
                          ("ipad-landscape-annot", "1180,820", "?demo=annot")]:
    out = SHOTS / f"{name}.png"
    run_chrome([f"--window-size={size}", f"--screenshot={out}", BASE + query])
    ok(out.exists() and out.stat().st_size > 5000,
       f"{name} screenshot ({out.stat().st_size if out.exists() else 0} bytes)")

res = run_chrome(["--dump-dom", BASE + "?demo=scripture&autotest=1"])
ok("經文庫" in res.stdout, "verse library visible on scripture page")
ok("下載範本" in res.stdout or "01-經文快速貼上範本" in res.stdout, "template download buttons visible")
res = run_chrome(["--dump-dom", BASE + "?demo=scripture&autotest=1"])
ok("神愛世人" in res.stdout and "書卷" in res.stdout, "full Bible lazy-loaded John 3:16 + book picker")
ok("和合本 1919 繁體（全文）" in res.stdout, "full-text translation label")
res = run_chrome(["--dump-dom", BASE + "?demo=lyrics&autotest=1"])
ok("CCLI 使用紀錄" in res.stdout and "移調" in res.stdout and "標籤" in res.stdout, "lyrics tags/transpose/CCLI log visible")
ok("串流" in res.stdout, "streaming licence reminder visible")
res = run_chrome(["--dump-dom", BASE + "?demo=announce&autotest=1"])
ok("宣佈輪播" in res.stdout and "倒數到開場時間" in res.stdout, "carousel + countdown-to-time visible")
res = run_chrome(["--dump-dom", BASE + "?demo=history&autotest=1"])
ok("最近記錄" in res.stdout and "自動儲存版本" in res.stdout, "history centre + snapshots visible")
ok("之前幾次記錄" in res.stdout or "最近記錄" in res.stdout, "history entry visible")

res = run_chrome(["--dump-dom", BASE + "?demo=stage&autotest=1"])
ok("手機遙控" in res.stdout and "直播下三分一" in res.stdout and "舞台屏版面" in res.stdout,
   "stage view remote/lower-third/layout cards visible")
ok("即時訊息俾台上" in res.stdout, "stage instant message visible")
res = run_chrome(["--dump-dom", BASE + "?demo=import&autotest=1"])
ok("匯入其他平台歌庫" in res.stdout and "OpenLyrics" in res.stdout,
   "platform import card visible")
res = run_chrome(["--dump-dom", BASE + "?demo=service&autotest=1"])
ok("動作巨集" in res.stdout or "程序清單" in res.stdout, "service macro entry visible")
res = run_chrome(["--dump-dom", BASE + "?demo=remote"])
ok("遙控模式" in res.stdout and "上一頁" in res.stdout and "黑屏" in res.stdout,
   "remote mode big buttons visible")
for name, size, page in [("stage-window", "1280,720", "stage.html"),
                         ("lower-third-window", "1280,720", "lower.html")]:
    out = SHOTS / f"{name}.png"
    run_chrome([f"--window-size={size}", f"--screenshot={out}",
                BASE.replace("index.html", page)])
    ok(out.exists() and out.stat().st_size > 3000,
       f"{name} screenshot ({out.stat().st_size if out.exists() else 0} bytes)")
res = run_chrome(["--dump-dom", BASE.replace("index.html", "lower.html")])
ok("下三分一" in res.stdout and "OBS" in res.stdout, "lower third page honest OBS note")
res = run_chrome(["--dump-dom", BASE.replace("index.html", "stage.html")])
ok("目前 CURRENT" in res.stdout and "倒數 COUNTDOWN" in res.stdout, "stage window blocks render")

server.shutdown()
failed = [n for c, n in checks if not c]
print(f"\n{len(checks) - len(failed)}/{len(checks)} browser checks passed")
sys.exit(1 if failed else 0)
