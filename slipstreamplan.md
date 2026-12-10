# slipstream.html — Implementation Plan

**Slipstream** — a top-down kart racer for phones and a TV. Four to six karts, three short tracks,
one cup. Your face is your kart: the shared token pool drives it, so the animal you picked on the
launcher is the thing sliding into a wall on the TV.

Lineage: the kart-racer genre (Micro Machines' top-down view, Mario Kart's items and drift). No
SuperTuxKart art, code or name is used or copied — same rule as every homage in this repo.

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
- **Kart** is `{x, y, h, v, drift, boostT}` in world units. Physics is a pure function
  (`stepKart`) — that is what makes the genre testable without a browser.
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

## Verification

1. `unit/slipstream.test.js` — `stepKart` (acceleration, drag, top speed, reverse-less braking,
  steering scaled by speed, off-track penalty, drift charge and release), the track distance
  helper (a point on the centreline is 0 away, a point outside is > half-width), lap logic
  (ordered checkpoints; a reverse crossing does not count), and `pointsFor`.
2. `?mode=tvsimulation` — bots drive three tracks to a podium; assert laps counted, karts never
  stuck (progress keeps increasing), no console errors.
3. `tests/slipstream.e2e.spec.js` — TV-first over real P2P: countdown, race starts, a phone's
  `gas` input measurably raises its speed, the TV receives 20 Hz state, results are classified.
4. Registration: launcher card, `tests/games.js`, smoke, contrast, `demo.html`.
