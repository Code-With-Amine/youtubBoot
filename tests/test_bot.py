import copy, json, re, unittest
from pathlib import Path
from bot import audio, library, schema, youtube

ROOT = Path(__file__).resolve().parent.parent
EP1 = json.loads((ROOT / "episodes/ep001.json").read_text())


class Bot(unittest.TestCase):
    def test_episodes_are_valid(self):
        for e in library.load_all(): self.assertEqual(schema.validate(e), [], e["number"])

    def test_bad_scripts_are_rejected(self):
        for change in (lambda e: e["shots"][0].update(cam="helicopter"), lambda e: e["shots"][1]["sami"].update(at="window"), lambda e: e["shots"][6]["sami"].update(at="chair", pose="sit"),
                       lambda e: e["shots"].pop(), lambda e: e["shots"][0].update(dur=40), lambda e: e["seo"].update(title="x" * 120)):
            e = copy.deepcopy(EP1); change(e); self.assertTrue(schema.validate(e))

    def test_schema_matches_renderer(self):
        js = (ROOT / "renderer/main.js").read_text(); room = (ROOT / "renderer/room.js").read_text(); sami = (ROOT / "renderer/sami.js").read_text()
        block = lambda s, n: re.search(rf"export const {n} = \{{(.*?)\n\}};", s, re.S).group(1)
        for n in schema.CAMS: self.assertRegex(block(js, "CAMS"), rf"\b{n}:")
        for n in schema.LIGHTS: self.assertRegex(block(js, "LIGHTS"), rf"\b{n}:")
        for n in schema.MARKS: self.assertRegex(block(room, "MARKS"), rf"\b{n}:")
        for n in schema.POINTS: self.assertRegex(block(room, "POINTS"), rf"\b{n}:")
        for n in schema.FACES: self.assertRegex(block(sami, "FACES"), rf"\b{n}:")
        pr = (ROOT / "renderer/props.js").read_text()
        for n in schema.SPOTS: self.assertRegex(block(pr, "SPOTS"), rf"\b{n}:")
        for n in schema.THINGS: self.assertIn(f"'{n}'", pr)
        for n in schema.ACTS: self.assertIn(f"A('{n}')", sami)

    def test_next_episode(self):
        self.assertEqual(library.next_episode([]), 1); self.assertEqual(library.next_episode([{"number": 1}]), 2)
        self.assertIsNone(library.next_episode([{"number": e["number"]} for e in library.load_all()]))

    def test_no_paid_service(self):
        for p in [*(ROOT / "bot").glob("*.py"), ROOT / "requirements.txt", *(ROOT / ".github/workflows").glob("*.yml")]:
            self.assertNotRegex(p.read_text().lower(), "anthropic|openai|gemini|api_key", p.name)

    def test_episodes_are_different(self):
        eps = library.load_all(); caps = [s["caption"] for e in eps for s in e["shots"] if s.get("caption")]
        self.assertEqual(len(caps), len(set(caps))); self.assertEqual(len({e["slug"] for e in eps}), len(eps))

    def test_every_sound_exists(self):
        self.assertEqual(schema.SFX, audio.SFX)
        for s in audio.SFX: self.assertGreater(abs(audio.sfx(s)).max(), .01)

    def test_upload_details(self):
        b = youtube.body(EP1, "private"); self.assertEqual(b["status"]["privacyStatus"], "private"); self.assertTrue(b["status"]["containsSyntheticMedia"])


if __name__ == "__main__": unittest.main()
