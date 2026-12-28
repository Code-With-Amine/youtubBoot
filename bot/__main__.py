"""python -m bot daily      make the next unpublished episode and upload it to YouTube
python -m bot make 2     only render episode 2 into out/
python -m bot check      validate every script and show how many episodes are left"""
import argparse, datetime, json, subprocess, sys
from . import audio, library, render, schema, youtube

ROOT = library.ROOT
LOG = ROOT / "state" / "published.json"


def published(): return json.loads(LOG.read_text()) if LOG.exists() else []


def mux(silent, wav, final):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(silent), "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-15:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(final)], check=True)


def make(n):
    if not library.path(n).exists(): sys.exit(f"There is no script for episode {n}.")
    ep = library.load(n); bad = schema.validate(ep)
    if bad: sys.exit("Episode is not valid:\n- " + "\n- ".join(bad))
    out = ROOT / "out"; out.mkdir(exist_ok=True); stem = f"ep{n:03d}"
    silent, wav, final = out / f"{stem}.silent.mp4", out / f"{stem}.wav", out / f"{stem}-{ep['slug']}.mp4"
    render.render(ep, silent); audio.soundtrack(ep, wav); mux(silent, wav, final); print("Video ready:", final); return ep, final


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("cmd", choices=["daily", "make", "check"]); a.add_argument("number", type=int, nargs="?"); a = a.parse_args()
    if a.cmd == "check":
        eps = library.load_all(); bad = {e["number"]: v for e in eps if (v := schema.validate(e))}; seen = {d["number"] for d in published()}
        print(bad or f"All {len(eps)} episodes are valid. Left to publish: {sum(e['number'] not in seen for e in eps)}"); sys.exit(bool(bad))
    if a.cmd == "make":
        if a.number is None: sys.exit("Say which episode, for example: python -m bot make 2")
        make(a.number); return
    done = published(); n = library.next_episode(done)
    if n is None: print("::warning::Every episode has been published. Add new scripts to episodes/ to continue."); return
    ep, video = make(n)
    if not youtube.ready(): print("::warning::YouTube is not connected yet, so nothing was uploaded. The video is attached to this run."); return
    r = youtube.upload(ep, video); done.append({"number": n, "date": datetime.date.today().isoformat(), **r}); LOG.write_text(json.dumps(done, indent=1) + "\n"); print("Uploaded:", r["url"], r["privacy"])


if __name__ == "__main__": main()
