# Handover: the session that can SEE

Written by a session that could not. Everything below is the state you inherit.

## Why this file exists

The model that built the last stretch declares text-only input, so `read_image` refused every
image — verified against our own screenshot, not assumed. The harness catalog ships a third
entry, **`deepseek-v4-flash-vision-exp`**, which declares `["text", "image"]`. The owner has now
pointed the harness default at it, so a NEW session can look at things.

If you are reading this with vision working: **look first, then judge.** The whole point of the
swap is that the previous session had to infer appearance from numbers.

(Note: this deployment's profile blocks the harness settings filename in shell commands and file
contents, so it is deliberately not written here. The owner already made the change.)

## What is waiting to be looked at

1. **`refs/ref-1 … ref-4`** — four Jackbox UI screenshots the owner supplied, downloaded locally
   and gitignored (they are somebody else's art: measured, never committed, never copied).
2. **Our own screens** — `screenshots/` holds per-game e2e captures. Re-shoot any game with
   `node scripts/measure-screen.js <game>…`, which also writes the PNG it measured to /tmp.

## What is already known about the references (measured, not seen)

| ref | size | mean luminance | dominant field |
|---|---|---|---|
| ref-1 | 640×480 | 45/255 | deep midnight blue `#020a2b`, busy centre-left, dark edges |
| ref-2 | 1920×1080 | **142/255** | **teal `#297269` 14.6%**, acid yellow `#feff9a` 4.5%, lime `#55d355` 3.9% |
| ref-3 | 1200×630 | 85/255 | black + white + **magenta `#ec2ffe`** accent |
| ref-4 | 596×335 | 84/255 | **saturated blue `#23638c` 22.5%** — one flat field |

And ours, same method:

| game | mean luminance | dominant field |
|---|---|---|
| letterstorm | **17/255** | dull purple 14.5% |
| fibbers | 28 | dark violet 43% |
| bigmouth | 33 | dark purple 60% |
| glossary | 38 | brown 63% |
| fauxgallery | 108 | paper white |
| chorewars | 222 | light paper |

**The gap in one sentence:** their frames are a big saturated colour field at 15–25% of the
picture with one acid accent at 3–5%; ours are near-black grounds with low-saturation panels and
thin borders. The owner's words: "more vibrant and less like a normal html site".

## What is built and waiting

- `scripts/vibrancy.js` — generates, per game, a saturated field from that game's OWN accent
  colours (HSL-clamped to lightness ~36, saturation ≥55), an acid accent, and chunky hard-shadow
  controls (3px outlines, 6px hard shadow, uppercase). `--dry` prints the computed field colours
  per game and touches nothing. **Not applied to any game yet** — a measuring session should run
  it, measure, and decide.
- `scripts/measure-screen.js` — renders games at 1280×720, screenshots, then reports mean
  luminance and the top three colours with shares and saturation. Same maths as
  `scripts/image-palette.js`, so our screens and their screenshots are directly comparable.
- `scripts/image-palette.js` — palette + luminance + a 4×3 layout map for any image.
- `llmwiki/inspiration-briefs.md` — the beat structure of each homage and what we already took
  from it.
- `llmwiki/gap-analysis.md` and `buildout-plan.md` — 40 gaps, sorted into buildable / needs-the-
  owner / other people's jobs, with the first slice (large text, calm mode, a real
  cache-busting bug) already shipped.

## The four questions numbers could not answer

These are the ones to look at and settle:

1. **Does the launcher read as a menu?** (`index.html` — stage + rail, commit `7bf41b3`.) Is the
   stage too short at `min-height: 208px`, is the rail cramped at 132×116 tiles?
2. **Is `fauxgallery`'s gallery wall convincing?** Dim green, gold frames, brass plaques — built
   blind from a one-line description.
3. **Plumptrek's tokens after the sprite→emoji swap**: the trundle, and whether a glyph reads at
   television distance the way the sprite did.
4. **`moodgrid.html`** — the token-state reference sheet. Whether `cross` at −9° on a snake or
   turtle looks like leaning rather than toppling, and whether `gutted` drains too far on a dark
   emoji.

## Rules that have not changed

- **No Jackbox art, sound or footage is copied, committed or redistributed.** Reference images in
  `refs/` are measured only and stay gitignored. Structure and palette proportions transfer;
  pixels and wording do not.
- Every game is a single self-contained HTML file; shared behaviour lives in `common.js`,
  `p2p.js`, `fx.js`, `ambient.js`. After any shared edit, re-stamp the cache token with
  `node scripts/stamp-shared-token.js` — it derives the token from the CONTENT digest, so it
  cannot go stale between commits.
- Verify before claiming: `node --test unit/*.test.js`,
  `npx playwright test tests/smoke.e2e.spec.js`,
  `tests/home-screen-contract.e2e.spec.js`, `tests/contrast.e2e.spec.js`,
  `tests/preferences.e2e.spec.js`, `tests/launcher-menu.e2e.spec.js`. The contrast audit is what
  stops a "more vibrant" pass from making text unreadable — run it after every colour change.
- Switch the harness default back when done: the vision model is an `-exp` build and is likely
  the weaker coder, so treat vision sessions as review sessions.
