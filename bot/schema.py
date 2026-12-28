"""The rules an episode must follow. The renderer can only draw what is listed here, so every script is checked first."""
import re

CAMS = ["wide", "two_shot", "over_guest", "over_sami", "face", "guest_close", "beside", "table_top", "door", "window", "door_wide", "wall", "table_close", "over_table"]
LIGHTS = ["night", "late", "dark", "morning"]
MARKS = ["chair", "guest_chair", "behind_table", "beside_guest", "window", "door", "front", "wall"]
POINTS = ["guest", "sami", "window", "door", "table", "camera", "down", "lamp", "up", "cat", "box", "phone", "wall", "cake", "letter"]
FACES = ["neutral", "sad", "hopeful", "happy", "joy", "surprised", "asleep"]
ACTS = ["place", "toast", "talk", "laugh", "sigh", "pour", "wave", "clap", "nod", "eat", "shrug", "stretch", "knock", "blow", "pet"]
PROPS = ["bowlA", "bowlB", "glassA", "glassB", "candle"]
SFX = ["clink", "ding", "thud", "pour", "switch", "sparkle", "knock", "knock2", "ring", "purr", "blow", "paper", "creak"]
THINGS = ["cat", "box", "cake", "phone", "letter"]
SPOTS = ["table", "table_guest", "guest_chair", "sill", "rug", "door"]
HOLD = ["glass", "phone", "letter"]
SHOT_KEYS = {"dur", "cam", "light", "light_to", "caption", "caption_t", "table", "sami", "guest", "visitor", "steam", "fade_in", "fade_out", "sfx", "title", "sub", "props", "door", "mood"}


def validate(ep):
    """Return a list of problems. Empty means the episode can be rendered."""
    e = []
    num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
    def one(v, allowed, where):
        if v not in allowed: e.append(f"{where}: {v!r} is not one of {allowed}")
    def timed(v, dur, where):
        if not num(v) or not 0 <= v < dur: e.append(f"{where}: time {v!r} must be inside the shot (0 to {dur}s)")
    for k in ("number", "slug", "title", "logline", "cliffhanger", "shots", "seo"):
        if k not in ep: e.append(f"missing {k}")
    if e: return e
    if not isinstance(ep["number"], int): e.append("number must be an integer")
    if not re.fullmatch(r"[a-z0-9-]{2,50}", str(ep["slug"])): e.append("slug must be lowercase letters, digits and dashes")
    if not isinstance(ep["shots"], list) or not all(isinstance(s, dict) for s in ep["shots"]): return e + ["shots must be a list of objects"]
    if ep.get("fps", 30) not in (24, 30): e.append("fps must be 24 or 30")
    if not 7 <= len(ep["shots"]) <= 16: e.append("use 7 to 16 shots")
    total = 0
    for i, s in enumerate(ep["shots"]):
        w, d = f"shot {i + 1}", s.get("dur")
        if not num(d) or not 1.5 <= d <= 7: e.append(f"{w}: dur must be 1.5 to 7 seconds"); continue
        total += d
        if set(s) - SHOT_KEYS: e.append(f"{w}: unknown keys {sorted(set(s) - SHOT_KEYS)}")
        if "title" in s: continue
        one(s.get("cam"), CAMS, w + " cam"); one(s.get("light"), LIGHTS, w + " light")
        if "light_to" in s: one(s["light_to"].get("to"), LIGHTS, w + " light_to"); timed(s["light_to"].get("t"), d, w + " light_to")
        if len(s.get("caption", "")) > 48: e.append(f"{w}: caption is over 48 characters")
        for p in s.get("table", []): one(p, PROPS, w + " table")
        for x in s.get("sfx", []): one(x.get("do"), SFX, w + " sfx"); timed(x.get("t"), d, w + " sfx")
        g = s.get("guest")
        if g:
            for k in ("wilt", "bloom"):
                v = g.get(k, 0)
                if not (num(v) and 0 <= v <= 1 or isinstance(v, list) and len(v) == 4 and all(map(num, v)) and v[3] > 0): e.append(f"{w} guest {k}: use 0..1 or [from, to, start, seconds]")
        ok = lambda v: num(v) and 0 <= v <= 1 or isinstance(v, list) and len(v) == 4 and all(map(num, v)) and v[3] > 0
        used = set()
        for n, c in (s.get("props") or {}).items():
            one(n, THINGS, w + " props"); one(c.get("at"), SPOTS, f"{w} {n} at")
            if c.get("at") in used: e.append(f"{w}: two props share the spot {c.get('at')}")
            used.add(c.get("at"))
            for k in ("enter", "shake", "ring", "slide"):
                if k in c: timed(c[k], d, f"{w} {n} {k}")
            for k in ("open", "lit"):
                if k in c and not ok(c[k]): e.append(f"{w} {n} {k}: use 0..1 or [from, to, start, seconds]")
        if g and "guest_chair" in used: e.append(f"{w}: the plant is already on guest_chair")
        if "table" in used and "candle" in s.get("table", []): e.append(f"{w}: the candle is in the way of the prop on the table")
        if "door" in s and not ok(s["door"].get("open")): e.append(f"{w} door: open must be 0..1 or [from, to, start, seconds]")
        if s.get("mood", "warm") != "warm": e.append(f"{w}: mood can only be warm")
        if s.get("visitor"): timed(s["visitor"].get("t"), d, w + " visitor")
        m = s.get("sami")
        if m:
            one(m.get("at"), MARKS, w + " at"); one(m.get("pose"), ["sit", "stand", "asleep"], w + " pose")
            if m.get("pose") in ("sit", "asleep") and m.get("at") not in ("chair", "guest_chair"): e.append(f"{w}: Sami can only sit or sleep on a chair")
            if m.get("at") in ("chair", "guest_chair") and m.get("pose") == "stand": e.append(f"{w}: Sami cannot stand on a chair")
            if m.get("at") == "guest_chair" and g: e.append(f"{w}: the plant is already on guest_chair")
            if "hold" in m: one(m["hold"], HOLD, w + " hold")
            if m.get("hold") == "phone" and "phone" not in (s.get("props") or {}): e.append(f"{w}: holding the phone needs the phone in props")
            for a in m.get("look") or []:
                if a[1] in THINGS and a[1] not in (s.get("props") or {}): e.append(f"{w}: Sami looks at {a[1]}, which is not in the shot")
            for k, allowed in (("face", FACES), ("look", POINTS)):
                v = m.get(k) or []
                if not v or v[0][0] != 0: e.append(f"{w} {k}: first key must start at 0")
                for a in v: one(a[1], allowed, f"{w} {k}"); timed(a[0], d, f"{w} {k}")
            for a in m.get("acts", []):
                one(a.get("do"), ACTS, w + " acts"); timed(a.get("t"), d, w + " acts")
                if not num(a.get("d")) or a["d"] < .5: e.append(f"{w} acts: d must be at least 0.5")
                if a.get("do") == "pour" and (m.get("at") != "beside_guest" or m.get("hold") != "glass" or not g): e.append(f"{w}: pour needs at=beside_guest, hold=glass and a guest")
                if a.get("do") == "place" and m.get("at") != "behind_table": e.append(f"{w}: place needs at=behind_table")
    if not 28 <= total <= 58: e.append(f"total is {total:.1f}s, keep it between 28 and 58")
    if "title" not in ep["shots"][-1]: e.append("the last shot must be the title card")
    seo = ep["seo"]; tags = seo.get("tags", [])
    if not 10 <= len(seo.get("title", "")) <= 95 or re.search("[<>]", seo.get("title", "")): e.append("seo.title must be 10 to 95 characters without < or >")
    if not 80 <= len(seo.get("description", "")) <= 4000 or re.search("[<>]", seo.get("description", "")): e.append("seo.description must be 80 to 4000 characters without < or >")
    if not 5 <= len(tags) <= 15 or sum(len(t) + 3 for t in tags) > 480: e.append("seo.tags: use 5 to 15 tags, under 480 characters in total")
    return e
