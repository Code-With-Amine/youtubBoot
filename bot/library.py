"""Finds the episode scripts. They are plain JSON files in episodes/, so the bot needs no AI service to run."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def path(n): return ROOT / "episodes" / f"ep{n:03d}.json"
def load(n): return json.loads(path(n).read_text())
def load_all(): return sorted((json.loads(p.read_text()) for p in (ROOT / "episodes").glob("ep*.json")), key=lambda e: e["number"])


def next_episode(published):
    seen = {d["number"] for d in published}
    return next((e["number"] for e in load_all() if e["number"] not in seen), None)
