# Building out the 40 gaps — what is actually buildable, and in what order

The 40 gaps are in `gap-analysis.md`. This is the plan for closing the closable ones, written
before any of it is built, because "build out all of these" spans three very different kinds of
work and only one of them is mine to do.

No Jackbox artwork, sound or footage is copied, used, or downloaded. Two reasons, both in the
conversation: it is their copyright, and this agent cannot see images at all (the harness refuses
image input to the model it runs). What a reference *can* do is be **measured** — see
`scripts/image-palette.js`, which derives palette, luminance and layout weights from a picture
you keep locally in `refs/` (gitignored). Numbers transfer to CSS; pixels do not.

## The three kinds

**A. Buildable here, by me, alone** — 21 gaps.
**B. Buildable but wants your ear** — 7 gaps (content needs jokes and a family's register).
**C. Not buildable from here at all** — 12 gaps (art, voice, servers, native apps, payments).

## Stage 1 — platform wins that touch every game (the first slice)

| # | gap | what it looks like |
|---|---|---|
| 33 | text scaling | ✅ **done** — `Aa` in the control strip scales root type ~18%, remembered across games; vmin TV type deliberately does not move |
| 35 | calm mode | ✅ **done** — `🧘` kills animation, transitions and flashing, and flips `REDUCED` live so game code (particles, confetti) obeys immediately |
| 24 | version skew | ✅ **done, differently than planned** — the cache token now derives from the *content digest*, not the git sha, which closes a real hole: stamping twice before a commit used to change the digest while leaving the token identical, so browsers kept the old script while the guard stayed green |
| 26 | session durability | **next** — persist `H` to localStorage on each phase change and resume a host who reloads the tab. This is the single biggest gap a family feels, and it needs no server |
| 32 | colour-vision | **next** — extend the contrast audit with a deuteranopia/protanopia simulation and a ΔE check between the two most-used colours per game |
| 36 | how-to-play | **next** — a shared 3-step overlay per game (29 × ~40 words of content) |
| 28/29 | write-in moderation | **next** — a profanity filter (word list, tuned by you) plus a host veto on an answer before it reveals; family-filter prompt gating |

## Stage 2 — content volume (the gap you feel at the table)

| # | gap | plan |
|---|---|---|
| 10 | prompt volume | ×3–4 the banks: `fauxgallery` 40 → 150, `bigmouth` 57 → 200, `fibbers` 81 → 250, `splitsville` 40 → 140, `glossary` → 120 words. This is writing, not engineering, and it is the cheapest real improvement in the whole list |
| 12 | pack curation | an "Evening" concept: 5 games that complement each other, chosen for a night, not a shelf |
| 13 | expansion path | prompts move into `data/*.json` so content can grow without touching game code |

## Stage 3 — room mechanics

| # | gap | plan |
|---|---|---|
| 23 | deliberate device switch | a "move me to this phone" flow using the existing cid-based seat recovery |
| 25 | lag awareness | measure RTT in the heartbeat, show it, and extend generous timers by measured latency |
| 37 | pause/abort | captain's "abandon the round with results" and a real pause |
| 38 | late joiners | reserve a seat for "in for the next round" instead of waiting for a lobby |

## Not buildable from here (and honest about why)

| # | gap | why not |
|---|---|---|
| 1–9 | art, voice, music, writing staff, type, theatre, backdrops | needs an artist, a voice actor and a composer. Our answer is a different coherent style, not a worse copy of theirs |
| 15–19 | hosted servers, relay infra, audience mode, streaming, native apps | infrastructure and store distribution. P2P is a deliberate trade: nothing leaves the room |
| 20–21 | accounts, history | would need a database and a privacy posture this project does not want |
| 27 | offline/LAN | the broker is the cost of no-server |
| 31 | rating posture | a legal/marketing task, not a code one |
| 34 | screen-reader paths for drawing | canvas art has no honest audio equivalent; partial semantics are the limit |
| 39–40 | telemetry, commercial scaffolding | would need a backend, and would break "nothing leaves the room" |

## The order I would argue for

1. **Session durability (26)** — a host who refreshes loses the evening today.
2. **Prompt volume (10)** — the thing a family notices on game night three.
3. **Moderation (28/29)** — this is a game for children as well as adults.
4. **Late joiners (38)** — the person who arrives ten minutes late.
5. Everything else as it fits.

Stage 1's first row is done and verified. The plan is deliberately not a promise to do all 40:
seven of them are other people's jobs, and one category of them would make this repo worse.
