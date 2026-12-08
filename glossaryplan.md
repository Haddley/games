# glossary.html — Implementation Plan

**Glossary** — invent a word, then invent its life. A made-up word appears; round one everyone
writes its **definition**, round two a **synonym** for the winning definition, round three a
**sentence** using the winning synonym. Each round the room votes for the best, and the winner's
text becomes the raw material for the next round — so the joke compounds instead of restarting.

Mechanic lineage: the dictionary-invention format (*Dictionarium* lineage — public-domain
"Fictionary" territory). The name, the invented words and every word on screen are ours.

Architecture is `splitsville.html`'s, which is now the house template: single self-contained
HTML file, PeerJS P2P, host-authoritative, and **every convention adopted from the start**.

---

## What's different from splitsville

| Feature | splitsville | glossary |
|---|---|---|
| Rounds | repeated fresh prompts | **three linked rounds on one word** |
| Between rounds | nothing carries over | **the winner's text becomes the next prompt** |
| Vote | yes/no, one statement at a time | **one vote against a wall of entries** |
| Scoring engine | inverted (closeness to 50/50) | **vote share** (the `bigmouth` engine) |
| Failure mode | everyone agreeing | **the obvious definition** |

The interesting structure is the **canvas**: round 2 votes on a synonym *for the winning
definition*, round 3 votes on a sentence *using the winning synonym*. That chain is the whole
game — it is what makes the last round funnier than the first, and what stops all three rounds
being the same task.

---

## Message protocol

| Sender | Message | Purpose |
|---|---|---|
| Guest→Host | `{type:'join', name, avatar, cid, build}` | Enter lobby |
| Guest→Host | `{type:'join_viewer'}` | TV mode |
| Guest→Host | `{type:'text', text}` | Your entry for this round |
| Guest→Host | `{type:'vote', key}` | Your vote for one other entry |
| Guest→Host | `{type:'ctl', action, …}` | `start` / `next` / `again` / `set` |
| Host→Guest | `{type:'lobby' …}` / `{type:'assigned', avatar}` | Lobby + seat face |
| Host→Guest | `{type:'write_phase', round, kind, word, context, seconds}` | What to write, and what it builds on |
| Host→Guest | `{type:'text_ack'}` | Locked in |
| Host→Guest | `{type:'vote_phase', round, kind, entries, myKey, seconds}` | The wall (authors are hidden) |
| Host→Guest | `{type:'vote_ack', key}` | Vote locked |
| Host→Guest | `{type:'reveal', round, kind, entries, winner, standings, isLast}` | Votes, authors, and what carries forward |
| Host→Guest | `{type:'podium', standings, awards}` | Final |
| Host→Viewer | `viewer_lobby / viewer_write / viewer_vote / viewer_reveal / viewer_podium` | The show |

---

## Game flow

1. **Lobby** — QR + code; settings rounds are fixed at three (the chain needs all three), so the
   only setting is nothing at all. Captain starts.
2. **WRITE (75 s)** — TV shows the invented word, its pronunciation, and (rounds 2–3) the text it
   must build on. Phones get the same plus a text box.
3. **VOTE (20 s)** — the wall of entries, shuffled, **authors hidden**. One vote each, no
   self-votes. Early-end when every eligible vote is in.
4. **REVEAL (~5 s)** — votes counted, authors shown, the winner's text is what the next round
   builds on.
5. After three rounds → **Podium**: **Neologist** (most points), **Most Believable** (most votes
   across the game), **Chain Reaction** (voted for the eventual winner most often).

### Scoring

`points = round(1000 × votes / votesCast)` — the vote-share engine, per round. A unanimous vote
pays the whole pot; a four-way tie pays a quarter to each. **Pure function, unit-tested.**

### Content

~40 invented words, curated rather than generated so they are all pronounceable and none of them
collides with a real word: `gromble`, `snurge`, `plimpsing`, `fuddlewit`, `scraffle`, … Each is
shown with a phonetic respelling (`GRON-bul`) because half the comedy is people reading it aloud.

---

## Rendering notes

- **Look: a foxed leather dictionary.** Cream paper, oxblood and ink-black, library-card stamps,
  entries set in a serif with a hand-corrected margin. Round 3's sentence is set as a printed
  example in a different weight, so the "real" dictionary voice collides with the invented one.
- The word itself is the hero: huge, letter-spaced, with the respelling underneath.
- Never re-render a phone mid-typing; progress to viewers only; `setHTML`; countdowns by id.
- `mountScene('library')` — one of the existing scene themes, so no new asset work.

## Verification

1. `?mode=tvsimulation&players=5` and `?mode=playersimulation&players=4` to the podium
2. `unit/glossary.test.js` — vote-share maths incl. ties, zero-vote rounds, one voter; and that
   the 40 words are unique and contain no spaces
3. `tests/glossary.e2e.spec.js` — TV-first, all three rounds over real P2P, asserting the chain
   (round 2 builds on round 1's winner, round 3 on round 2's) and that authors are hidden during
   the vote; plus the simulation
4. `tests/games.js` + `tests/smoke.e2e.spec.js` entries, `index.html` card
5. **Include the `?v=` cache-busting token from the start** — last game shipped without it and the
   repo's own guard caught it
