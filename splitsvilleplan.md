# splitsville.html — Implementation Plan

**Splitsville** — the game where you want the room to *disagree*. A statement goes up with a
blank in it; every player fills the blank on their phone; then the room votes **yes or no** on
each version. You score for the vote landing as close to **50/50** as possible — a question
everyone agrees on is worth almost nothing.

Mechanic lineage: filled-in hypothetical with inverted scoring (the *Split the Room* format).
The mechanic is generic and freely reusable; the name, the 40 templates and every word on
screen are ours — same rule as `fibbers` ≠ Fibbage and `bigmouth` ≠ Quiplash.

Architecture is `bigmouth.html`'s, deliberately: single self-contained HTML file, PeerJS P2P
(one host, N guests, optional viewers), host-authoritative state, and **every convention this
repo has settled on in the last few games adopted from the start** rather than retrofitted.

---

## What's different from bigmouth

| Feature | bigmouth | splitsville |
|---|---|---|
| Prompt | Two players share one prompt | **Everyone fills the same blank** |
| Vote | Head-to-head, pick one of two | **Yes or no on a single statement** |
| Voters | Everyone except the two authors | Everyone except **that** author |
| Scoring | Share of a 1000 pot (vote share) | **Inverted: closeness to a 50/50 split** |
| Winning | Funny | **Divisive.** Agreement loses |
| Reveal | Who wrote what | The split bar, and how near it lands to the middle |

The engine is the point: Part 3 of `llmwiki/jackbox-mechanics.md` lists inverted scoring as the
one engine this repo does not have, and this is the cheapest way to add it.

---

## Conventions adopted from the start

Everything learned the hard way in the last few games, applied before the first test:

- `p2p.js` `hostPeer`/`joinPeer` with `ICE_CFG`; `onLost` + `rememberRoom`; `cid: clientId()` on
  join; `claimSeat` for returning devices; `rekeyPlayerId`-style rekey of the game's own keys.
- **Presence, never `conn.on('close')`**: heartbeat, `watchPresence(hostPresenceRecheck)`, and a
  `hostPresenceRecheck` that re-asks "can this phase close?" after a departure.
- **A viewer renders "Connecting…" until it has a snapshot** — never a lobby with a blank code.
  `ui = 'viewer'` once the snapshot lands. (This was bigmouth's viewer-attach bug.)
- **Build handshake**: send `build`, handle `version` → `showStaleBuild`.
- **Shared UI**: `tvLobby`, `mountScene`, `rankByScore`, `shareRoomHTML` in both lobbies,
  `roleSwitchHTML` + `homeCardsHTML` ("This device:"), `roomCodeInputHTML` with
  `data-room-code` hooks, `avatarPicker`, `resolveAvatarChoice`.
- **Faces are per seat**: de-dupe in `hostAddPlayer`, plus the duplicate-id guard, and tell the
  phone which face it got (`assigned`) so a reassignment is durable.
- One audio profile: `ambient.js`.
- Guarded calls into `common.js` (`typeof x === 'function'`), so a stale cached copy degrades
  instead of blanking the page.

---

## Message protocol

| Sender | Message | Purpose |
|---|---|---|
| Guest→Host | `{type:'join', name, avatar, cid, build}` | Enter lobby |
| Guest→Host | `{type:'join_viewer'}` | TV mode |
| Guest→Host | `{type:'fill', text}` | Your fill-in for this round's blank |
| Guest→Host | `{type:'vote', choice}` | `'yes'` or `'no'` on the current statement |
| Guest→Host | `{type:'ctl', action, …}` | `start` / `next` / `again` / `set` |
| Host→Guest | `{type:'lobby', …}` | Lobby sync |
| Host→Guest | `{type:'assigned', avatar}` | The face this seat was given |
| Host→Guest | `{type:'write_phase', template, seconds}` | The blank to fill |
| Host→Guest | `{type:'fill_ack'}` | Locked in |
| Host→Guest | `{type:'vote_phase', statement, index, total, isAuthor, seconds}` | Yes/no on one statement |
| Host→Guest | `{type:'vote_ack', choice}` | Vote locked |
| Host→Guest | `{type:'reveal', statement, author, yes, no, pts, split, index, total, standings, isLast}` | The split |
| Host→Guest | `{type:'podium', standings, awards}` | Final |
| Host→Viewer | `viewer_lobby / viewer_write / viewer_vote / viewer_reveal / viewer_podium` | The show |

---

## Game flow

1. **Lobby** — QR + code, settings (host/👑 Captain): rounds `1 / 2 / 3` (default 2)
2. **WRITE phase (60 s)** — TV shows the template with a big blank and "N of M filled in";
   phones show the template and a text box. Early-end when everyone is in
3. **VOTE phase (12 s per statement)** — each version is put to the room in shuffled order.
   TV: the completed statement, huge, and "X of Y voted". Phones: **YES** and **NO**.
   The author does not vote on their own. Early-advance when every eligible vote is in
4. **REVEAL (~4 s)** — the split bar animates, the counts appear, the points land. A near-50/50
   split gets a **PERFECTLY BALANCED** stamp; a unanimous one gets **THE ROOM AGREES**, which is
   a humiliation in this game
5. After the configured rounds → **Podium** + confetti: **Most Divisive** (highest score),
   **Crowd Favourite** (most yes votes), **Contrarian** (most minority-side votes)

### Scoring

`points = round(1000 × (1 - |yes − no| / total))`

50/50 → 1000 · 3–2 → 800 · unanimous → 0. Ties are impossible to reward more than the
mathematically even split, so there is no bonus to add. **Unit-tested as a pure function**, not
just exercised through the UI.

### Content

40 templates, each a statement with `___`: "It should be illegal to ___ in public.", "The secret
to a happy marriage is ___.", "A museum devoted entirely to ___ would be worth visiting." They
are chosen to invite disagreement rather than a joke — the failure mode here is a blank with one
obvious fill, which gives everyone the same answer and a unanimous, worthless round.

---

## Rendering notes

- **Look: a split-down-the-middle municipal hall.** Deep green and cream, a black centre line
  running vertically through the TV, hard drop shadows, brass plaques. The split line is the
  motif: the reveal bar *is* the set decoration.
- Answers set in a heavy slab face so a filled blank reads as stamped, not typed.
- Never re-render a phone mid-typing: progress goes to viewers; the phone re-renders on phase
  change or its own ack; all `innerHTML` swaps via `setHTML`; countdowns patch by id.
- Motion: the split bar's needle overshoots and settles; a 50/50 split shakes the screen once.
- `mountScene('carnival')` guarded; `ambient.js` pad + SFX stings.

## Verification

1. `?mode=tvsimulation&players=5` and `?mode=playersimulation&players=4` self-play to the podium
2. Unit tests: `splitPoints` (50/50, unanimous, 3–2, 0 votes, odd totals)
3. `tests/splitsville.e2e.spec.js`: TV-first round over real P2P; author-may-not-vote; the
   reveal's split maths; and the home-screen contract (role switch, two code fields, hooks)
4. `tests/games.js` entry so the shared connection specs run against it
5. `tests/smoke.e2e.spec.js` entry; card on `index.html`
6. Full smoke suite after touching `common.js` (it is not touched by this game)
