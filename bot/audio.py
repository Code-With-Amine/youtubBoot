"""Original soundtrack: a small felt-piano score plus sound effects, synthesised from the episode JSON.
Nothing is sampled or downloaded, so there is no music licence to clear."""
import wave
import numpy as np

SR = 44100
SFX = ["clink", "ding", "thud", "pour", "switch", "sparkle", "knock", "knock2", "ring", "purr", "blow", "paper", "creak"]
N = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name):
    return 440 * 2 ** ((N[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


def note(f, d, vel=.5, soft=1.0):
    t = np.arange(int(d * SR)) / SR; y = np.zeros_like(t)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 4e-4 * k * k)
        if fk > 9000: break
        y += np.exp(-t * (.9 + .55 * k) * (f / 260) ** .45) * np.sin(2 * np.pi * fk * t) * np.exp(-soft * .62 * (k - 1)) / k ** .3
    hammer = np.random.default_rng(int(f)).normal(size=t.size) * np.exp(-t * 180) * .03
    return (y + hammer) * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .12) * vel


def pad(freqs, d, vel):
    t = np.arange(int(d * SR)) / SR
    y = sum(np.sin(2 * np.pi * f * c * t + p) / (1 + .6 * i) for i, f in enumerate(freqs) for c, p in ((1, 0), (1.003, 1), (.997, 2)))
    return y * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .7 * vel / len(freqs)


def band(n, lo, hi, seed=0):
    X = np.fft.rfft(np.random.default_rng(seed).normal(size=n)); f = np.fft.rfftfreq(n, 1 / SR)
    X *= np.exp(-((np.log(np.maximum(f, 1)) - np.log(np.sqrt(lo * hi))) / (np.log(hi / lo) / 2)) ** 2)
    y = np.fft.irfft(X, n); return y / np.abs(y).max()


def sfx(kind, d=1.0):
    t = np.arange(int((d if kind == "pour" else 2.0) * SR)) / SR; e = lambda k: np.exp(-t * k)
    if kind == "clink": return .22 * sum(a * np.sin(2 * np.pi * f * t) * e(k) for f, a, k in ((2150, .5, 16), (3420, .35, 20), (5230, .2, 30))) + .15 * np.sin(2 * np.pi * 180 * t) * e(40)
    if kind == "ding": return .16 * sum(a * np.sin(2 * np.pi * f * t) * e(k) for f, a, k in ((1318.5, 1, 4), (2637, .35, 7), (3955, .12, 10)))
    if kind == "thud": return .6 * np.sin(2 * np.pi * (70 * t + 14 * (1 - np.exp(-t * 20)) / 2)) * e(16) + .2 * band(t.size, 200, 1500, 1) * e(45)
    if kind == "switch": return .5 * band(t.size, 1500, 7000, 2) * (e(300) + .6 * np.where(t > .05, np.exp(-(t - .05) * 260), 0))
    if kind == "pour":
        y = band(t.size, 500, 3500, 3) * .10; r = np.random.default_rng(5)
        for s in np.arange(0, d - .15, .045):
            i = int((s + r.random() * .03) * SR); u = np.arange(int(.07 * SR)) / SR; f = 420 + 700 * r.random() + 260 * s / d
            b = np.sin(2 * np.pi * (f * u + 2600 * u * u)) * np.exp(-u * 55) * .11 * r.random(); y[i:i + b.size] += b[:max(0, y.size - i)]
        return y * np.minimum(1, t / .15) * np.minimum(1, (d - t) / .25)
    if kind == "sparkle":
        y = np.zeros_like(t)
        for i, n in enumerate(["G5", "B5", "D6", "G6", "B6", "D7"]):
            k = int(i * .085 * SR); y[k:] += .085 * np.sin(2 * np.pi * hz(n) * t[:t.size - k]) * np.exp(-t[:t.size - k] * 4.5)
        return y
    if kind == "ring":
        g = (np.sin(2 * np.pi * 11 * t) > 0) * (t < 1.0); g = np.convolve(g, np.ones(200) / 200, "same")
        return .13 * (np.sin(2 * np.pi * 1180 * t) + .7 * np.sin(2 * np.pi * 1490 * t) + .3 * np.sin(2 * np.pi * 2960 * t)) * (g * .8 + .2 * (t < 1.0)) * np.minimum(1, t / .01) * np.where(t < 1, 1, np.exp(-(t - 1) * 14))
    if kind == "purr": return .5 * band(t.size, 60, 420, 6) * (.55 + .45 * np.sin(2 * np.pi * 24 * t)) * np.sin(np.pi * t / 2) ** .6
    if kind == "blow": return .3 * band(t.size, 500, 3200, 7) * np.minimum(1, t / .08) * e(4.5)
    if kind == "paper": return .32 * band(t.size, 1800, 8000, 8) * (np.minimum(1, t / .05) * e(9) + .7 * np.where(t > .28, np.exp(-(t - .28) * 13), 0))
    if kind == "creak":
        f = 210 + 60 * np.sin(2 * np.pi * .9 * t) + 40 * t; p = np.cumsum(f) / SR; return .1 * np.sign(np.sin(2 * np.pi * p)) * band(t.size, 300, 1600, 11) * np.sin(np.pi * np.clip(t / 1.1, 0, 1)) + .05 * np.sin(2 * np.pi * p * 2) * np.sin(np.pi * np.clip(t / 1.1, 0, 1)) ** 2
    if kind in ("knock", "knock2"):
        y = np.zeros_like(t)
        for i in range(3 if kind == "knock" else 2):
            k = int(i * .28 * SR); u = t[:t.size - k]
            y[k:] += (.75 * np.sin(2 * np.pi * 145 * u) * np.exp(-u * 32) + .45 * np.sin(2 * np.pi * 330 * u) * np.exp(-u * 48) + .3 * band(u.size, 400, 2500, i) * np.exp(-u * 90)) * (1 - .08 * i)
        return y
    raise ValueError(f"unknown sound {kind!r}")


# chord: bass, arpeggio notes, pad notes
SAD = [("A2", ["E4", "A4", "C5"], ["A3", "C4", "E4"]), ("F2", ["C4", "F4", "A4"], ["F3", "A3", "C4"]), ("C3", ["E4", "G4", "C5"], ["G3", "C4", "E4"]), ("G2", ["D4", "G4", "B4"], ["G3", "B3", "D4"])]
HOPE = [("C3", ["E4", "G4", "C5"], ["G3", "C4", "E4"]), ("G2", ["D4", "G4", "B4"], ["G3", "B3", "D4"]), ("F2", ["C4", "F4", "A4"], ["A3", "C4", "F4"]), ("G2", ["D4", "G4", "B4"], ["B3", "D4", "G4"])]
TUNE_S = [["E5", None, "C5"], ["A4", None, None], ["G4", None, "E5"], ["D5", None, None]]
TUNE_H = [["G5", None, "E5"], ["D5", None, "G5"], ["A5", None, "C6"], ["B5", None, None]]


def soundtrack(ep, path):
    shots, t0, starts = ep["shots"], 0, []
    for s in shots: starts.append(t0); t0 += s["dur"]
    total = t0; n = int((total + 3) * SR); dry, wet = np.zeros(n), np.zeros(n)
    def add(buf, y, t, g=1.0):
        i = int(t * SR)
        if i < n: m = min(y.size, n - i); buf[i:i + m] += y[:m] * g
    # every episode gets its own key, tempo and melody order
    v = (ep.get("number", 1) - 1) % 7; key = 2 ** ([0, -2, 3, 5, -4, 2, -1][v] / 12); turn = [0, 1, 0, 2, 3, 1, 2][v]
    hz = lambda name: globals()["hz"](name) * key
    # the score follows the light: night is minor, morning is major, dark goes quiet, a visitor stops the music
    beat, t, bar = [.62, .58, .55, .64, .6, .66, .56][v], 0.0, 0
    stop = next((starts[i] + s["visitor"].get("knock", 0) - .6 for i, s in enumerate(shots) if s.get("visitor") and i >= len(shots) - 2), starts[-1] + .1)
    while t < stop - .3:
        i = max(k for k, a in enumerate(starts) if a <= t + .05); s = shots[i]; day = s.get("light") == "morning"
        dark = (s.get("light_to") or {}).get("to", s.get("light")) == "dark"
        b, arp, pd = (HOPE if day else SAD)[bar % 4]; warm = day or s.get("mood") == "warm"; b, arp, pd = (HOPE if warm else SAD)[bar % 4]; tune = (TUNE_H if warm else TUNE_S)[bar % 4]; tune = tune[turn % 3:] + tune[:turn % 3] if bar % 2 else tune; v = .55 if dark else 1
        add(wet, note(hz(b), 3.2, .30 * v, 1.2), t); add(wet, pad([hz(x) for x in pd], beat * 3.6, .05 * (1.5 if day else 1)), t)
        for q in range(3):
            if q and not dark: add(wet, note(hz(arp[q - 1]), 1.8, .13), t + q * beat); add(wet, note(hz(arp[2]), 1.6, .08), t + (q + .5) * beat)
            if tune[q] and bar >= 1: add(wet, note(hz(tune[q]), 2.4, .24 * v, .9), t + q * beat + .008)
        t += beat * 3; bar += 1
    if any(s.get("title") for s in shots):
        a = starts[-1] + .1
        for k, x in enumerate(["A2", "E4", "A4", "D5"]): add(wet, note(hz(x), 2.6, .26, 1), a + k * .13)
    # room tone: rain at night, birds in the morning
    rain, birds = band(n, 700, 7000, 9) * .030 + band(n, 120, 500, 10) * .016, np.zeros(n); mask = np.zeros(n); r = np.random.default_rng(3)
    for s, a in zip(shots, starts):
        if s.get("light", "night") != "morning" and not s.get("title"): mask[int(a * SR):int((a + s["dur"]) * SR)] = 1
        elif not s.get("title"):
            for c in np.arange(a + .3, a + s["dur"] - .4, 1.3):
                for j in range(r.integers(2, 5)):
                    u = np.arange(int(.09 * SR)) / SR; f = 3100 + 900 * r.random(); add(birds, np.sin(2 * np.pi * (f * u + 5000 * u * u)) * np.sin(np.pi * u / .09) ** 2 * .022, c + j * .13)
    k = int(.4 * SR); mask = np.convolve(mask[::64], np.ones(k // 64) / (k // 64), "same"); mask = np.interp(np.arange(n), np.arange(mask.size) * 64, mask)
    for s, a in zip(shots, starts):
        for x in s.get("sfx", []): y = sfx(x["do"], x.get("d", 1.0)); add(dry, y, a + x["t"], .9); add(wet, y, a + x["t"], .25)
    # stereo reverb
    m = int(2.2 * SR); u = np.arange(m) / SR; L = 1 << int(np.ceil(np.log2(n + m))); W = np.fft.rfft(wet + birds, L); ch = []
    for seed in (1, 2):
        ir = np.random.default_rng(seed).normal(size=m) * np.exp(-u * 3.1) * np.minimum(1, u / .012); ir = np.convolve(ir, np.ones(5) / 5, "same"); ir /= np.sqrt((ir ** 2).sum())
        ch.append(wet * .82 + birds + np.fft.irfft(W * np.fft.rfft(ir, L), L)[:n] * .34 + dry + rain * mask)
    y = np.stack(ch, 1)[:int(total * SR)]; y *= np.minimum(1, (total - np.arange(len(y)) / SR) / .5)[:, None]
    y = np.tanh(y / np.abs(y).max() * 1.25) * .84
    with wave.open(str(path), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype("<i2").tobytes())
    return total
