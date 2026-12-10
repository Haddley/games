# slipstream.html — Implementation Plan

**Slipstream** — a top-down kart racer for phones and a TV. Four to six karts, three short tracks,
one cup. Your face is your kart: the shared token pool drives it, so the animal you picked on the
launcher is the thing sliding into a wall on the TV.

Lineage: the kart-racer genre (Micro Machines' top-down view, Mario Kart's items and drift), with
**SuperTuxKart as the tuning basis** — see the section at the bottom for exactly how far that goes and
where the line is.

**Why top-down and not 3D**, written down because it is the whole shape of the thing: this repo has
no build step and one self-contained HTML file per game. Real 3D means hand-written WebGL, where I
would be authoring geometry and lighting I cannot see, for a genre whose entire quality is `feel`.
Top-down on a canvas is the version whose correctness I can measure (lap times, off-track penalties,
netcode tick rates) and whose look follows the house poster language.

---

## The three phases, as one build

| phase | what it delivers | verified by |
|---|---|---|
| **0 · drive** | one kart, one track, phone steering, lap timing. The feel test. | `?mode=drive` — a human drives it |
| **1 · race** | 20 Hz inputs from every phone, host-authoritative fixed-step sim, TV state stream at 20 Hz with interpolation | bots race to a full classification with no errors |
| **2 · cup** | three tracks, boost pads and oil, points across races, podium | full simulated cup |

## Architecture

Host-authoritative, fixed 60 Hz step, same "no server" rule as everything else.

- **Track** is a closed centreline: a list of points. Drivable = within `HALF_W` of the nearest
  segment. Off-track costs grip and top speed rather than blocking movement, so a bad line is slow
  rather than terminal.
- **Kart** is `{x, y, h, v, drift, draft, boostT, cls}` in **metres and seconds** (see "Units"
  below). Physics is a pure function (`stepKart`) — that is what makes the genre testable without a
  browser.
- **Laps** use ordered checkpoints and a start line, not a lap timer, so reversing across the line
  cannot farm a lap.
- **Phones** send `{type:'input', seq, steer, gas, boost}` at 20 Hz; the host keeps the latest
  input per kart and steps it. No client prediction on phones (they show state, not a world), and
  the TV interpolates between the last two snapshots, which at 20 Hz and 45–60 s races is plenty.
- **Races are short on purpose** (60 s or 3 laps, whichever first): a family night runs on
  switches, and the interesting moments — a boost out of the last corner — are unchanged.

## Message protocol

| Sender | Message | Purpose |
|---|---|---|
| Guest→Host | `join` / `join_viewer` / `hb` | as everywhere |
| Guest→Host | `{type:'input', seq, steer, gas, boost}` | 20 Hz driving |
| Guest→Host | `{type:'ready'}` | between races |
| Guest→Host | `ctl` | `start` / `next` / `again` |
| Host→Guest | `lobby` / `assigned` | lobby |
| Host→Guest | `{type:'race', track, laps, seconds, countdown, karts}` | race begins |
| Host→Guest | `{type:'tick', you:{lap, pos, speed, drift}, offtrack}` | ~10 Hz personal HUD |
| Host→Guest | `{type:'finished', standings, cup, isLast}` | results |
| Host→Viewer | `viewer_lobby / viewer_race / viewer_state / viewer_results / viewer_podium` | the show |
| Host→Viewer | `{type:'state', t, karts:[…], pads, oils}` | 20 Hz world |

Sanitising: `steer` clamped −1…1, `gas`/`boost` coerced to booleans, `seq` must be an integer;
inputs arriving for a kart not in the race are dropped, as everywhere else.

## Scoring

Per race: `10, 8, 6, 5, 4, 3` by finishing position (karts that do not finish still get their
place). Across the cup: points sum, ties broken by best finish. A DNF is still a place — nobody is
erased for spinning out.

## Units — why the HUD can be trusted

`PPM = 13.6` pixels per metre, so `MAX_V = 25 m/s = 340 px/s = 90 km/h`. Before this change the HUD
printed the raw pixel velocity next to the label "km/h", which meant a kart flat out at the end of a
straight was reported at 340 km/h — a number that is not true of anything. Now `kmhOf()` is the only
way a speed reaches a screen, and the ceiling, the boost peaks (130–146 km/h) and the draft bonus are
all honest.

## The SuperTuxKart basis, and the line

`refs/stk/code` is a shallow clone of `supertuxkart/stk-code` (gitignored, like every other reference
in `refs/`). It is **read, not linked**: nothing from it is copied into this repo and no file of
theirs is redistributed.

The reason, stated plainly because it is not negotiable by good intentions:

- SuperTuxKart's **code is GPLv3**. This repo is **BUSL-1.1**. GPLv3 and BUSL are incompatible, so
  vendoring any of their source — or a derivative of it — would force a relicensing of this whole
  repository. That is a decision for the repo owner, not a side effect of a game.
- SuperTuxKart's **data is a mixture** of GPL, CC-BY-SA, CC-BY and public domain. CC-BY-SA is
  share-alike, so shipping their art would put a share-alike obligation on those files.
- Their track and kart assets are not even in that clone — they ship as a separate ~1 GB download.

So the basis is **structure and numbers, reimplemented**:

| what SuperTuxKart taught | what landed here |
|---|---|
| Model in m/s, not "units": base top speed 25 m/s, difficulty scaling of power and top speed | `PPM`, `MAX_V = 25 m/s`, `kmhOf()` |
| Three kart types (light / medium / heavy) trading **engine power, top speed, turn radius and mass** against each other | `CLASSES` with the same axes and lighter numbers: light turns 18% tighter and gives away 5% top speed, heavy takes 5% more and turns 14% wider |
| A gear curve — pull strongest low down, flattening towards the ceiling — instead of one asymptotic acceleration | `GEAR_INC` / `GEAR_EDGE` with `gearPull()`, normalised so first gear matches the previous feel |
| Nitro that keeps charging past "ready", so a long corner is worth more than a scraped one, and a bigger charge buys more speed *and* more time | `NITRO_MAX` (2.4× the ready charge), `boostFor()` returning an impulse plus a raised ceiling; the two tiers measure 130 km/h and 146 km/h |
| **Slipstream** — a real drafting mechanic with a length, a width, a minimum speed and a fade-out | `draftAhead()` + `DRAFT_*`: 8 m long, 4 m wide, up to +3 m/s, fading over 2 s. The game is named after it and now implements it |
| Item economy (`powerup.xml`: cake, bowling ball, bubblegum, zipper, anchor, switch, swatter) | **not built yet** — the next stage, with our own items, names and art |

Not taken: their 3D engine, their physics integration (Bullet), their models, textures, music, hosts
or names. Our kart is arithmetic and a canvas.

One rule the draft carries, held by tests: **you have to be moving to use someone else's air**, and
the kart must genuinely be ahead of you, in line, and going the same way round. Otherwise "park on
the racing line" would be a strategy.

## Verification

1. `unit/slipstream.test.js` — 23 tests: `stepKart` (acceleration, drag, top speed, reverse-less
  braking, steering scaled by speed, off-track penalty, drift charge and release), units (25 m/s is
  90 km/h), the three classes trading speed for grip, the gear curve never rising with speed, both
  boost tiers (the bigger one must reach a *higher* speed, not merely last longer), the drafting box
  (ahead only, in line only, same way round only, never from a parked kart) and its fade-out, the
  track distance helper, lap logic, and `pointsFor`.
2. `?mode=tvsimulation` — bots drive three tracks to a podium; assert laps counted, karts never
  stuck (progress keeps increasing), no console errors.
3. `tests/slipstream.e2e.spec.js` — TV-first over real P2P: countdown, race starts, a phone's
  `gas` input measurably raises its speed, the TV receives 20 Hz state, results are classified.
4. Registration: launcher card, `tests/games.js`, smoke, contrast, `demo.html`.
