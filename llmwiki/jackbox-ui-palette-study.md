# Jackbox UI study — measured, not seen

**What this is.** 36 UI screenshots from 12 Jackbox titles on Steam, downloaded to
`refs/jackbox/` (gitignored, local only) and measured with `scripts/image-palette.js`. Only the
*numbers* live here. No image is committed, redistributed or reproduced: they are reference
material for private analysis, and this study is deliberately a table of statistics rather than a
copy of anybody's art.

**Why measured rather than described.** The session that wrote this declares text-only input, so
it cannot see them. Every figure below comes from decoding the pixels: mean luminance, and the
dominant colour's share of the frame and its saturation.

## The aggregate — the recipe

Across all 36 shots:

| measure | value |
|---|---|
| mean luminance | **111.6 / 255** (median 111, range 17–221) |
| the dominant colour's share of the frame | **21.7%** |
| the dominant colour's saturation | **0.50** |

Compare our games, same method (`scripts/measure-screen.js`):

| game | mean luminance | dominant share | dominant saturation |
|---|---|---|---|
| letterstorm | 17 | 14.5% | 0.80 (but at lightness 6%) |
| fibbers | 28 | 43% | 0.64 |
| bigmouth | 33 | 60% | 0.50 |
| glossary | 38 | 63% | 0.48 |
| fauxgallery | 108 | 13% | 0.04 |
| chorewars | 222 | 17% | 0.20 |

**The finding.** Our saturation figures look respectable — and that is the trap. A colour can be
saturated and still read as "dark dashboard", because saturation is measured on the *hue spread*,
not the brightness: our dominant purples sit at luminance 27–45 out of 255. Theirs sit at 90–150.
The gap is not hue, it is **light**.

## Per title (mean of that title's three shots)

| title | mean lum | dominant share | dominant sat | brightest field |
|---|---|---|---|---|
| Party Pack 1 | 52 | 19.6% | 0.29 | `#131514` |
| Drawful 2 | **217** | 13.9% | 0.00 | `#ebecec` (paper) |
| Fibbage XL | 62 | 39.2% | 0.59 | `#444c53` |
| Party Pack 4 | 110 | 39.2% | 0.55 | **`#fdc50c`** (yellow) |
| Party Pack 6 | 43 | 21.6% | 0.24 | `#3c2054` (violet) |
| Quiplash 2 InterLASHional | 104 | 15.3% | 0.63 | `#445429` (olive) |
| Party Pack 7 | 74 | 6.4% | 0.71 | `#c2cbff` (pale lavender) |
| Party Pack 8 | **185** | 20.6% | 0.79 | **`#fee33b`** (acid yellow) |
| Party Pack Starter | 58 | 6.0% | 0.68 | `#c2cbff` |
| Party Pack 9 | **145** | 21.7% | 0.71 | **`#ff9481`** (coral) |
| Party Pack 10 | 126 | 25.0% | 0.41 | `#ececec` |
| Naughty Pack | **163** | 31.4% | 0.18 | `#ffffff` |

Two families show up: **loud** frames (PP8, PP9, Naughty, Drawful — luminance 145–217 with one
saturated field at a fifth of the picture) and **dim** frames (PP1, PP6, Starter — luminance
43–58). So "Jackbox is bright" is false; "Jackbox is never *washed out*" is what holds. Even the
dim frames put a definite colour at 20%+ of the frame; ours put a near-black at 60%.

## The concrete target for our games

Derived from the table, and safe to implement:

1. **Dominant field luminance 90–150** (we are at 27–45 on the dark games). One field, one hue,
   roughly a fifth of the frame.
2. **Keep saturation ≥ 0.5** on that field — we already have the hue, we need the light.
3. **One acid accent at 4–8%** of frame: their brightest fields are yellow `#fdc50c`, acid yellow
   `#fee33b`, coral `#ff9481`, pale lavender `#c2cbff`.
4. **Do not touch the deliberately light games.** `chorewars` (222, paper) and `fauxgallery` (108,
   gallery wall) are already inside the reference range; their problem was never the ground.

`scripts/vibrancy.js` implements 1–3 per game from that game's own accent hues. It is **not
applied** — that is the first job for a session that can see, because a generator that picks field
colours from accent hexes can still choose a bad one.

## What is still unknown, and needs eyes

- **Which of the 36 shots are menus and which are in-game.** Nothing in the bytes says. Knowing
  which are lobby/menu screens matters, because that is what our launcher should resemble.
- **How the type behaves.** All we can measure is luminance; nothing here says whether a title is
  fat-and-arched or thin-and-condensed.
- **What the composition actually does.** The 4×3 luminance map in `image-palette.js` gives a
  rough sense (bright band top vs bright centre) but not layout.

`refs/jackbox/manifest.tsv` records, for every file: appid, title, filename and the Steam URL it
came from — so the next session can open them by name instead of by number.
