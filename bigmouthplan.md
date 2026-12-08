# bigmouth.html — Implementation Plan

**Bigmouth** — head-to-head joke writing. Two players get the *same* prompt and each secretly
writes the funniest answer they can; the room votes between the two without knowing who wrote what,
then the authors are revealed. Points are your **share of the vote**. It is the *Quiplash* mechanic
(a Jackbox format — mechanic is generic, name and all content are our own), and it adds the one
scoring engine this repo is missing: **vote share**.

Architecture mirrors `fibbers.html`: single self-contained HTML file, PeerJS P2P (one host, N guests,
optional viewers), host-authoritative state. Clone base is `fibbers.html` — same phase machine, same
host-authoritative shape, different pairing and a completely different scoring function.

---

## What's different from fibbers.html

| Feature | fibbers.html | bigmouth.html |
|---|---|---|
| Content | Question + obscure *true* answer | **Prompt only** — no truth, no lies, pure jokes |
| Structure | Everyone writes for one question | **Paired**: cycle-dealt prompts, 2 players per prompt |
| Vote | Whole room votes the answer wall | **Head-to-head**: exactly 2 answers, one at a time |
| Voters | Everyone but yourself | **Everyone except the two authors** (+ audience) |
| Scoring | +100 truth · +60/fooled | **Share-of-vote out of a 1000 pot** + sweep bonus |
| Authorship | Revealed during the flip | **Hidden until after the vote** — you vote the joke, not the writer |
| Finale | Last question | **Last Lash**: one prompt, everyone answers, 3 votes each |
| Failure mode | Second truth-match | **Duplicate answers = both score zero** |
| Look | Liar's lounge (plum/brass) | **Comedy basement** — hot spotlight, aubergine, marker-on-card |

---

## Networking (same pattern as fibbers.html)

- PeerJS 1.5.4, host peer ID `BIGMOU-XXXX` (4 chars, no I/O via `makeRoomCode()`)
- Peers go through `hostPeer`/`joinPeer` with `ICE_CFG` — **never** a bare `new Peer`
- `guestConns{}` / `viewerConns{}` on host; `hostConn` on guest/viewer
- Phone-first hosting **or** TV-first (first phone in = 👑 Captain via `ctl`)
- Reconnect zombie-slot reuse, `cid: clientId()` on join, `rekeyPlayerId` on refresh, QR join
- `onLost: () => { connected = false }` passed to `joinPeer`

### Message protocol

| Sender | Message | Purpose |
|---|---|---|
| Guest→Host | `{type:'join', name, avatar, cid}` | Enter lobby |
| Guest→Host | `{type:'join_viewer'}` | TV mode |
| Guest→Host | `{type:'quip', pairId, slot, text}` | Submit one of your two answers |
| Guest→Host | `{type:'vote', pairId, choice}` | `'a'` or `'b'` — your pair's matchup |
| Guest→Host | `{type:'lash_write', text}` | Last Lash answer |
| Guest→Host | `{type:'lash_vote', targetId}` | One of your 3 Last Lash votes (sent up to 3×) |
| Guest→Host | `{type:'ctl', action, …}` | Captain/host driver: `set` / `start` / `next` / `again` |
| Host→Guest | `{type:'lobby', …}` | Lobby sync |
| Host→Guest | `{type:'quip_phase', prompts, seconds}` | `prompts: [{pairId, prompt, slot}]` — your two prompts |
| Host→Guest | `{type:'quip_ack', pairId, slot, status}` | `'ok'` locked · `'dup'` clashes with opponent |
| Host→Guest | `{type:'vote_phase', pairId, a, b, index, total, seconds}` | One matchup at a time, answers unlabelled |
| Host→Guest | `{type:'vote_ack', pairId, choice}` | Vote locked |
| Host→Guest | `{type:'pair_reveal', pairId, a, b, authorA, authorB, votesA, votesB, ptsA, ptsB}` | Who wrote what, after the vote |
| Host→Guest | `{type:'lash_phase', prompt, seconds}` | Finale write |
| Host→Guest | `{type:'lash_vote_phase', answers, votesLeft, seconds}` | `answers: [{id, text}]`, own excluded |
| Host→Guest | `{type:'lash_reveal', answers, votes, standings}` | Finale reveal |
| Host→Guest | `{type:'podium', standings, awards}` | Final |
| Host→Viewer | `viewer_lobby / viewer_quip / viewer_vote / viewer_pair_reveal / viewer_lash / viewer_podium` | TV show (live "N of M written", vote tallies) |

---

## Pairing — the one genuinely new piece of logic

Each round every player answers **2 prompts**, and every prompt is answered by **exactly 2 players**.
Deal it as a **cycle**, not random pairs:

```
order = shuffled(players)
prompt[k] is shared by order[k] and order[(k+1) % P]
player order[k] answers prompt[k-1] and prompt[k]
```

Each player gets 2 prompts, each prompt gets exactly 2 authors — and unlike random pairing it works
for **odd** player counts too, with no byes and nobody sitting out. `P` prompts per round.

Tests to cover in `unit/`: no player answers a prompt twice, every prompt has exactly 2 authors,
every player has exactly 2 prompts, works for P = 3..8.

---

## Game flow

1. **Lobby** — QR + code; settings (host/👑 Captain): pairwise rounds `1 / 2 / 3` (default 2),
   deck `Family / Grown-ups`
2. **WRITE phase (90 s)** — deal the cycle. TV: prompt of the moment + "N of M written". Phones:
   both of your prompts, one box each, submit per answer. Live progress goes to **viewers only**
   while anyone is typing. Early-end when every slot is in
3. **VOTE phase (15 s per matchup)** — one matchup at a time, sequential, in shuffled order. TV:
   prompt big, two big cards, live split bar as votes land. Phones: two buttons. Voters are
   everyone **except** the two authors. Early-advance the moment every eligible vote is in
4. **PAIR REVEAL (~3 s)** — split bar animates, both cards flip to show author + avatar, points fly
   to the rail; sweep shows the **BIG MOUTH** stamp. Captain/host taps Next, or auto-advance
5. After the configured rounds → **LAST LASH** — one prompt, everyone answers (60 s), then all
   players spend **3 votes** on anyone's answer but their own (25 s), then the reveal and the
   standings
6. **Podium** + confetti: **Bigmouth** (most points) · **Crowd Pleaser** (most matchups won) ·
   **Own Worst Enemy** (most duplicate zeroes) · **Lash Bandit** (most Last Lash votes)

---

## Scoring

**Pairwise.** Pot of 1000 split by vote share: `pts = round(votes / totalVotes * 1000)`.
A tie splits it 500/500.

**BIG MOUTH bonus.** Sweep every eligible vote → **+500**.

**Duplicate rule.** If both authors of a matchup normalise to the same answer (lowercase, trimmed,
punctuation stripped) **both score 0** and no bonus is available. This is the anti-obvious-joke rule
and it is load-bearing — keep it, and make sure the phone says *why* (`quip_ack: 'dup'`) rather than
silently eating the answer.

**Last Lash.** Each vote is worth a flat **200** to that answer's author. 3 votes per player, own
answer ineligible, stacking on one answer allowed. Deliberately dominant — the finale is the
catch-up mechanism, so a player 2000 behind can still win.

### Edge cases that will bite

| Case | Rule |
|---|---|
| P = 3 | Each matchup has **1** eligible voter. A sweep is guaranteed, so **suppress the +500 bonus below 3 eligible voters** or P=3 becomes a bonus farm |
| Tie in a matchup | 500 each, no bonus |
| Blank / timed out | Auto-fill a **safety quip** (fixed canned list) so the matchup still runs — never stall the show |
| Author disconnects mid-round | Their answers stand; they simply win or lose nothing. Presence system, `watchPresence` closes the phase — **never** wait on `conn.on('close')` |
| Author refresh | New peer id → `rekeyPlayerId` across `H.quips`, `H.votes`, `H.authors`, `H.score` |
| Both duplicate *and* one answer is blank | Duplicate check runs on the filled-in safety quip — so a blank can't accidentally score |

---

## Content

~120 prompts, split into **Family** and **Grown-ups** decks (same split as `lastlaugh`).

**Writing brief — the tone that makes or breaks this game:**

- A prompt must be **finishable**: either a thing to name, or a sentence to complete. Never "write
  something funny about X" — that's a shrug, not a joke.
- **No single obvious answer.** If the first thing everyone thinks of is the same, the duplicate rule
  kills the matchup and the room goes quiet.
- **Must be fair to both authors.** Since two players share the prompt, never write prompts that
  favour a specific person ("your mum's worst trait", "your job is bad because…").
- 4–12 words. Punchy beats clever. Specificity is the joke: "the worst thing to find in a hotel
  kettle" beats "something gross".
- Family deck: no sex, no cruelty, no slurs. Grown-ups deck: sharper, still no cruelty — the target
  is always a situation or an institution, never a person in the room.

**Register sample (proves the voice, not a placeholder):**

- "The least reassuring thing to hear from your surgeon."
- "A new crisp flavour that would start a family argument."
- "A rejected James Bond gadget."
- "What the dog is actually thinking while you cry."
- "An unacceptable way to open a wedding speech."
- "A museum that really shouldn't exist."
- "The worst thing to discover in a hotel kettle."
- "What they should absolutely not add to the Monopoly board."
- "Something you'd rather not hear your parents say on speakerphone."
- "A theme park ride that would be closed within a week."

---

## Rendering notes

- **Comedy basement**: deep aubergine + hot spotlight yellow + dirty cream; answers set in a fat
  marker-ish display face on card stock with a visible thumb-tack/shadow, not flat rounded rects.
  No gradients, no glassmorphism, no purple SaaS.
- **Never interrupt typing**: during write phases, per-answer progress goes to viewers only; a phone
  re-renders only on phase change or its own `quip_ack`. Countdowns patch by id, and every
  `innerHTML` swap goes through `setHTML` so the iOS keyboard isn't stranded.
- Vote split bar animates by width on a 15 s clock; under `prefers-reduced-motion` it snaps.
- `mountScene('carnival')` (guarded) — funfair barker energy, and it's not already taken by a
  neighbour. Add a bespoke `comedy` theme later if it earns one.
- Audio: `audio.js` profile — sparse bass-and-brush comedy-club loop; stings for submit, card flip,
  sweep (BIG MOUTH horn), and the Last Lash reveal. `navigator.vibrate` on winning a matchup.
- No transform animations on clickable elements.

## Verification

1. Static server on :8231 → `/bigmouth.html` in 4+ tabs (TV-host, captain, guest, phone-host)
2. TV-first: captain settings/start; **odd** player count (5) runs a full round with no bye
3. Write: both slots per player; duplicate answer → `dup`, both score 0; blank/timed-out → safety quip
4. Vote: authors cannot vote their own matchup; 1-eligible-voter case at P=3 awards no bonus
5. Reveal: authorship hidden until after the vote; sweep shows the stamp; tie splits 500/500
6. Last Lash: 3 votes spent, own answer excluded, stacking allowed; catch-up maths checked
7. Refresh an author mid-write → seat reclaimed, their submitted answer survives
8. `?mode=tvsimulation` and `?mode=playersimulation` self-play a whole game to the podium
9. `npx playwright test tests/bigmouth.e2e.spec.js` (TV-first + phone-first) and
   `npx playwright test tests/smoke.e2e.spec.js`; add the `index.html` card

## Tune in playtest (do not treat as settled)

- 90 s to write two jokes is a guess — the real question is whether the *second* answer gets rushed.
  If so, deal both prompts but allow one submission per prompt with a shared clock, or drop to one
  prompt per player per round.
- 15 s per matchup may be long at P=4 (2 voters, votes land in 3 s). Consider scaling the window to
  the voter count, or letting the captain skip ahead.
- +500 for a sweep may be too rich at low player counts. Watch how often it fires.
- Whether consecutive matchups at P=8 (8 matchups per round) drags. If they do, cut to 1 prompt per
  player per round and 2 rounds.
