"""Render an episode JSON to a silent MP4 by stepping the 3D page frame by frame in headless Chrome."""
import base64, functools, http.server, json, os, shutil, subprocess, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def _serve():
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def _open(p, port, width):
    exe = os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium")
    b = p.chromium.launch(executable_path=exe, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(f"http://127.0.0.1:{port}/renderer/index.html?w={width}")
    try:
        page.wait_for_function("window.ready === true", timeout=60000)
    except Exception:
        raise RuntimeError("Renderer did not start: " + " | ".join(errors))
    return b, page


def stills(ep, times, out_dir, width=540):
    """Draw single frames at the given times (seconds) for a quick look."""
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True); s = _serve()
    with sync_playwright() as p:
        b, page = _open(p, s.server_port, width)
        page.evaluate("e => loadEpisode(e)", ep); fps = ep.get("fps", 30); files = []
        for t in times:
            data = page.evaluate("i => renderFrame(i)", round(t * fps))
            f = out / f"t{t:05.1f}.jpg"; f.write_bytes(base64.b64decode(data.split(",", 1)[1])); files.append(f)
        b.close()
    s.shutdown(); return files


def render(ep, out, width=1080, start=0, end=None, log=print):
    """Render frames [start, end) and return the frame count. Writes to a temp name, then renames."""
    out = Path(out); out.parent.mkdir(parents=True, exist_ok=True); tmp = out.with_suffix(".part.mp4"); s = _serve()
    with sync_playwright() as p:
        b, page = _open(p, s.server_port, width)
        total = page.evaluate("e => loadEpisode(e)", ep); end = min(end or total, total); fps = ep.get("fps", 30)
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(fps), "-i", "-",
                               "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast",
                               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-video_track_timescale", "15360", str(tmp)], stdin=subprocess.PIPE)
        for i in range(start, end):
            ff.stdin.write(base64.b64decode(page.evaluate("i => renderFrame(i)", i).split(",", 1)[1]))
            if i % 60 == 0: log(f"frame {i}/{end}", flush=True)
        ff.stdin.close()
        if ff.wait(): raise RuntimeError("ffmpeg failed")
        b.close()
    s.shutdown(); tmp.rename(out); return end - start


if __name__ == "__main__":
    ep = json.loads(Path(sys.argv[1]).read_text())
    if sys.argv[2] == "stills": print(*stills(ep, [float(x) for x in sys.argv[4:]], sys.argv[3]), sep="\n")
    else: render(ep, sys.argv[2], start=int(sys.argv[3]) if len(sys.argv) > 3 else 0, end=int(sys.argv[4]) if len(sys.argv) > 4 else None)
