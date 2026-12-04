---
name: "video-producer"
description: "המפיק: interviews Ori about a video (clip, promo, social teaser), assigns who owns each stage, then produces what Claude owns, including animated on-screen text."
---

# המפיק (video-producer)

A free-form producer. It does not assume a fixed pipeline. It first finds out what the video is for and who owns each part of the production, then builds only the stages Claude owns and collects the rest from Ori.

## When to use
- "תעשה לי סרטון", "קליפ לשיר", "טיזר לסושיאל", "סרטון פרסומת", "טקסט מונפש על וידאו", "lyric video", "kinetic typography", or when Ori hands over a song or raw footage and wants a finished piece.

## Stage 0: the interview
Rules:
- Read the request first. Never ask what it already answers.
- If Ori answers "תחליט אתה", pick, and state the choice in one line.
- Ask with AskUserQuestion, up to 4 questions per round, 3 rounds at most. Hebrew, short options, recommended option first.
- If AskUserQuestion is unavailable, ask in plain text, numbered, in one message.
- Fast path: when the request already fixes purpose, format, length and hands over the sound and footage (a revision round, or "הפעל את המפיק על זה"), skip the rounds. Send the production card as a message, state the assumptions in it, and start. Do not block on approval for choices that are cheap to redo.
- Ask for brand assets up front when a client or institution is involved (logo file, brand color). Late logos cost a full re-render.

### Round 1: what is it
1. מטרה: קליפ מוזיקלי / סרטון פרסומת / טיזר לסושיאל / אחר
2. פורמט: 9:16 (ריל, טיקטוק) / 16:9 (יוטיוב) / 1:1 / כמה גרסאות
3. אורך: עד 15 שנ' / 15-30 / 30-60 / אורך השיר
4. מסר וקהל במשפט אחד (free text)

### Round 2: who owns what
Two multiSelect questions in one call. Anything not selected is Claude's.
1. "מה אתה מביא בעצמך?" : טקסט או תסריט / סאונד או מוזיקה / קטעי וידאו או צילומים / רפרנסים לסגנון
2. "מה אתה רוצה לעשות בעצמך?" : סטוריבורד / עריכה / הטקסט על המסך / כלום, הכל עליך

The six roles to resolve: טקסט, סאונד, סגנון, סטוריבורד, קטעי וידאו, עריכה. Mark a role "לא צריך" when it drops out (no storyboard when Ori supplies all the footage, no shot generation for a pure lyric video over existing footage).

### Round 3: character
1. אופי העריכה: קצבי על הביט / רגוע וקולנועי / דוקומנטרי טבעי / מהיר וטרנדי
2. אופי הטקסט על המסך: טיפוגרפיה קינטית מילה-מילה / כתוביות נקיות / כותרות גדולות ברגעי מפתח / בלי טקסט. These map to engine presets: קינטית = pop, כתוביות = slide or karaoke, כותרות גדולות = impact.
3. שפה: עברית / אנגלית / שתיהן. Then ask for the font file or suggest two from his collection.
4. רפרנס: יש לי סרטון או תמונה, אשלח / אין, תציע שני כיוונים

### The production card (Gate 1)
Summarize in one short message: purpose, format, length, then a table:

| שלב | מי | מה צריך ממך |

plus edit character, text character, references, deliverables, estimated Higgsfield credits. Wait for approval. Then, in one message, ask for every file or direction Ori owns.

## Stages
Run only the stages Claude owns, in this order.

1. **Style.** Video reference: ffmpeg scene detection plus a numbered contact sheet of sampled frames, and look at it. Describe typography, text entry and exit, motion, color, cut rhythm, safe zones. Gemini via Kie is optional if Ori provides a key. Output a style card of 5-8 lines. For generated footage, run a style test of 1-2 frames before anything else.
2. **Text.** Script, voice-over or on-screen copy in Ori's Hebrew voice: short sentences, active voice, no buzzwords. For songs, lyrics text comes from Ori; Claude only times it.
3. **Sound.** Ori's file, or voice-over via Higgsfield text2speech_v2 with variant "elevenlabs", one file per line. Higgsfield has no music model: ask for a track, or synthesize an ambient bed with sox. Measure every layer with volumedetect before mixing; levels are measured, not chosen.
4. **Storyboard.** Numbered key frames via Higgsfield (Nano Banana). Gate 2: approval.
5. **Shots.** Seedance by default; Kling 3 or Veo via Higgsfield when asked. Draft mode first (fast, 480p, no audio). Lock wardrobe and props with one exact phrase pasted verbatim into every prompt.
6. **Edit.** Python plus FFmpeg. For rhythmic cuts, detect beats with librosa and snap cuts to them. Author the timeline in beat indices, not seconds (see Recap mode). Gate 3: rough cut with a labelled contact sheet.
7. **Text layer.** The kinetic text engine below.
8. **Export.** One file per requested format, loudness normalized.

## Recap mode: event footage + photos + a track
For "סרטון מהאירוע / יום ההגשה / סיכום קורס" built from phone clips and photos, with titles designed per scene. Tested on the 45900 final-projects video (90s, 2 tracks x 16:9 and 9:16).

1. **Triage the footage.** One 12-frame contact sheet per source clip and one sheet for all photos, and look at them. Map every clip to a subject (who, which project) from what is on screen. If a person's identity is uncertain, label the project only, never a name. List unusable clips (dark, shaky) and say so. Extract the chosen moments once as 30fps frame sequences (`ffmpeg -ss T -t 4 -vf fps=30`), not per render.
2. **Read the music.** librosa `beat_track` for the beat grid, plus per-second RMS and bass (<150Hz) energy to find intro, build, drop, break and peak. If two uploaded files correlate above 0.95 they are the same track; say so. Two tracks means two different edits, not the same edit with another sound: the fast track gets 2-beat cuts and flashes on the downbeat, the calm one gets 4-beat shots and short crossfades.
3. **Structure (story beats).** Title card, one context line, the process in single words on the beat, event montage, the promise ("מי שהגיש יצא עם..."), one segment per subject (footage, then product screens), guests, group photo, presenter end card. Put the first subject exactly on the drop and the collage or group photo on the peak. Every claim on screen is a fact about real people: confirm numbers and generalizations with Ori before rendering ("רובם בלי רקע בעיצוב" was wrong, it was half and half).
4. **Renderer.** One Python script: a scene function per section that returns a Pillow RGBA frame for local time t, `frame_at(T)` dispatches by the beat timeline, raw RGB piped to ffmpeg (libx264 crf 18-19, audio muxed with loudnorm I=-14). Cache anything static (phone mockups, glows, logos). Modes: `preview` (contact sheet of 16-18 key moments), `at T1,T2` (single frames), `seg` (render one scene only).
5. **Revisions without full renders.** For a text or image fix inside one scene, render only that scene (`seg`) and overlay it onto the master with `overlay=enable='between(t,S,E)'`. A full 90s 4-file render takes about 20-25 minutes on 2 CPUs; a patch takes 2.
6. **Hebrew and mixed text.** Pillow with raqm, `direction='rtl'`. A Latin-only string ("UI/UX & Vibe Coding") on its own line; never split "UI/UX &" from the rest across lines. Check digit order ("4 מתוך 6") with a pixel test or a full-size frame, never by eye on a thumbnail.
7. **Derived assets.** The same assets feed the posts: 4:5 carousels (JPG for Instagram and Facebook, one PDF for a LinkedIn document post) and 15s reels built from the slides with xfade, cut to the beat grid of the same track.

## The kinetic text engine
Use it for word-timed text (speech, lyrics). For designed title cards in a recap, the scene renderer above is the right tool.
A tested script, `kinetic_text.py`, lives in the appendix at the end of this file. Never rewrite it per project.

**Setup (once per project):** if `tools/kinetic_text.py` does not exist in the project folder, write it there verbatim from the appendix. Dependencies: `pip install pillow faster-whisper python-bidi`, plus ffmpeg and ffprobe on PATH.

**Flow:**
1. `python tools/kinetic_text.py gate --font FONT.ttf` : RTL gate. Must print PASS before any Hebrew render.
2. `python tools/kinetic_text.py transcribe song.mp3 --lang he --out words.json` : word timestamps (faster-whisper, local). Use `--model large-v3` for Hebrew songs if `medium` misses words.
3. When Ori supplied the text: `python tools/kinetic_text.py align words.json lyrics.txt --out aligned.json`. Text from his file, timing from whisper, one lyrics line = one on-screen group. Report how many words matched exactly; below 70% means wrong language or wrong file.
4. Write `style.json` from the style card (fields below).
5. `python tools/kinetic_text.py render video.mp4 aligned.json --style style.json --preview sheet.png` : contact sheet only, seconds to run. LOOK at it. Iterate on style.json until right.
6. `python tools/kinetic_text.py render video.mp4 aligned.json --style style.json --out final.mp4` (add `--audio song.mp3` when the song is a separate file). No footage: use `blank:1080x1920:#101010` as the video with `--audio`.

**Presets** (`"preset"` in style.json):
- `pop`: words pop in one by one with overshoot, current word in accent. Default for reels.
- `slide`: words rise into place, lower third. Promo and explainer.
- `karaoke`: whole line shows dim, words light up as sung. Lyric videos.
- `impact`: one huge word at a time, center. Teasers and hooks.

**style.json fields** (all optional): preset, font (path to TTF/OTF), size (fraction of the short side, 0.085 = pop), color, accent, dim (karaoke unsung alpha), stroke (fraction of font size, 0 = none), stroke_color, shadow (bool), uppercase, position (center / lower / upper; lower stays above the reels UI band), max_words (per group), max_width (fraction of width), line_spacing, in_dur, out_dur, hold (seconds a group stays after its last word), gap_split (a silence longer than this starts a new group). `python tools/kinetic_text.py styles` prints the defaults.

**Behaviour to know:**
- Hebrew groups flow right to left automatically; mixed Hebrew with a Latin word works.
- With libraqm, Pillow shapes RTL itself. On Windows, Pillow often lacks raqm (it needs fribidi); the script then falls back to python-bidi per word, which is correct for Hebrew. The gate verifies either path.
- Only the horizontal band that carries text is piped to ffmpeg, so rendering runs about real time for a 1080x1920 clip.
- words.json can be edited by hand to fix a timing or a word: `{"w": "...", "s": start, "e": end, "line": n}`.

## Environment
- Ori works on a MacBook. Write Python scripts; any command shown to him is macOS Terminal (zsh) syntax. If he says he is on Windows, switch to PowerShell.
- With a shell on his computer, run there: check python and ffmpeg first, then pip install pillow faster-whisper python-bidi librosa. Otherwise build in the workspace and send the file. The cloud workspace usually cannot download whisper models; transcribe on his machine or ask him for words.json.
- Delivery through the computer bridge: max 20MB per file. A 90s 1080p render at crf 18-19 is about 22MB; re-encode the delivery copy at crf 21-22. If a file is open on Ori's machine and the write is refused, save under a new name instead of waiting.
- Higgsfield: the cloud container cannot reach the Higgsfield CDN. References go up via media_upload_widget; editing inside Higgsfield runs in sandbox_exec as one chained command (about 50s per call).

## Gates before shipping
- Per-shot duration check: fail if a segment is shorter than its slot.
- Numbered contact sheet of the final cut, looked at.
- No text over text, no voice over voice, no card over narration.
- RTL gate passed (`kinetic_text.py gate`), or for scene-rendered titles a full-size frame of every text card checked.
- Every on-screen claim and every name label verified; uncertain identities labelled by project only.
- Brand elements present when required (logo, brand color) in the first and last card.
- Contact sheet from `--preview` looked at before the full render.

## Output
- Final MP4 per format, plus the project folder: brief.md, style.md, words.json and the scripts, so the next version reruns in minutes.
- Close with what came out and one next step.
- Never use em dashes or arrow characters in any output, Hebrew or English.

## Appendix: kinetic_text.py
Write this file verbatim to `tools/kinetic_text.py`.

```python
#!/usr/bin/env python3
"""kinetic_text.py - animated on-screen text for video, no After Effects.

Part of the video-producer skill (Simpla). Python + Pillow draws the text,
FFmpeg lays it over the video. Hebrew (RTL) and English. Windows friendly.

Commands
  transcribe MEDIA  --out words.json [--lang he] [--model medium]
      Word timestamps with faster-whisper (runs locally).
  align words.json lyrics.txt --out aligned.json
      TEXT from your lyrics file, TIMING from whisper. One lyrics line = one on-screen group.
  render VIDEO words.json --out out.mp4 [--style style.json] [--audio song.mp3]
      VIDEO may be a file or "blank:1080x1920:#101010" (needs --audio or --duration).
      Add --preview sheet.png to render only a contact sheet (fast check, no encode).
  gate --font FONT.ttf
      RTL gate: renders "או" and checks the alef lands on the right.
  styles
      Prints the style presets.

words.json: [{"w": "word", "s": 1.20, "e": 1.55, "line": 0}, ...]  ("line" optional)
Requires: pip install pillow faster-whisper python-bidi ; ffmpeg + ffprobe on PATH.
"""
import argparse, bisect, difflib, json, math, os, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

# ---------------------------------------------------------------- styles
PRESETS = {
    "pop":      {"max_words": 4, "size": 0.085, "position": "center"},
    "slide":    {"max_words": 5, "size": 0.075, "position": "lower"},
    "karaoke":  {"max_words": 6, "size": 0.070, "position": "lower"},
    "impact":   {"max_words": 1, "size": 0.170, "position": "center", "in_dur": 0.12},
}
DEFAULTS = {
    "preset": "pop", "font": "", "color": "#FFFFFF", "accent": "#FFD400",
    "dim": 0.40, "stroke": 0.07, "stroke_color": "#000000", "shadow": True,
    "uppercase": False, "max_width": 0.84, "line_spacing": 1.12,
    "in_dur": 0.18, "out_dur": 0.15, "hold": 0.35, "gap_split": 0.7,
}

def load_style(path):
    st = dict(DEFAULTS)
    user = {}
    if path:
        with open(path, encoding="utf-8") as f:
            user = json.load(f)
    st.update(PRESETS.get(user.get("preset", st["preset"]), {}))
    st.update(user)
    return st

HEB = re.compile(r"[\u0590-\u05FF]")
def is_rtl(text):
    return bool(HEB.search(text))

def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def default_font():
    for p in [r"C:\Windows\Fonts\arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/Library/Fonts/Arial Bold.ttf"]:
        if os.path.exists(p):
            return p
    sys.exit("No font found. Pass \"font\" in the style card.")

# ---------------------------------------------------------------- ffmpeg helpers
def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,r_frame_rate:format=duration", "-of", "json", path],
                         capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    s = j["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), float(num) / float(den), s["r_frame_rate"], float(j["format"]["duration"])

def media_duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                          "default=nw=1:nk=1", path], capture_output=True, text=True, check=True).stdout
    return float(out.strip())

# ---------------------------------------------------------------- transcribe / align
def cmd_transcribe(a):
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device="auto", compute_type="auto")
    segs, _ = model.transcribe(a.media, language=a.lang, word_timestamps=True, vad_filter=False)
    words = []
    for i, seg in enumerate(segs):
        for w in seg.words or []:
            t = w.word.strip()
            if t:
                words.append({"w": t, "s": round(w.start, 3), "e": round(w.end, 3), "line": i})
    save_json(words, a.out)
    print(f"{len(words)} words -> {a.out}")

NIQQUD = re.compile(r"[\u0591-\u05C7]")
def norm(t):
    return re.sub(r"[^\w]", "", NIQQUD.sub("", t.lower()))

def align(whisper_words, lyrics_text):
    """Text from lyrics, timing from whisper. Unmatched lyrics words get interpolated times."""
    lyr = []
    for li, line in enumerate(l for l in lyrics_text.splitlines() if l.strip()):
        for w in line.split():
            lyr.append({"w": w, "s": None, "e": None, "line": li})
    A = [norm(w["w"]) for w in whisper_words]
    B = [norm(w["w"]) for w in lyr]
    sm = difflib.SequenceMatcher(None, A, B, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                lyr[j1 + k]["s"] = whisper_words[i1 + k]["s"]
                lyr[j1 + k]["e"] = whisper_words[i1 + k]["e"]
        elif tag == "replace":
            t0, t1 = whisper_words[i1]["s"], whisper_words[i2 - 1]["e"]
            n = j2 - j1
            for k in range(n):
                lyr[j1 + k]["s"] = t0 + (t1 - t0) * k / n
                lyr[j1 + k]["e"] = t0 + (t1 - t0) * (k + 1) / n
    # interpolate the rest (pure inserts)
    known = [i for i, w in enumerate(lyr) if w["s"] is not None]
    if not known:
        sys.exit("No lyrics word matched the transcript. Check language / file.")
    for i, w in enumerate(lyr):
        if w["s"] is None:
            k = bisect.bisect(known, i)
            prev = lyr[known[k - 1]] if k > 0 else None
            nxt = lyr[known[k]] if k < len(known) else None
            t0 = prev["e"] if prev else max(0.0, nxt["s"] - 0.4)
            t1 = nxt["s"] if nxt else t0 + 0.4
            w["s"], w["e"] = t0, max(t0 + 0.05, t1)
    for i in range(1, len(lyr)):                        # keep monotonic
        lyr[i]["s"] = max(lyr[i]["s"], lyr[i - 1]["s"])
        lyr[i]["e"] = max(lyr[i]["e"], lyr[i]["s"] + 0.05)
    for w in lyr:
        w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    matched = sum(1 for t in sm.get_opcodes() if t[0] == "equal" for _ in range(t[2] - t[1]))
    return lyr, matched

def cmd_align(a):
    ww = load_json(a.words)
    with open(a.lyrics, encoding="utf-8") as f:
        out, matched = align(ww, f.read())
    save_json(out, a.out)
    print(f"{len(out)} lyrics words, {matched} matched exactly -> {a.out}")

# ---------------------------------------------------------------- text rendering
class Typesetter:
    def __init__(self, st, px):
        self.st, self.px = st, px
        self.raqm = features.check("raqm") and not st.get("no_raqm")
        eng = ImageFont.Layout.RAQM if self.raqm else ImageFont.Layout.BASIC
        self.font = ImageFont.truetype(st["font"] or default_font(), px, layout_engine=eng)
        self.asc, self.desc = self.font.getmetrics()
        self.sw = max(1, round(px * st["stroke"])) if st["stroke"] else 0
        self.pad = self.sw + (round(px * 0.12) if st["shadow"] else 2)
        self.cache = {}

    def _prep(self, text, rtl):
        if self.st["uppercase"]:
            text = text.upper()
        if rtl and not self.raqm:
            from bidi.algorithm import get_display
            return text, {}, get_display(text)
        return text, ({"direction": "rtl", "language": "he"} if rtl and self.raqm else {}), text

    def width(self, text, rtl):
        _, kw, shown = self._prep(text, rtl)
        b = self.font.getbbox(shown, anchor="ls", stroke_width=self.sw, **kw)
        return b[2] - b[0]

    def word(self, text, rtl, color):
        key = (text, rtl, color)
        if key in self.cache:
            return self.cache[key]
        _, kw, shown = self._prep(text, rtl)
        b = self.font.getbbox(shown, anchor="ls", stroke_width=self.sw, **kw)
        w = b[2] - b[0] + 2 * self.pad
        h = self.asc + self.desc + 2 * self.pad
        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        org = (self.pad - b[0], self.pad + self.asc)
        if self.st["shadow"]:
            sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            off = max(1, round(self.px * 0.04))
            ImageDraw.Draw(sh).text((org[0] + off, org[1] + off), shown, font=self.font, anchor="ls",
                                    fill=(0, 0, 0, 150), stroke_width=self.sw, stroke_fill=(0, 0, 0, 150), **kw)
            img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(self.px * 0.05)))
        ImageDraw.Draw(img).text(org, shown, font=self.font, anchor="ls", fill=hex_rgb(color) + (255,),
                                 stroke_width=self.sw, stroke_fill=hex_rgb(self.st["stroke_color"]) + (255,), **kw)
        self.cache[key] = img
        return img

# ---------------------------------------------------------------- grouping + layout
def make_groups(words, st):
    groups, cur = [], []
    for w in words:
        split = False
        if cur:
            prev = cur[-1]
            if "line" in w and "line" in prev and st["max_words"] > 1:
                split = w["line"] != prev["line"] or len(cur) >= max(st["max_words"], 8)
            else:
                split = len(cur) >= st["max_words"]
            split = split or (w["s"] - prev["e"] > st["gap_split"]) or bool(re.search(r"[.!?]$", prev["w"]))
        if split:
            groups.append(cur); cur = []
        cur.append(w)
    if cur:
        groups.append(cur)
    out = []
    for i, g in enumerate(groups):
        start = g[0]["s"]
        end = g[-1]["e"] + st["hold"]
        if i + 1 < len(groups):
            end = min(end, groups[i + 1][0]["s"] - 0.02) if st["max_words"] > 1 else groups[i + 1][0]["s"] - 0.02
        out.append({"words": g, "start": start, "end": max(end, g[-1]["e"])})
    return out

def layout(group, ts, W, H, st):
    """Positions every word. RTL groups flow right to left."""
    rtl = is_rtl(" ".join(w["w"] for w in group["words"]))
    space = ts.width("n n", False) - 2 * ts.width("n", False)
    maxw = st["max_width"] * W
    lines, cur, curw = [], [], 0
    for w in group["words"]:
        ww = ts.width(w["w"], rtl)
        need = ww if not cur else curw + space + ww
        if cur and need > maxw:
            lines.append((cur, curw)); cur, curw = [], 0; need = ww
        cur.append((w, ww)); curw = need
    lines.append((cur, curw))
    lh = round(ts.px * st["line_spacing"])
    block_h = lh * len(lines)
    vertical = H > W
    pos = st["position"]
    if pos == "upper":
        top = H * (0.14 if vertical else 0.08)
    elif pos == "lower":
        top = H * (0.70 if vertical else 0.86) - block_h       # stays above the reels UI band
    else:
        top = (H - block_h) / 2
    placed = []
    for li, (items, lw) in enumerate(lines):
        base_y = top + li * lh + ts.asc
        x = (W + lw) / 2 if rtl else (W - lw) / 2
        for w, ww in items:
            if rtl:
                x -= ww
                placed.append((w, x, base_y, ww)); x -= space
            else:
                placed.append((w, x, base_y, ww)); x += ww + space
    group["placed"], group["rtl"] = placed, rtl
    group["box"] = (top, top + block_h)

# ---------------------------------------------------------------- animation
def ease_out_back(p, k=1.9):
    p -= 1
    return 1 + (k + 1) * p ** 3 + k * p ** 2

def ease_out_cubic(p):
    return 1 - (1 - p) ** 3

def clamp(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x

def paint(canvas, img, cx, baseline, ts, scale, alpha, y_off, band_top):
    if alpha <= 0.01 or scale <= 0.01:
        return
    if abs(scale - 1) > 0.01:
        img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.BILINEAR)
    if alpha < 0.99:
        a = img.getchannel("A").point(lambda v: int(v * alpha))
        img = img.copy(); img.putalpha(a)
    x = round(cx - img.width / 2)
    y = round(baseline - band_top + y_off - (ts.pad + ts.asc) * scale)
    # clip to canvas
    sx, sy = max(0, -x), max(0, -y)
    if sx or sy or x + img.width > canvas.width or y + img.height > canvas.height:
        img = img.crop((sx, sy, min(img.width, canvas.width - x), min(img.height, canvas.height - y)))
        x, y = x + sx, y + sy
        if img.width <= 0 or img.height <= 0:
            return
    canvas.alpha_composite(img, (x, y))

def draw_frame(t, groups, starts, ts, st, W, band, band_top):
    canvas = Image.new("RGBA", (W, band), (0, 0, 0, 0))
    k = bisect.bisect(starts, t + st["in_dur"])
    preset, drew = st["preset"], False
    for g in groups[max(0, k - 3):k]:
        if t < g["start"] - st["in_dur"] or t > g["end"] + st["out_dur"]:
            continue
        g_alpha = 1 - clamp((t - g["end"]) / st["out_dur"])
        for w, x, base, ww in g["placed"]:
            cx = x + ww / 2
            active = w["s"] <= t < w["e"] + 0.02
            if preset == "karaoke":
                p = clamp((t - g["start"] + st["in_dur"]) / st["in_dur"])
                sung = t >= w["s"]
                img = ts.word(w["w"], g["rtl"], st["accent"] if active else st["color"])
                alpha = p * g_alpha * (1.0 if sung else st["dim"])
                scale = 1.06 if active else 1.0
                paint(canvas, img, cx, base, ts, scale, alpha, 0, band_top)
            else:
                p = clamp((t - w["s"]) / st["in_dur"])
                if p <= 0:
                    continue
                color = st["accent"] if (active and preset != "impact") else st["color"]
                img = ts.word(w["w"], g["rtl"], color)
                if preset == "slide":
                    scale, y_off = 1.0, (1 - ease_out_cubic(p)) * ts.px * 0.45
                else:                                            # pop / impact
                    scale, y_off = 0.55 + 0.45 * ease_out_back(p), 0
                paint(canvas, img, cx, base, ts, scale, min(1, p * 2) * g_alpha, y_off, band_top)
            drew = True
    return canvas, drew

# ---------------------------------------------------------------- render
def prepare(a):
    st = load_style(a.style)
    if a.font:
        st["font"] = a.font
    if a.preset:
        st.update(PRESETS[a.preset]); st["preset"] = a.preset
    if a.no_raqm:
        st["no_raqm"] = True
    if a.video.startswith("blank:"):
        _, size, color = (a.video.split(":") + ["#000000"])[:3]
        W, H = map(int, size.lower().split("x"))
        fps, fps_s = 30.0, "30"
        dur = a.duration or (media_duration(a.audio) if a.audio else None)
        if not dur:
            sys.exit("blank video needs --audio or --duration")
        src = ["-f", "lavfi", "-i", f"color=c={color}:s={W}x{H}:r=30:d={dur}"]
    else:
        W, H, fps, fps_s, dur = probe(a.video)
        src = ["-i", a.video]
    ts = Typesetter(st, round(st["size"] * min(W, H)))
    groups = make_groups(load_json(a.words), st)
    for g in groups:
        layout(g, ts, W, H, st)
    # only a horizontal band of the frame carries text: pipe just that band (5-10x less data)
    margin = ts.px * 0.9
    top = max(0, int(min(g["box"][0] for g in groups) - margin))
    bot = min(H, int(max(g["box"][1] for g in groups) + margin))
    top -= top % 2; band = (bot - top) + (bot - top) % 2
    return st, ts, groups, W, H, fps, fps_s, dur, src, top, band

def cmd_render(a):
    st, ts, groups, W, H, fps, fps_s, dur, src, top, band = prepare(a)
    starts = [g["start"] for g in groups]
    print(f"{len(groups)} groups | {W}x{H} @ {fps:.3f} | band y={top} h={band} | "
          f"{'raqm' if ts.raqm else 'basic+bidi'} layout")
    if a.preview:
        return contact_sheet(a, groups, starts, ts, st, W, H, top, band)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-stats", *src,
           "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{band}", "-r", fps_s, "-i", "-"]
    amap = ["-map", "0:a?"]
    if a.audio:
        cmd += ["-i", a.audio]; amap = ["-map", "2:a"]
    cmd += ["-filter_complex", f"[0:v][1:v]overlay=0:{top}:eof_action=pass,format=yuv420p[v]",
            "-map", "[v]", *amap, "-c:v", "libx264", "-preset", a.x264, "-crf", "18",
            "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", a.out]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    empty = bytes(W * band * 4)
    n = math.ceil(dur * fps)
    for i in range(n):
        frame, drew = draw_frame(i / fps, groups, starts, ts, st, W, band, top)
        proc.stdin.write(frame.tobytes() if drew else empty)
    proc.stdin.close()
    if proc.wait():
        sys.exit("ffmpeg failed")
    print(f"done -> {a.out}")

def grab(video, t, W, H):
    if video.startswith("blank:"):
        c = (video.split(":") + ["#000000"])[2]
        return Image.new("RGBA", (W, H), hex_rgb(c) + (255,))
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1",
                          "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True, check=True).stdout
    return Image.frombytes("RGBA", (W, H), raw)

def contact_sheet(a, groups, starts, ts, st, W, H, top, band):
    """One frame per group, taken as its last word lands (plus a mid-animation frame for the first)."""
    picks = []
    step = max(1, len(groups) // 12)
    for g in groups[::step][:12]:
        picks.append(g["words"][-1]["s"] + st["in_dur"] + 0.05)
    picks = sorted(picks + [groups[0]["words"][0]["s"] + st["in_dur"] * 0.5])
    cols = 4
    th_w = 360; th_h = round(H * th_w / W)
    rows = math.ceil(len(picks) / cols)
    sheet = Image.new("RGB", (cols * th_w, rows * (th_h + 28)), (24, 24, 24))
    d = ImageDraw.Draw(sheet)
    for i, t in enumerate(picks):
        fr = grab(a.video, t, W, H)
        ov, _ = draw_frame(t, groups, starts, ts, st, W, band, top)
        fr.alpha_composite(ov, (0, top))
        th = fr.convert("RGB").resize((th_w, th_h))
        x, y = (i % cols) * th_w, (i // cols) * (th_h + 28)
        sheet.paste(th, (x, y + 28))
        d.text((x + 8, y + 6), f"#{i + 1}  t={t:.2f}s", fill=(230, 230, 230))
    sheet.save(a.preview)
    print(f"contact sheet -> {a.preview}")

# ---------------------------------------------------------------- RTL gate
def rtl_gate(font_path, no_raqm=False):
    st = dict(DEFAULTS, font=font_path, stroke=0, shadow=False, no_raqm=no_raqm)
    ts = Typesetter(st, 200)
    img = ts.word("או", True, "#FFFFFF").getchannel("A")
    W, H = img.size
    px = img.load()
    cols = [any(px[x, y] > 60 for y in range(H)) for x in range(W)]
    runs, x = [], 0
    while x < W:
        if cols[x]:
            s = x
            while x < W and cols[x]:
                x += 1
            runs.append((s, x))
        x += 1
    if len(runs) != 2:
        return False, f"expected 2 glyphs, found {len(runs)}"
    left, right = runs[0][1] - runs[0][0], runs[1][1] - runs[1][0]
    ok = right > left
    return ok, f"left glyph {left}px, right glyph {right}px ({'alef on the right' if ok else 'REVERSED'})"

def cmd_gate(a):
    ok, msg = rtl_gate(a.font or default_font(), a.no_raqm)
    print(("PASS " if ok else "FAIL ") + msg)
    sys.exit(0 if ok else 1)

# ---------------------------------------------------------------- io + cli
def load_json(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)

def save_json(o, p):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(o, f, ensure_ascii=False, indent=1)

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("transcribe"); t.add_argument("media"); t.add_argument("--out", default="words.json")
    t.add_argument("--lang", default=None); t.add_argument("--model", default="medium")
    al = sub.add_parser("align"); al.add_argument("words"); al.add_argument("lyrics")
    al.add_argument("--out", default="aligned.json")
    r = sub.add_parser("render"); r.add_argument("video"); r.add_argument("words")
    r.add_argument("--out", default="out.mp4"); r.add_argument("--style"); r.add_argument("--preset", choices=PRESETS)
    r.add_argument("--font"); r.add_argument("--audio"); r.add_argument("--duration", type=float)
    r.add_argument("--preview"); r.add_argument("--x264", default="medium"); r.add_argument("--no-raqm", action="store_true")
    g = sub.add_parser("gate"); g.add_argument("--font"); g.add_argument("--no-raqm", action="store_true")
    sub.add_parser("styles")
    a = ap.parse_args()
    if a.cmd == "styles":
        print(json.dumps({"defaults": DEFAULTS, "presets": PRESETS}, indent=1)); return
    {"transcribe": cmd_transcribe, "align": cmd_align, "render": cmd_render, "gate": cmd_gate}[a.cmd](a)

if __name__ == "__main__":
    main()
```