# chorewars.html — Implementation Plan

**Chorewars** — one family, one day, one house that is winning. The room shares **a single
clock** instead of competing: every chore the family finishes pushes the clock forward, every
botch drags it back, and at six o'clock the day ends wherever it ends. Nobody beats anybody.
The verdict is about all of you.

Mechanic lineage: co-operative score against a target (*Devils and the Details* lineage). The
name, the chores, the manual and every word on screen are ours.

**Research note, stated honestly.** Searching for the lineage turned up marketing pages and a
fandom stub; the actual ruleset is not documented publicly in any detail, and I did not watch
video. So this game is designed from the *mechanic* (shared score, chores with dependencies, a
clock as pressure) rather than copied from a ruleset I could not read. What is borrowed: the
co-op shape. What is invented here: the manual, the clock arithmetic, the three chores.

Architecture is the house template (`fauxgallery`/`glossary`): a single self-contained HTML,
PeerJS P2P, host-authoritative, every convention adopted from the start.

---

## The one thing this game must prove

Every other game in this repo is competitive. The engine here is **one shared number**, so the
design question is not "who wins" but "what makes a room yell at the same screen together". The
answer is an **information gap you have to talk across**:

> One player holds the MANUAL. Their partner holds the MACHINE. Neither screen is the whole
> picture, and neither can act alone.

That is the comedy engine, and it is why the talk is not optional: the manual says *"the thing
you'd use on a window"*, and the machine is four blank-ish tools. The only route from A to B is
a sentence.

## Table of what changes vs the house template

| | fauxgallery | chorewars |
|---|---|---|
| Score | per player, summed | **one shared clock** |
| Failure | someone else scores | **the room loses minutes together** |
| Roles | everyone does the same thing | **manual-holder vs machine-operator** |
| Phase shape | draw → exhibit × N | planner → concurrent chores → hourly → repeat |

---

## Message protocol

| Sender | Message | Purpose |
|---|---|---|
| Guest→Host | `{type:'join', name, avatar, cid, build}` | Enter lobby |
| Guest→Host | `{type:'join_viewer'}` | TV mode |
| Guest→Host | `{type:'hb'}` | Presence |
| Guest→Host | `{type:'pledge', chore}` | "I'll take that chore" in the planner |
| Guest→Host | `{type:'press', i}` | relay: a button press |
| Guest→Host | `{type:'bin', i}` | sort: which bin |
| Guest→Host | `{type:'hold', on}` | hold: finger down / up |
| Guest→Host | `{type:'ctl', action}` | `start` / `send` / `again` |
| Host→Guest | `{type:'lobby'}` / `{type:'assigned', avatar}` | Lobby + seat face |
| Host→Guest | `{type:'planner', chores, seconds, mine, hours}` | The hour's list |
| Host→Guest | `{type:'chore_begin', …}` | Role-specific start (see below) |
| Host→Guest | `{type:'chore_tick', …}` | Progress / feedback |
| Host→Guest | `{type:'chore_end', ok, delta}` | How that chore went, for you |
| Host→Guest | `{type:'hourly', chores, clock, hours}` | The hour's books |
| Host→Guest | `{type:'verdict', clock, rank, awards}` | Final |
| Host→Viewer | `viewer_lobby / viewer_planner / viewer_chore / viewer_hourly / viewer_verdict` | The show |

Untrusted input is clamped as everywhere else: seconds bounded, indices range-checked against
the current chore, and a press arriving for a chore you are not on is ignored rather than
scored.

## Game flow

1. **Lobby** — QR + code, faces, captain drives.
2. **PLANNER (25 s)** — the hour's chore list. Each chore needs one or two people; players tap
   a chore to volunteer; the captain presses *Send them in* and unfilled slots are auto-filled.
   Nobody is left out: if there are more players than slots, the spare players are **Backup**,
   and backups can tap to *cheer* (worth small time bonuses, and it keeps idle hands busy).
3. **CHORES (75 s, all concurrent)** — every chore runs at once with its own mini-game:
   - **THE RELAY** (2 players) — A holds the manual (a 4-step instruction list naming tools by
     *description*), B holds the machine (four tools, each with a picture). A talks, B presses,
     in order. A wrong press costs 15 minutes and rattles the machine.
   - **THE BINS** (1 player) — eight items arrive one at a time; tap one of three bins. Earning
     and losing minutes per item, and the last two items are always the ones where the answer is
     a joke.
   - **THE HOLD** (2 players) — both must hold their button *together* for four seconds; if
     either lets go, it resets. Nothing but nerve, and it makes two people count out loud.
4. **HOURLY (~8 s)** — the hour's books: each chore's delta, the mistakes, the clock moving.
   Three hours: morning, afternoon, evening.
5. **VERDICT** — the clock's final reading against six o'clock, one of five verdicts, and
   per-person awards that are about cooperation (Wrong End of the Manual, Best Nagger, The Only
   Adult).

### Scoring — pure functions, unit-tested

```js
CLOCK_START  = 8 * 60      // 08:00
CLOCK_TARGET = 18 * 60      // 18:00, six o'clock
// chore values
relay:  +120 on completion, −15 per wrong press
bins:   +15 per correct,    −20 per wrong
hold:   +80 on completion,  −25 per reset
backup cheer: +6 each (capped at +30/hour)
```

The clock can move **backwards** — that is the joke and the pressure. It never ends the day
early: at six o'clock the day simply runs out, which is how real days work.

Verdicts: `< 13:00` **Evicted**, `< 16:00` **Survived the Day**, `< 18:00` **Family of the
Year**, `>= 18:00` **Suspiciously Functional** (plus a "nobody did anything" edge case).

## Content

- ~40 tool descriptions for the manual (`the thing you'd use on a window`, `what Dad calls
  "the good scissors"`) paired with an icon for the machine, so the mapping is a conversation
  rather than a riddle nobody can solve.
- ~60 items for the bins across three absurd categories (`Recycling`, `Sins`, `Dad's Drawer`),
  including the ones where the joke is that they belong in two of them.
- Chore names with a household voice: `The Relay` / `Sorting the Drawer of Shame` / `The
  Standoff`. The TV names the hour (`Morning`, `The Long Afternoon`, `Evening, Somehow`).

## Rendering notes

- **Look: a cutaway doll's house, mid-collapse.** Wonky wallpaper stripes, sticky-taped
  furniture, a hall clock whose hands are visibly bent, and a to-do list in biro with three
  items crossed out and one scribbled over. The clock is the hero element and it is always on
  the TV.
- The clock reads as a real clock face (`08:47`), never as a number, so the room feels the day
  passing rather than reading a score.
- Progress is per chore, not per player: no individual tallies anywhere, on purpose.
- `mountScene('art')`? No — a bespoke CSS house: gradients for wallpaper, `box-shadow` for
  furniture. No new assets.

## Verification

1. Both simulations (`?mode=tvsimulation`, `?mode=playersimulation`) to a verdict, including a
   run that FAILS (bots are configured to sometimes lose, and there is a forced-loss switch).
2. `unit/chorewars.test.js` — the clock arithmetic (every chore type, error penalties, the
   cheer cap, the verdict thresholds at their exact boundaries), the bins' answer key (no item
   appears twice, every item has a valid bin), the manual's tool list (each description is
   unique and maps to exactly one tool).
3. `tests/chorewars.e2e.spec.js` — TV-first over real P2P: three phones play a full hour of all
   three chores, the relay is asserted to be a genuine information gap (A's screen contains the
   instruction and B's does not), a wrong press is asserted to cost minutes, and the shared
   clock is asserted to be the ONLY score (no per-player numbers anywhere in the DOM).
4. Launcher card, `tests/games.js`, `tests/smoke.e2e.spec.js`, `tests/contrast.e2e.spec.js`.
5. Cash-busting token from the start, and `node scripts/stamp-shared-token.js` before the commit.

---

## What the build changed

Written after the prototype, because three of these were found by running it rather than by
planning it.

1. **Six o'clock ends the day, and it is a WIN.** As first written the clock kept climbing past
   18:00 and the verdict read the number, which meant a big family reported *21:40 —
   Suspiciously Functional*. You do not carry on hoovering once the house is done, so reaching
   six stops the day and the verdict becomes "done by 18:02". It also fixed the pacing: a small
   family races the clock for three hours, a big one finishes early, and both are satisfying.
2. **Penalties are capped per chore** (`relay −90`, `bins −80`, `hold −60`). Uncapped, the
   standoff's −25-per-let-go drained the whole day in the first hour — the first prototype
   finished at **00:00, Evicted** — because a chore that keeps slipping is an unbounded cost
   driven by nervous hands. A cap still stings and keeps an hour recoverable, which a co-op game
   has to be.
3. **The hour ends early when every chore is finished.** Nobody should watch a countdown with
   nothing left to do, and a practiced room should be rewarded with time rather than punished by
   a timer it has already beaten.
4. **`canDriveHere()`.** The phone's buttons were gated on `canDrive()`, which reads the
   *viewer's* captain — a phone never has that state, so a guest captain could not start the
   day. Found by the e2e, which is exactly what it is for.
5. **The clock never leaves the phone.** During a chore the phone showed only the countdown;
   the shared clock is the score, so it is on every screen of the day now.

Also worth recording: the seating plan gives every player a job and never more than one person
on Backup. `seatPlan` is a pure function with its own test, because "somebody has nothing to do"
is the failure mode a co-op game cannot survive.
