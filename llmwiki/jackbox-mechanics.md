# Jackbox Mechanics Reference — the C-and-above cut

A mechanics survey of the Jackbox titles worth studying, for building original games in this repo.
**Only titles at tier C or above are described here.** Everything below C was removed on purpose —
out of scope, not forgotten.

Companion docs: `gameideas.md` (our own concepts), `CLAUDE.md` (project conventions),
`gap-analysis.md` (the 40-gap list), `inspiration-briefs.md`.

---

## Where the tiers come from

One reviewer played and reviewed all of Jackbox and ranked 54 titles worst-to-best, grading each on a
star scale. That ranking is the spine of this document:

| Star grade | Reviewer's own words | Tier here | Titles |
|---|---|---|---|
| 5 stars | "party pack inclusions I would literally describe as perfect" | **S** | 6 |
| 4.5 stars | "near perfect, one or two minor setbacks" | **A** | 12 |
| 4 stars | "the real good stuff — I booted up the pack just to play these" | **B** | 11 |
| 3 stars | "respectable games that are by no means bad" | **C** | 12 |
| 2 stars | "almost work but less than the sum of their parts" | D | 7 — **removed** |
| 1 star | the bottom of the pile | F | 6 — **removed** |

**Why the cut at C:** the reviewer's own buying advice is the reason. He weights a pack by its
four-star-and-up games, on the argument that "a pack with two bangers and three duds is a lot better
than a pack with five just okay games" — because you load the pack with the bangers. The same logic
applies to a mechanics library: 41 titles worth imitating beats 54 including thirteen that are mainly
cautionary tales. Where a failure *is* instructive, the lesson is recorded against a surviving title in
the same family rather than resurrecting the dud.

**Honest limits.** Tiers are one reviewer's judgement, not a measurement, and the ranking covers Party
Packs 1–10 plus four extras (Drawful 2, Quixort Forever, and the two *Enough About You* modes counted
as their own games). Packs 11–12 postdate it and are **not ranked**, so they are not covered here at
all. Exact round counts, timers and point values are not in any encyclopaedic source; treat all numbers
below as approximate shape, not spec.

**The rule that survives every tier.** Mechanics are fair to study and reuse — that is the point of
this document. Another studio's mascots, hosts, logos and per-game show branding are not. Every concept
in `gameideas.md` is deliberately a mechanic with our own name, look and words.

---

## Part 1 — The cut, ranked

### S — the six that do everything right

| # | Game | Pack | Players | Engine | What earns the tier |
|---|---|---|---|---|---|
| 1 | Push the Button | 6 | 4–10 | Hidden roles + shared evidence | Nobody is ever eliminated and everybody always sees the same evidence |
| 2 | Trivia Murder Party 2 | 6 | 1–8 | Survival trivia | The minigames are a real second route to winning, not just a penalty |
| 3 | Job Job | 8 | 3–10 | Constrained write-in | A hard input constraint that *raises* the comedy instead of capping it |
| 4 | Champ'd Up | 7 | 3–8 | Vote share on art | The second pass: you face art whose prompt you cannot see |
| 5 | Dodo Re Mi | 10 | 1–9 | Rhythm accuracy | Real content depth (40 songs, 100+ instruments) inside a party game |
| 6 | Fibbage 3 | 4 | 2–8 | Truth + fooled | The best round-category design in the family |

### A — near-perfect with one visible flaw

| # | Game | Pack | Players | Engine | The one flaw |
|---|---|---|---|---|---|
| 7 | The Poll Mine | 8 | 2–10 | Ranking accuracy + discussion | Prompts are random, so a bad prompt wrecks a round |
| 8 | Nonsensory | 9 | 3–8 | Proximity on text and art | Transitions drag |
| 9 | Talking Points | 7 | 3–8 | Audience reaction | Needs a room willing to perform; score is an afterthought |
| 10 | Trivia Murder Party | 3 | 1–8 | Survival trivia | Superseded by its own sequel |
| 11 | Quiplash 2 | 3 | 3–8 | Vote share | The final round is a wall of answers |
| 12 | Quiplash 3 | 7 | 3–8 | Vote share | Weakest prompt pool of the three |
| 13 | Drawful 2 | standalone | 3–8 | Truth + fooled on art | Standalone pricing |
| 14 | Fibbage 4: Enough About You | 9 | 2–8 | Truth + fooled (personal) | Final round removed entirely |
| 15 | Fibbage 3: Enough About You | 4 | 2–8 | Truth + fooled (personal) | Its final round is too vague to answer on the spot |
| 16 | Patently Stupid | 5 | 3–8 | Funding votes | Final round gives everyone the same brief |
| 17 | Fibbage 4 | 9 | 2–8 | Truth + fooled | Two new categories are worse than the classics |
| 18 | Quixort Forever | 9 | 1–10 | Cooperative ordering | Cooperative, so it loses the team shouting |

### B — good games with a fixable dent

| # | Game | Pack | Players | Engine | The dent |
|---|---|---|---|---|---|
| 19 | Quiplash XL | 1 | 3–8 | Vote share | Final round, and the thinnest presentation of the family |
| 20 | Tee K.O. | 3 | 3–8 | Bracket on artefacts | Bracket exposure, mild |
| 21 | Drawful: Animate | 8 | 3–10 | Truth + fooled on art | Most prompts have no verb, so frame two is wasted |
| 22 | Blather 'Round | 7 | 2–6 | Canned-hint charades | 6-player cap |
| 23 | Bomb Corp. | 2 | 1–4 | Cooperative survival | 4-player cap |
| 24 | Fakin' It | 3 | 3–6 | Hidden role (physical) | The Faker must survive all three rounds to win |
| 25 | Role Models | 6 | 3–6 | Majority match | Scoring is exploitable, so it plays as a toy |
| 26 | Guesspionage | 3 | 2–8 | Proximity + over/under | Survey provenance is invisible and stale |
| 27 | Drawful | 1 | 3–8 | Truth + fooled on art | Superseded by its own sequels |
| 28 | Fibbage 2 | 2 | 2–8 | Truth + fooled | Visually identical to XL |
| 29 | Fibbage XL | 1 | 2–8 | Truth + fooled | Oldest questions in the family |

### C — respectable; study, don't copy whole

| # | Game | Pack | Players | Engine | Why C |
|---|---|---|---|---|---|
| 30 | Survive the Internet | 4 | 3–8 | Write-in deep-fake | Answer length cap is too generous; some players get nothing to frame |
| 31 | Monster Seeking Monster | 4 | 3–7 | Dating economy + hidden roles | Role balance collapses (one role auto-wins, another auto-loses) |
| 32 | Quixort | 9 | 1–10 | Team ordering under time | ~28 minutes, and the opposing team's turn is worth ignoring |
| 33 | YDKJ: Full Stream | 5 | 1–8 | Correct + speed (money) | Transitions interrupt to tell jokes |
| 34 | YDKJ 2015 | 1 | 1–4 | Correct + speed (money) | 4 players, and the last round isn't stream-safe |
| 35 | Roomerang | 9 | 4–9 | Role-play + vote | Nothing in the scoring enforces the role |
| 36 | Tee K.O. 2 | 10 | 3–8 | Bracket on artefacts | Bracket repeats jokes; final round is button-mashing |
| 37 | Mad Verse City | 5 | 3–8 | Vote share + TTS | Anonymous downvotes, and the TTS mangles the writing |
| 38 | Dictionarium | 6 | 3–8 | Vote share | Invented vocabulary is wiped after the session |
| 39 | The Wheel of Enormous Proportions | 8 | 2–8 | Trivia → wheel economy | Half the game is RNG, which punishes both kinds of player |
| 40 | Timejinx | 10 | 1–8 | Proximity (year guessing) | Straight trivia with no hook |
| 41 | Split the Room | 5 | 3–8 | Inverted balance | Yes/no framing railroads the writing |

---

## Part 2 — S tier, in detail

### 1. Push the Button (Pack 6, 4–10)
**Loop.** Everyone is on a spaceship. Some players are secretly aliens. Rounds are *test rooms* —
drawing, writing, or giving an opinion — where humans get one prompt and aliens get a slightly
different one. The differences widen as the game goes on. Discussion, then a timed vote to eject.
Eject every alien and humans win; eject a single human and aliens win. A virus counter runs the whole
time, so the clock is the antagonist.

**The mechanics worth owning.**
- **Shared evidence, not private witness.** Every test result is visible to everyone and can be re-read
  at any time. That kills the "I didn't see it, so I'm helpless" problem that wrecks deduction games
  played over voice chat.
- **Configurable cheating.** Aliens get two "hacks" per game that substitute a human prompt (or a human
  *and* alien prompt). One test — the bio-scanner — cannot be hacked. That is a clean template for a
  limited-use lie resource with exactly one hard counter.
- **No elimination.** Ejected players keep watching and keep their voice. The fun is discussion and
  deception, and losing your voice removes you from both.
- **A hurry-up button.** If everyone votes, the timer skips. Pacing handed to the table is the cheapest
  possible fix for a discussion game that stalls.

**Build note.** Asymmetric per-phone prompt delivery plus a hidden-role state machine. We have the
pattern (`moonlightvillage`); what we don't have is the *shared evidence board* — an append-only public
record the TV can re-show. That component is the reusable asset.

### 2. Trivia Murder Party 2 (Pack 6, 1–8)
**Loop.** Trivia against a hostile host. Wrong answer sends you to the Killing Floor, a minigame that
can kill you. Dead players race the living at the end for the chance to steal a life back. The finale
is a **barrier**: all three answers must be correct to escape, so watching someone with a big lead fail
the last question is the tension.

**The mechanics worth owning.**
- **A second route to winning.** The minigames are not punishment — a non-trivia player can survive the
  floor and stay alive, so "I'm bad at trivia" is not "I'm out".
- **The leader handicap.** The player in first sees a third decoy answer. It adds difficulty exactly
  where the game is otherwise decided.
- **Death is a spectator mode with agency.** Ghosts still participate in the final race.
- **The barrier finale.** A pass/fail gate converts a score lead into visible suspense.

**Build note.** Our `lastrites` concept (survival trivia) is this lineage; the deepenings are the
third-decoy handicap and the all-or-nothing finale.

### 3. Job Job (Pack 8, 3–10)
**Loop.** Answer icebreaker questions privately. Then answer interview questions **using only words
other players already wrote**. Everyone votes on the funniest answer.

**The mechanics worth owning.**
- **Constraint as comedy engine.** A restricted word pool makes coasting impossible — you cannot paste
  a joke in, so the joke has to be assembled from the room's own vocabulary. It has the highest
  effort-to-comedy ratio in the catalogue *because* the constraint removes the effort.
- **Everyone's material is used.** Because the pool is other players' answers, there is built-in
  investment in the shared corpus.
- **Ten players, not eight.** A bigger cap matters more for a write-in game than for a reaction game.

**Build note.** A write-in with a *filtered dictionary*: available words as chips harvested from
earlier rounds. Cheap to build once, and it's the piece `fibbers`/`bigmouth`/`glossary` don't have.

### 4. Champ'd Up (Pack 7, 3–8)
**Loop.** Draw a champion with a name and a skill. Drawings fight one-on-one in an arena on the TV,
voted per matchup. The second pass earns the S: you are handed someone else's drawing to compete
against **without seeing their prompt**, so you draw to what you can infer from their art.

**The mechanics worth owning.**
- **Inference round.** Asymmetric information applied to *art*: read a picture well enough to draw its
  rival. The most interesting use of a drawing canvas in the catalogue.
- **Presentation as the product.** Hype animations, crowd, soundtrack — the reveal theatre is why it's
  called the best drawing game.
- **Acknowledged flaw:** better artists win more here than in Tee K.O. Our variant should score *fit to
  prompt* from voters who haven't seen the prompt.

**Build note.** `fauxgallery` covers draw-and-bluff; this covers draw-and-face-off. The new reusable
piece is the **arena**: head-to-head reveal of two artefacts side by side.

### 5. Dodo Re Mi (Pack 10, 1–9)
**Loop.** A rhythm game where phones are instruments. Songs play; each phone carries its own lane chart.
When the song ends the performances are **replayed in sync**, so the whole thing works over a stream.

**The mechanics worth owning.**
- **Local performance, deferred playback.** Phones score themselves against a sync'd clock and results
  are played back afterwards, so latency between players stops mattering. That is the best netcode idea
  in the catalogue for a real-time game, and it is directly reusable.
- **Content depth is the feature.** 40 songs, 100+ instruments, several difficulties and lane counts,
  plus slider lanes that aren't note-based at all.
- **Drop in and out, unlimited play.** No round structure — the session is as long as the room wants.

**Build note.** I had written rhythm off as "probably skip". This changes that: it needs no hit-detection
netcode, only a **shared song clock plus post-hoc reconciliation**, which our host-authoritative model
already provides. `slipstream.html` is the fixed-step host loop this would sit on.

### 6. Fibbage 3 (Pack 4, 2–8)
**Loop.** Find the blank in an obscure fact, write a convincing lie, everyone picks the truth. Score for
finding the truth and for each player your lie fooled.

**The mechanics worth owning.**
- **Round categories as content design.** The best ones are themed *lie surfaces*, not more of the same:
  a celebrity social-media post to lie about, and "time to look at this" — a weird invention or artwork
  you must invent a fake explanation for. Both give the lie a shape the prompt doesn't.
- **Presentation as memory.** Retro 70s styling and a theme tune people remember. In a family four
  versions deep, the recommended one is the one whose *categories* were best.
- **The mode that outgrew it.** *Enough About You* (ranks 14–15, both A) retargets the same engine at
  facts about the players: answer truthfully, everyone else guesses what you said and lies about it. The
  cheapest possible variant on an engine we already own.

---

## Part 3 — A tier, in detail

**7. The Poll Mine** (Pack 8, 2–10) — two teams share an 8-option opinion poll ("what's the worst thing
to say on a first date"). Teams take turns opening doors marked by their answer, and the target changes
each round: top three, then 2nd–4th, then the least popular. The strategy is arguing for a pick without
revealing your read to the other team. **Lesson:** the talk is the game and the board is a shared object
to point at. **Flaw:** random prompts, so a nebulous question ("worst job for a kitten") turns the round
into a coin flip — prompt quality is a real content budget line, and letting the table pick a category
would fix most of it.

**8. Nonsensory** (Pack 9, 3–8) — guess the scale position of another player's answer: write something
"50% drunk", draw something "80% sofa, 20% dragon", then everyone guesses where it sits. **Lesson:** it's
the drawing game that doesn't punish bad artists, because the target is legibility of the idea, not
artistry. **Flaw:** transition pacing.

**9. Talking Points** (Pack 7, 3–8) — players invent speech titles; each presenter improvises over slides
assigned blind by other players. **Lesson:** the highest-energy game in the catalogue, and its score is
deliberately irrelevant — the room is laughing, not tallying. Also the clearest example of a game that
cannot be streamed muted. **Flaw:** needs a willing performer.

**10. Trivia Murder Party** (Pack 3, 1–8) — the original survival trivia. Killing Floor minigames give
non-trivia players a way to stay alive; money for correct answers; the final race lets the dead steal a
win. Study the sequel; keep this as proof the survival engine works at 1–8.

**11–12. Quiplash 2 and Quiplash 3** (Packs 3 and 7, 3–8) — write an answer; it faces exactly one other
answer for the room's votes. Quiplash 2 is the reviewer's favourite for prompts and music; Quiplash 3 has
the best final round ("Thriplash" — one prompt, three answers each) and the weakest prompt pool, in a
claymation style. **Lessons:** (a) the head-to-head pairing is the whole design — open it up and joke
density collapses; (b) the pool is the product and it is finite, so repeat exposure is a real content
cost; (c) an audience-facing final round must keep the same pairing discipline.

**13. Drawful 2** (standalone, 3–8) — the prompt-in, fake-caption, truth-and-fooled loop with two colours
instead of one, custom prompts, and better pacing than its siblings. **Lesson:** the best version of a
game can be a pacing fix plus a drawing-tool upgrade.

**14–15. Enough About You, in two versions** (Packs 9 and 4) — personal trivia on the Fibbage engine.
Version one has a "write a truth and a lie" final round that's too vague to answer on the spot; version
two deleted that round entirely and rates marginally better. **Lesson:** a final round that demands
invention under time pressure is worse than no final round.

**16. Patently Stupid** (Pack 5, 3–8) — write problems, get one assigned, then invent, name and draw a
product that solves it, with taglines, then pitch for funding votes. **Lesson:** the pitch is the reward
for the drawing. **Flaw:** the final round hands everyone the same problem, so the room predicts the
solutions.

**17. Fibbage 4** (Pack 9, 2–8) — collage art direction, themed episodes, and new categories: a VHS clip
to lie about (good), and a "fan fact" round asking you to guess what one specific fan said (pure guess).
**Lesson:** a category that asks the room to guess *one person's* answer has no skill gradient — proximity
engines need a target the room can reason about.

**18. Quixort Forever** (Pack 9, 1–10) — the cooperative variant: blocks fall, the team sorts before the
board fills, and filling the board is the lose condition. **Lesson:** making an ordering game cooperative
made block *placement* matter and fixed the pacing of the competitive original (see rank 32).

---

## Part 4 — B tier, in detail

**19. Quiplash XL** (Pack 1, 3–8) — the shape of the family: prompt, answer, one-on-one vote. Its final
round throws every answer into one wall and loses the focus the pairing provides. Keep the pairing; never
open the final into a wall.

**20. Tee K.O.** (Pack 3, 3–8) — draw three images, write slogans, pair random art with random slogans,
bracket the shirts. The pairing of *unrelated assets* is the joke generator, and the final round avoids a
button-mash resolution (its sequel doesn't).

**21. Drawful: Animate** (Pack 8, 3–10) — two frames instead of one. Most prompts contain no verb, so the
second frame has nothing to do. **Lesson:** if a mechanic adds a dimension, the prompt corpus has to be
re-authored for it, or it's twice the drawing for the same joke.

**22. Blather 'Round** (Pack 7, 2–6) — charades with **canned sentences**: the presenter chooses which
hint to reveal instead of inventing one. Works fully muted; the 6-player cap is the dent. **Lesson:** a
hint-*selection* primitive makes a solo-performer game fair.

**23. Bomb Corp.** (Pack 2, 1–4) — cooperative bomb defusal: one player acts, everyone else holds a
different partial rulebook, and the whole game is the information gap. The purest "you cannot see my
screen" co-op design in the catalogue; `chorewars`'s manual/operator relay is the same primitive with a
clock instead of a bomb.

**24. Fakin' It** (Pack 3, 3–6) — everyone gets the same prompt except the Faker, who gets nothing; prompts
ask for physical actions in a shared room. **Lesson (as a warning):** the Faker must survive *all three*
rounds to beat anyone, so the role loses by design. A hidden role has to score per round.

**25. Role Models** (Pack 6, 3–6) — categorise each other ("who's the Ronald McDonald of the group"), with
tie-breaker questions and a horoscope at the end. **Lesson:** majority-match scoring plus tie-breakers
produces strategic voting that contradicts your own honest vote. It plays as a toy — fine, but don't sell
it as a game.

**26. Guesspionage** (Pack 3, 2–8) — guess a percentage, then everyone bets over/under on your guess. The
best icebreaker in the catalogue because anyone can play. **Lesson:** invisible survey provenance breaks
it; if we build a survey game, source and date go on screen.

**27. Drawful** (Pack 1, 3–8) — the original truth-and-fooled-on-art loop. Study the sequels.

**28–29. Fibbage 2 and Fibbage XL** (Packs 2 and 1, 2–8) — the engine at two ages. Fibbage 2 adds an
audience vote for best lie and the "Defibrillator", which strips the wall down to the truth plus one lie.
**Lesson:** the Defibrillator is a *final-round focus* device — exactly the fix Quiplash never applied.

---

## Part 5 — C tier, in detail

**30. Survive the Internet** (Pack 4, 3–8) — write an opinion, then another player re-frames it as a post
on a different site. **Lesson:** the re-frame only works if the original text is *usable*, so an
over-generous answer cap is a design bug — cap inputs to the job they have to do.

**31. Monster Seeking Monster** (Pack 4, 3–7) — dating sim with secret monster roles over six nights; the
leader's role is revealed each night. **Lesson:** role balance is not optional. A role that propagates
(everyone you date becomes your role) wins automatically; a role whose payoff evaporates once it spreads
(the curse lifting) is unplayable. Test a hidden-role set at the *extremes* of the player cap.

**32. Quixort** (Pack 9, 1–10) — team trivia-Tetris: blocks fall, you sort them into order. **Lesson:**
pacing is a mechanic. ~28 minutes a session, and the opposing team's turn is unwatchable, so half the
table disengages. The cooperative variant fixed both.

**33–34. YDKJ: Full Stream and YDKJ 2015** (Packs 5 and 1, 1–8 / 1–4) — roundabout trivia questions, a host
with personality, money and "screws" that force a rival to answer immediately. Full Stream fixes the
player cap and the stream-unfriendly final round; both interrupt for gags. **Lesson:** screws are the
ancestor of every "interfere with another player" token in the catalogue, and they cost nothing to build.

**35. Roomerang** (Pack 9, 4–9) — reality-TV roles; answer in character, vote players out (which costs
points, doesn't eject). **Lesson:** if you want role-play, the *scoring* must reward it. With no score
incentive to stay in character, the role is a suggestion and the game becomes a long Quiplash.

**36. Tee K.O. 2** (Pack 10, 3–8) — better tools, hoodies, redesigning rivals' art in round two, but a
bracket that shows the same joke three times and a button-mashing final. **Lesson:** a bracket is a
tournament, not a comedy structure; repeat exposure kills a joke faster than it builds one.

**37. Mad Verse City** (Pack 5, 3–8) — rap prompts, robot TTS battles, up/down votes. **Lesson:** anonymous
downvoting invites one player to tank the room, and TTS mangles the writing it exists to celebrate. If we
use speech, keep it opt-in and never score from it.

**38. Dictionarium** (Pack 6, 3–8) — invent a word, its definition, then a synonym, then a sentence.
**Lesson:** the compounding vocabulary is the appeal, so *persist* it — the catalogue wipes it and throws
away the best artefact the room made. `glossary` keeps exactly that.

**39. The Wheel of Enormous Proportions** (Pack 8, 2–8) — trivia earns wheel slices, you place them, spin.
**Lesson:** half the game is RNG, annoying both audiences: trivia players feel accuracy is wasted, casual
players feel the wheel is arbitrary. A randomiser should be a score-multiplier the player chooses, never
the decider.

**40. Timejinx** (Pack 10, 1–8) — guess the year of a historical moment, with side missions. **Lesson:**
straight trivia needs either a hook or exceptional presentation; proximity alone doesn't carry a game.

**41. Split the Room** (Pack 5, 3–8) — fill in the missing half of a yes/no hypothetical; score for the
most even split. **Lesson:** the inverted-balance engine is genuinely novel and worth having (`splitsville`
has it), but yes/no framing constrains the writing — a scale-answer variant keeps the engine and loosens
the pen.

---

## Part 6 — Patterns worth stealing (engineering view)

Grouped by **input primitive**, because that determines what you build once and reuse. Citations are
C-and-above only.

### Response primitives
1. **Text write-in** — Quiplash family, Fibbage family, Job Job, Dictionarium, Roomerang, Survive the
   Internet, Patently Stupid. *Cheapest primitive; `fibbers`/`bigmouth`/`glossary` cover it.* The
   interesting variant is Job Job's: write-in **with a filtered word pool**.
2. **Drawing, static** — Drawful family, Tee K.O. family, Champ'd Up, Patently Stupid. *One canvas serves
   all; the differentiator is what happens to the art afterwards.*
3. **Drawing, animated / shared** — Drawful: Animate. *Hardest; needs stroke batching, and only worth it if
   the prompt corpus supports it (rank 21).*
4. **Numeric guess / scale** — Guesspionage, Nonsensory, Timejinx, Split the Room.
5. **Ordering / sorting** — Quixort and Quixort Forever, The Poll Mine (rank reveal).
6. **Vote-only** — every judging game reduces to this: show N options, collect votes, award share.
7. **Hidden role / asymmetric information** — Push the Button, Fakin' It, Monster Seeking Monster,
   Roomerang, Enough About You in a mild form. *Per-phone prompt delivery plus a hidden-role state machine.*
8. **Shared evidence board** — Push the Button's real innovation: an append-only public record the TV can
   re-show. **We don't have this component yet.**
9. **Selection, not invention** — Blather 'Round's canned hints. *A cheap fairness device for any
   solo-performer game.*

### Scoring engines

| Engine | Rule | C+ users |
|---|---|---|
| Vote share | points ∝ your share of votes in a head-to-head | Quiplash 2/3/XL, Mad Verse City, Champ'd Up |
| Truth + fooled | points for picking truth *plus* per player your lie fooled | Fibbage 3/4/XL/2, Drawful family, Enough About You |
| Proximity | points decay with distance from the true number/position | Guesspionage, Nonsensory, Timejinx, Quixort |
| Majority match | points for agreeing with the modal answer | Role Models |
| Bracket | seeded single-elimination vote tree | Tee K.O., Tee K.O. 2 |
| Survival | wrong answer risks elimination; minigame as second route | Trivia Murder Party 1–2 |
| Correct + speed | money for right answers, faster = more | YDKJ 2015, YDKJ: Full Stream |
| Inverted balance | reward the answer that splits the room most evenly | Split the Room |
| Hidden-role survival | score for surviving / identifying | Push the Button, Fakin' It |
| Rhythm accuracy | per-phone score against a shared song clock | Dodo Re Mi |
| Team accuracy | per-team correctness + speed bonus | Quixort, The Poll Mine |
| Cooperative net | shared score vs a target, or a board that fills | Quixort Forever, Bomb Corp. |

**The three engines that carry the cut** are *vote share*, *truth + fooled* and *proximity*: build those
three scoring functions well and roughly 25 of these 41 titles become content plus a phase graph.

### Player counts
- Minimum: 1 (Bomb Corp., Quixort, Timejinx, Dodo Re Mi, Trivia Murder Party, Quixort Forever).
- Maximum: 10 (Job Job, Quixort, The Poll Mine, Dodo Re Mi); 9 (Roomerang); otherwise 6–8.
- Sweet spot across the cut: **3–8**, which our games already target.
- Caps are *dents*, not choices: Blather 'Round's 6 and Bomb Corp.'s 4 are both listed as flaws, and
  Quiplash's 8 against Job Job's 10 is given as a reason Job Job wins.

### TV vs phone split (universal)
- **Phone**: secret input, private role, personal hand, voting.
- **TV**: question display, shuffled answer wall, reveal theatre, scoreboard, performance.
- The joke of nearly every title in the cut lives in the **reveal transition**, not the input phase.
- **Two streaming-era additions worth copying:** *deferred playback* so nothing depends on live latency
  (Dodo Re Mi), and a *hurry-up* button that hands pacing to the room (Push the Button).

---

## Part 7 — What this repo already covers

Measured against the games that exist in the repo, not against ambition. "Adjacent" means the mechanic
exists but the engine or the joke differs — usually worth a separate game rather than an extension.

| Archetype | Repo game | Verdict |
|---|---|---|
| Bluff trivia (Fibbage lineage) | `fibbers` | **covered** |
| Write-in comedy, head-to-head vote share (Quiplash lineage) | `bigmouth` | **covered** |
| Judge-picks-funniest card play | `lastlaugh` | **covered** |
| Draw-and-guess | `doodleparty` | **covered** |
| Drawing telephone | `brokenpencil` | **covered** |
| Story + multiple-choice trivia | `familytrivia` | **covered** |
| Buzz-in trivia | `buzzin` | **covered** |
| Estimate + bet (Guesspionage lineage) | `bestguess`, `oddsheep` | **covered** |
| Majority answer (Role Models lineage) | `herdmind` | **covered** |
| Category race | `categoryclash` | **covered** |
| Word race | `letterstorm` | **covered** |
| Secret roles, moderator on TV | `moonlightvillage` | **covered** |
| Auction / economy | `goinggone`, `cornerthemarket` | **covered** |
| Shedding / trick / classic card games | `lastcard`, `kingscorner`, `gofish`, `idoubtit`, `blackjack`, `liarsdice` | **covered** |
| Draw + fake captions (truth + fooled, on art) | `fauxgallery` | **covered** |
| Co-op against a clock (Bomb Corp. lineage) | `chorewars` | **covered** |
| Inverted scoring (Split the Room lineage) | `splitsville` | **covered** |
| Compounding invented vocabulary (Dictionarium lineage) | `glossary` | **covered** |
| Real-time racing on a fixed-step host | `slipstream` | **covered** |
| **Survival trivia (Trivia Murder Party lineage)** | — | **missing** |
| **Bracket of user-made artefacts (Tee K.O. lineage)** | — | **missing** (`bracket.js` exists, unused for this) |
| **Ordering / sorting under time (Quixort lineage)** | — | **missing** |
| **Hidden role with a shared evidence board (Push the Button)** | — | **missing** — the board is the new component |
| **Word-pool constrained writing (Job Job)** | — | **missing** — needs a harvested-dictionary UI |
| Monologue / improv for an audience (Talking Points) | — | missing (cheap to build, hard to guarantee a willing room) |
| Rhythm (Dodo Re Mi) | `slipstream` gets close on the fixed-step clock | **adjacent** — a song clock plus deferred playback is a small step from the kart loop |
| Microphone audio | — | missing (expensive: needs moderation) |

**Suggested next three, in order of new-engine-per-effort:** the word-pool write-in (Job Job lineage — one
new UI over an engine we have), the shared-evidence-board hidden-role game (Push the Button lineage — the
only genuinely new component in the cut), then ordering under time (Quixort lineage — `proximity` already
exists, so it's content plus a drag surface).

---

## Part 8 — The house visual language

The point of a style guide here is that it applies to games that have not been written yet, and that it
stops a new game drifting into the look that reads as machine-made.

**Do:**

- **Bold flat vector with a thick ink outline.** Consistent outline weight is what makes a shape read as
  drawn rather than rendered.
- **Tactile surfaces.** Paper, card stock, chalkboard, newsprint, pegboard, fabric. Give surfaces a texture
  (grain, foxing, halftone) and a slight rotation; nothing sits perfectly square except the thing the eye
  should land on.
- **Deliberate imperfection.** Hand-set baselines, rotated stickers, marker that overshoots its line. One
  or two per screen, not all over it.
- **One colour identity per game**, chosen before the layout: a dominant, one contrasting accent, one paper
  neutral. `bigmouth` = aubergine room, hot spotlight yellow, dirty cream.
- **Big type, high contrast.** TV text is read from a sofa: fat display headings, minimal body copy,
  nothing below roughly 1vw at 1080p.
- **The reveal is the product.** Spend the animation budget on the transition, not the input screen.
- **Sound with edges.** Short, dry, percussive cues. Music is a bed; ducking it under a sting is most of
  the perceived polish.

**Don't** (the tells that make a UI look generated):

- Glossy gradients, glassmorphism, soft ambient drop-shadows on everything.
- Smooth plastic 3D, bevels, "premium" metallic renders.
- Uniform rounded-corner cards for every element, evenly spaced, no hierarchy.
- Emoji as the primary illustration medium — fine as scene ambience, not as the art direction.
- Centred everything, and stock-icon row footers.

**How it's encoded here:** `llmwiki/animation-conventions.md` for motion, the ambient `mountScene` figures
for background life, `tvLobby` for the waiting screen, and the shared control strip for consistent chrome.
A new game should look like it belongs to that family while owning its own palette.

---

## Sources

- **Ranking and star grades:** "All 54 Jackbox Games Ranked Worst To Best"
  ([YouTube](https://www.youtube.com/watch?v=aFo9a-WhJGs)) — the spine of the tier table. Star grades and
  the pack-buying argument are that reviewer's judgement, quoted as judgement, not fact.
- [The Jackbox Party Pack — Wikipedia](https://en.wikipedia.org/wiki/The_Jackbox_Party_Pack) — primary
  source for titles, player counts and mechanics summaries.
- Pack ranking/commentary referenced in `gameideas.md`:
  [TheGamer](https://www.thegamer.com/every-jackbox-games-party-packs-best-ranked/) ·
  [whatNerd](https://whatnerd.com/every-jackbox-party-pack-ranked/)

## How this connects to the code

Engines in Part 6 that already exist — do not rebuild them:

- **Bracket** (Tee K.O. lineage) → [`bracket.js`](../bracket.js) — `makeBracket`/`nextMatch`/
  `reportWinner`/`roundName`, byes handled. See [elimination-modes.md](elimination-modes.md) for why a
  knockout bracket is *not* battle royale, and note the open item that `ticktacktoe.html` still carries its
  own copy.
- **Vote share / ranking** → `rankByScore` in `common.js`, plus the `mrank-*` podium block colours. See
  [podium-and-scoring.md](podium-and-scoring.md) so equal scores share a place.
- **Hidden roles** → the asymmetric per-phone information pattern; check [shared-core.md](shared-core.md)
  for what `common.js` already gives you before adding a new hand-rolled connection layer (see also
  [connection-and-reconnect.md](connection-and-reconnect.md)).
- **Fixed-step sim + interpolation** → `slipstream.html`, for anything real-time (rhythm included).

Mapping to our own titles: `fibbers.html` sits on **truth + fooled**, `familytrivia.html` on **correct +
speed**, `cornerthemarket.html` on **economy**, `fauxgallery.html` on **truth + fooled over art**,
`chorewars.html` on **cooperative net against a clock**, `splitsville.html` on **inverted balance**,
`glossary.html` on **vote share over compounding vocabulary**, `slipstream.html` on a **fixed-step host
sim**, and `ticktacktoe.html`'s knockout mode on **bracket**.
