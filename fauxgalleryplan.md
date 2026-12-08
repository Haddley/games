# fauxgallery.html — Implementation Plan

**Fauxgallery** — draw it badly, title it beautifully. Everyone is handed a nonsense prompt and
draws it on their phone. Then each drawing is hung on the TV wall in turn, and every other player
writes a **plausible title** for it. The room votes for the title it believes is real. You score
for spotting the real prompt **and** for every player your lie fooled — and, uniquely, the artist
scores too, because a drawing that invites lies is a good drawing.

Mechanic lineage: the bluff-caption drawing format (*Drawful* lineage). The name, the prompt bank,
the gallery conceit and every word on screen are ours.

Architecture is `glossary.html`'s, which is the current house template: single self-contained HTML,
PeerJS P2P, host-authoritative, every convention from the start. The **drawing surface is lifted
from `brokenpencil.html`** — the same `CV_W/CV_H` normalised stroke format, `PENS`, `sanitizeStrokes`
and `drawStrokes`, because it already survives phone rotation, retina scaling and P2P payload caps.

---

## What's new here

| | brokenpencil | fibbers | fauxgallery |
|---|---|---|---|
| Art input | draws, then chains | none | **draws, then the room lies about it** |
| Lie input | none | text prompt | **text, about a picture** |
| Scoring | chain votes | truth + fooled | **truth + fooled, split between liar and artist** |
| Round shape | one chain, many steps | many prompts, one pass | **one draw, then one exhibit per player** |

Two things make this more than "Drawful with a different font":

1. **The artist is paid for confusion.** Every vote a fake title attracts pays its author 60 and the
   artist 40. Drawing something *precise* is punished; drawing something that could mean three
   things is the skill. That is the game's actual thesis and it is on the reveal screen as two
   numbers so players can see it happening.
2. **The gallery conceit gives the vote a reason to exist.** Each prompt is shown as a deadpan
   museum catalogue entry — *Catalogue No. 44: untitled (a bear in a lift)*, 1998, biro on napkin —
   so the fake titles are competing with a real title that is *already* stupid. The room is voting
   on which absurdity is the authentic one, which is a better question than "which is funniest".

---

## Message protocol

| Sender | Message | Purpose |
|---|---|---|
| Guest→Host | `{type:'join', name, avatar, cid, build}` | Enter lobby |
| Guest→Host | `{type:'join_viewer'}` | TV mode |
| Guest→Host | `{type:'hb'}` | Presence |
| Guest→Host | `{type:'draw', round, strokes}` | Your artwork, once |
| Guest→Host | `{type:'title', exhibit, text}` | Your fake title for exhibit *i* |
| Guest→Host | `{type:'vote', exhibit, key}` | Your vote in exhibit *i* |
| Guest→Host | `{type:'ctl', action, …}` | `start` / `next` / `again` / `set` |
| Host→Guest | `{type:'lobby' …}` / `{type:'assigned', avatar}` | Lobby + seat face |
| Host→Guest | `{type:'draw_phase', round, prompt, cat, seconds, total, index}` | What to draw |
| Host→Guest | `{type:'draw_ack'}` | Art locked in |
| Host→Guest | `{type:'title_phase', exhibit, strokes, total, index, seconds}` | Someone's art, caption it |
| Host→Host | `{type:'title_ack'}` | Caption locked in |
| Host→Guest | `{type:'vote_phase', exhibit, strokes, entries, myKey, total, index, seconds}` | The wall |
| Host→Guest | `{type:'vote_ack', key}` | Vote locked |
| Host→Guest | `{type:'reveal', exhibit, strokes, truth, entries, winner, standings, isLast, my}` | Votes, authors, plaque |
| Host→Guest | `{type:'podium', standings, awards}` | Final |
| Host→Viewer | `viewer_lobby / viewer_draw / viewer_title / viewer_vote / viewer_reveal / viewer_podium` | The show |

Untrusted input is clamped exactly as in `brokenpencil`: `sanitizeStrokes` (≤220 strokes, ≤4200
points, integer pen index, coordinates clamped to `CV_W/CV_H`), titles ≤60 chars.

---

## Game flow

1. **Lobby** — QR + code, faces, captain drives. Settings: rounds (1 or 2), nothing else. Min 3.
2. **DRAW (110 s)** — each player gets a nonsense prompt and a canvas. Nobody can see anyone else's
   art. Early-end when every drawing is in. A player who submits nothing gets an "empty frame"
   exhibit (a blank canvas reads as intentional when it is framed, which is the joke).
3. **EXHIBIT LOOP** — for each player, in shuffled order:
   - **TITLE (35 s)** — the drawing is hung on the wall, artist hidden. Everyone *except* the artist
     writes a fake title. Early-end when all are in.
   - **VOTE (20 s)** — titles shuffled plus the real catalogue entry as one more entry; the artist
     does not vote on their own exhibit. Early-end when all eligible votes are in.
   - **REVEAL (~6 s)** — least-voted lies first, truth last; the winning plaque slides into the
     frame, authors and payouts print, then the next exhibit.
4. After the last exhibit → **Podium**: **Artist of Chaos** (most votes on lies for their art),
   **Truth Hound** (most real entries found), **Silver Tongue** (most fools). Round 2 (optional)
   redraws with fresh prompts.

### Scoring — pure functions, unit-tested

```js
truthPoints()                      = 100                  // you voted the real entry
liePoints(votes)                   = 60 * votes           // caption author, per fool
artistPoints(votes)                = 40 * votes           // the artist, per fool
// nobody voted for your lie: 0, not 10 — see below
```

`fibbers` floors a fooled lie at 10 points. Here the floor is wrong and is deliberately **not**
adopted: with one author per caption, a floor would pay 10 for every ignored lie and reward volume
over wit. Zero votes earns zero. This is written down because it is a real divergence from the
engine this game borrows.

---

## Content

~40 nonsense prompts, curated for **drawability with a fat marker in 110 seconds**: one subject, one
impossible verb, no background. Each carries a fake catalogue label so the TV can hang it properly:

```
{ p:'a bear in a lift', cat:'Catalogue No. 44', date:'1998', med:'biro on napkin' }
{ p:'a piano falling in love', cat:'Catalogue No. 7',  date:'1971', med:'crayon on receipt' }
```

Prompts avoid proper nouns, text-in-image and anything that needs a backstory to draw.

---

## Rendering notes

- **Look: a cheap municipal gallery, after hours.** Deep green-grey wall, one warm work-light, gold
  frames slightly out of true, felt rope, a laminated "NO PHOTOGRAPHY" notice, and numbered wall
  labels set in the least pretentious possible sans. The drawing itself is the only bright thing on
  screen — white paper in a heavy frame.
- Plaques are **brass and physical**: least-voted lies stack first, the real entry lands last as a
  gold plaque with a two-note clunk (`sPlaque`).
- Achieved with CSS only — wall gradients, hairline cracks, `box-shadow` frames, a per-exhibit
  rotation. No image assets, matching `glossary`'s approach.
- Phone: the canvas is the hero, toolbar underneath, "Hang it" full-width. Strokes are never
  re-rendered mid-draw (progress goes to the TV only, never to phones).
- Ambient scene `mountScene('art')` — pencils and brushes along the bottom of the TV. There is no
  `gallery` scene and adding one would be shared-asset work for one game.

## Verification

1. `?mode=tvsimulation&players=5` and `?mode=playersimulation&players=4` to the podium, including
   the "artist does not vote on their own exhibit" rule and a mid-game player loss.
2. `unit/fauxgallery.test.js` — `sanitizeStrokes` clamps (bad pen index, out-of-range coords, stroke
   and point caps), `truthPoints/liePoints/artistPoints`, that no prompt repeats, that every prompt
   is ≤48 chars and has a catalogue label, and that the `?v=` token matches `scripts/shared-token.json`.
3. `tests/fauxgallery.e2e.spec.js` — TV-first over real P2P: both players draw, both exhibits run
   title→vote→reveal, the artist is hidden during TITLE, the artist has no vote for their own
   exhibit, dots/payouts appear at reveal, podium reached; plus the simulation.
4. `tests/games.js` + `tests/smoke.e2e.spec.js` entries; launcher card in `index.html`.
5. **Include the `?v=` cache-busting token from the start**, then re-run `node scripts/stamp-shared-token.js`
   if any shared script changed.

---

## What the build changed, and what it got wrong

Written after the prototype, because three of these were found by playing it rather than by
planning it.

1. **The casing tell (found in playtest, fixed).** The prompt bank is lower case because the
   drawer is told *a cow on a trampoline*. On the vote wall that made the real entry the only
   lower-case line among capitalised lies — you could read the answer off the board. The
   catalogue title is now capitalised for display on the wall *and* at the reveal (so the casing
   does not change mid-game), and `unit/fauxgallery.test.js` asserts both places use it.
2. **`sanitizeStrokes` clamped both axes to `CV_W`.** That is `brokenpencil`'s code, lifted
   verbatim — and it lets a y coordinate sit 250 units below the paper. Fauxgallery clamps x to
   `CV_W` and y to `CV_H`. `brokenpencil.html` still has the original bug; it is invisible in
   play (the painter just draws outside the sheet) so it was left alone rather than silently
   changed under a game that is not being worked on.
3. **The repo's own audit caught a missing rekey.** `unit/presence.test.js` reads every game for
   state keyed by a player id and fails any game that has no `hostRekeyPlayer` covering it. It
   failed on `H.draws`, correctly: a phone that refreshes mid-game would have lost its prompt and
   artwork while its exhibit stayed in the running order. `hostRekeyPlayer` now rewrites
   `H.prompts`, `H.draws`, `H.order` and `H.keys[].author`.
4. **The vote floor from `fibbers` was not adopted.** Documented above; with one author per
   caption a floor pays for volume, which is the opposite of the design.
5. **A "SOLD" dot at the podium was planned and dropped.** The podium shows standings and awards,
   no frame, so the dot had nowhere honest to go. The artist award carries that idea instead.

## Verification results

- `node --test unit/*.test.js` — **331 pass**, including the 23 new fauxgallery cases.
- `tests/fauxgallery.e2e.spec.js` — 2 pass over real PeerJS: three phones draw (real pointer
  drags, and the host is asserted to have received stroke data), every exhibit runs
  title→vote→reveal, the prompt is asserted absent from the TV *and* from every phone while
  titles are being invented, the artist is asserted to have no title box and no vote buttons, and
  the payouts are checked against the room total.
- `tests/smoke.e2e.spec.js` — 33 pass (28 games).
- `tests/home-screen-contract.e2e.spec.js` — 56 pass. It needed a `hostBtn` hook in
  `tests/games.js`, because this game's TV button is themed ("Host the gallery on this TV").
- `tests/share-room`, `tests/lobby-rejoin`, `tests/phone-host-room` — all pass with the new game
  in the table.
- Layout measured at 1920×1080, 1366×768 and 1280×720: no overflow, drawing ≥ 550 px wide.
- Both `?mode=tvsimulation` and `?mode=playersimulation` reach the podium with no console errors,
  and a 2-round game plays 2 × (one exhibit per player) before the podium.
