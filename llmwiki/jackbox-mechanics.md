# Jackbox Mechanics Reference

A mechanics-first survey of every Jackbox Games title, for building original games in this repo.
Descriptions/player-counts are drawn from the Wikipedia series article; **clone notes and pattern
analysis are my own** — they are engineering judgement, not sourced fact.

Companion docs: `gameideas.md` (our own concepts), `CLAUDE.md` (project conventions).

- **67 distinct playable titles**: 12 packs × 5 = 60, plus 3 in the Naughty Pack, plus 4 originals
  (Quiplash 2015, Drawful 2, Survey Scramble, Trivia Murder Party 3).
- **3 repackages** (not new games): Party Starter, Party Essentials, Megapicker.
- Shared architecture for all of them: one player owns/hosts the game on a TV or stream; everyone
  else joins at `jackbox.tv` with a room code on a phone. No app install. Extra joiners beyond the
  player cap become **audience** who can vote and influence scoring.

---

## Part 1 — Party Packs 1–12

### Pack 1 (2014)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| You Don't Know Jack 2015 | 1–4 | Obscure multiple-choice trivia, "high culture meets pop culture" | Correct answers earn money fast; wrong answers lose money; "screws" let you force a rival to answer immediately |
| Drawful | 3–8 | Everyone draws a prompt, then writes fake captions for others' drawings | Points for picking the true prompt, plus points per player fooled by your fake |
| Word Spud | 2–8 | Word association chain; each player extends the last word | Majority vote on whether the association is "good" — score or lose points |
| Lie Swatter | up to 100 | Guess whether trivia statements are true; "swat" the false ones | Correct + fastest-player bonus; winner after 3 rounds |
| Fibbage XL | 2–8 | Fill a missing word/phrase in an obscure fact; write a convincing lie | Points for finding the truth and for fooling others |

### Pack 2 (2015)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Fibbage 2 | 2–8 | As Fibbage, plus audience votes on favourite lie and a "Defibrillator" that strips answers to truth + one lie | Truth-found + fooled-count |
| Earwax | 3–8 | Judge picks a prompt; others answer with two sound effects in order | Judge subjectively picks the funniest; that player scores |
| Bidiots | 3–6 | Draw to category, then bid on the art in a live auction | Economy: buy art that matches your secret category values; "screws" force bids |
| Quiplash XL | 3–8 | Two players share each prompt and both write a funny answer; everyone else votes | Points by share of votes between the pair; "quiplash" bonus for sweeping all votes; final "Last Lash" free-for-all |
| Bomb Corp. | 1–4 | Co-op: one player defuses bombs, others each hold a different set of obtuse instructions | Cooperative survival; communication puzzle, not points |

### Pack 3 (2016)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Quiplash 2 | 3–8 | As Quiplash + host-authored prompts, player censoring, "safety quip" auto-answer | Vote share; new "Last Lash" variants |
| Trivia Murder Party | 1–8 | Trivia then a _"Killing Floor"_ minigame whenever someone misses | Money for correct answers; wrong answers risk elimination |
| Guesspionage | 2–8 | Guess what % of people do/are something; others then bet over/under on your guess | Proximity to true %; audience surveyed live if >5 present |
| Fakin' It | 3–6 | **Local-play** social deduction: everyone but the Faker gets a physical-action instruction; Faker must infer it | Find the Faker / survive detection |
| Tee K.O. | 3–8 | Draw three images, write slogans, then pair random art + slogan into a T-shirt | Designs compete; vote-based scoring |

### Pack 4 (2017)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Fibbage 3 | 2–8 | As Fibbage + audience-added lies + two-blank Final Fibbage. Mode _"Enough About You"_ uses facts about the players | Truth + fooled |
| Survive the Internet | 3–8 | Your opinion gets quoted out of context to another player, who re-frames it as if posted on a given site | Vote-based |
| Monster Seeking Monster | 3–7 | Dating sim: message other disguised monsters; robot/audience fills gaps | Relationship/date outcomes |
| Bracketeering | 3–16 | Write prompt answers (2 each at 3–4 players, 1 each at 5–16), seeded into an 8- or 16-slot bracket | Tournament bracket votes across 3 rounds |
| Civic Doodle | 3–8 | Two players draw on the same canvas **simultaneously in real time**; crowd reacts with emoji | Crowd/emoji feedback then vote |

### Pack 5 (2018)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| YDKJ: Full Stream | up to 8 | YDKJ for streaming; text answers return ("Gibberish Question") | Money, screws |
| Split the Room | 3–8 | Fill a missing component of a yes/no hypothetical so answers split as evenly as possible | **Inverted**: most points for an even 50/50 split. Final round is multiple-choice |
| Mad Verse City | 3–8 | Fill rap prompts; TTS performs robot rap battles | Vote share of the bracket |
| Zeeple Dome | 1–6 | Physics slingshot arena combat vs aliens | Co-op money + power-ups |
| Patently Stupid | 3–8 | Write problems, get one randomly, invent + name + draw a solution, then pitch it | Funding/vote-based |

### Pack 6 (2019)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Trivia Murder Party 2 | 1–8 | Hotel sequel; new Killing Floor minigames (incl. a Quiplash round), items, endgame barrier question | Money + survival; leader sees a third answer option |
| Role Models | 3–6 | Personality test: vote a category, then match every player to an item in it | Majority-match points; "99% sure" flag doubles when right |
| Joke Boat | 3–8 | Brainstorm words up front, then complete joke stems using them; perform two at a time | Vote-based |
| Dictionarium | 3–8 | Invent a definition, then a synonym, then a sentence using it — 3 rounds | Vote-based |
| Push the Button | 4–10 | Spaceship social deduction: 1+ aliens among humans; timed ejection votes amid minigames | Survival/elimination |

### Pack 7 (2020)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Quiplash 3 | 3–8 | As Quiplash; "Last Lash" becomes **"Thriplash"** — each pair gets one prompt, three answers; host pairs with last place if odd | Vote share |
| The Devils and the Details | 3–8 | Co-op: a family of devils doing mundane chores under scenarios; many chores need verbal coordination | Cooperative net score over 3 "days" |
| Champ'd Up | 3–8 | Draw a champion and a challenger with names/skills, then face off per category | Vote share of the matchup |
| Talking Points | 3–8 | Create speech titles; a presenter improvises over unseen slides while others assist | Audience reaction/votes |
| Blather 'Round | 2–6 | Charades with **fixed sentences** as hints — you choose which canned hint to reveal | Points to presenter and correct guessers |

### Pack 8 (2021) — E10+ rated pack

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Drawful: Animate | 3–10 | Two-frame animation instead of a static drawing; 3 colours; double-down once per round | Truth + fooled, with double-down risk transfer |
| The Wheel of Enormous Proportions | 2–8 | Trivia earns wheel slices; place slices, spin, land on your slots. Winner spins the Winner Wheel, then the wheel answers a question you wrote at the start | Trivia + wheel economy; 20,000 pt threshold |
| Job Job | 3–10 | Answer icebreaker questions, then answer interview questions **using only words from others' answers** | Vote-based |
| The Poll Mine | 2–10 | Two teams, 8-option opinion poll; take turns opening doors marked by poll answers | Ranking accuracy: find top 3, then 2nd–4th, etc. |
| Weapons Drawn | 4–8 | Draw two murder weapons hiding a letter of your name; name an accomplice; kill and deduce | Detection/deduction scoring |

### Pack 9 (2022)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Fibbage 4 | 2–8 | Themed episodes, two-fact Final Fibbage, fan-submitted questions | Truth + fooled |
| Roomerang | 4–9 | Reality-show roles with defining traits; answer in character; winner gets elimination advantage | Voted responses; eliminated players return with a new trait |
| Junktopia | 3–8 | Buy a junk item (haggle can backfire), invent its fake name/history, then pitch to resell | Profit maximisation |
| Nonsensory | 3–8 | Guess where another player's text or drawing lands on a 1–10 scale or a % | Proximity |
| Quixort | 1–10 | Falling blocks must be sorted into correct order under a prompt. Teams, 3 rounds; single-player mode _Quixort Forever_ | Proximity/ordering accuracy |

### Pack 10 (2023)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Tee K.O. 2 | 3–8 | Better drawing tools; hoodies/tank tops; 4 slogan fonts; second round lets you redesign another's art | Bracket votes |
| Timejinx | 1–8 | Time-travel: guess the year of a historical moment; "side missions" (e.g. TimeHop) reduce your score | Closeness to the year (lower score better) |
| FixyText | 3–8 | Two groups type into one text message with **no backspace** — mistakes are permanent; then TTS reads it out | Vote-based on the chaos |
| Dodo Re Mi | 1–9 | Rhythm game: 32 public-domain, past-Jackbox and original songs; unlimited rounds | Rhythm accuracy per song |
| Hypnotorious | 4–8 | Hypnotised into a secret identity within a secret category; answer in character, then sort into 3 jars | Deduction/scoring by jar correctness |

### Pack 11 (2025)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| Doominate | 3–8 | Ruin nice things: pick a prompt (R1), write your own (R2), then *un*-ruin one (R3) | Votes per round |
| Hear Say | 2–8 | Record sounds with your **microphone** on a prompt; sounds are cut into a stock video | Votes per round |
| Cookie Haus | 3–8 | Make a cookie to a client's request: pick shape, draw, add sprinkles, name it | Votes |
| Suspectives | 4–8 | Pre-game surveys generate a crime; find the culprit from survey evidence — one piece is a false trail | Deduction |
| Legends of Trivia | 1–6 | **Co-op** RPG trivia: answer correctly to fight monsters; wrong answers let them hit back | Co-op gold targets per level |

### Pack 12 (2026)

| Game | Players | Core loop | Scoring engine |
|---|---|---|---|
| We Forgot a Card | 3–8 | Greeting-card factory: vote an occasion, choose a card front, write the inside; final round for talking plushies | Votes |
| MegaPals | 3–8 | Mind-meld: write many words per prompt, game hunts for matches between players; "MegaMatch" if everyone matches | Match points + likes on unmatched answers |
| Debate and Switch | 2–8 | Players write debate statements; a pair each pick sides (P1 picks two options, P2 picks one); debate | Vote-based per debate |
| Hyperface | 3–8 | Two prompts each round; pick a stock photo or selfie, warp/draw on it to match | Votes; final round can reuse prior photos |
| Idol Factions | 2–8 | Two teams, 3 rounds, sort answers into categories along paths | Correctness + first-to-finish bonus |

---

## Part 2 — Standalones & repackages

| Title | Year | Players | Notes |
|---|---|---|---|
| You Don't Know Jack (series) | 1995– | 1–4 | The ancestor of the format; money + screws |
| Fibbage (original) | 2014 | 2–8 | Pre-pack standalone that Fibbage XL expands |
| Lie Swatter (original) | 2014 | 1 | Single-player mobile app; pack version made it multiplayer |
| Quiplash | 2015 | 3–8 | The standalone original; XL/2/3 all extend it. **Our `fibbers.html` is closest to this family** |
| Drawful 2 | 2016 | 3–8 | 2 colours instead of 1, new prompts, custom prompts, 2021 localisation + moderation update |
| The Jackbox Party Starter | 2022 | — | Repackage: Quiplash 3, Tee K.O., Trivia Murder Party 2 (+moderation, subtitles, FR/DE/IT/ES) |
| The Jackbox Megapicker | 2024 | — | **Not a game** — a launcher across owned packs |
| The Jackbox Naughty Pack | 2024 | 3–8 each | Adult: Fakin' It All Night Long (adds remote play), Dirty Drawful (4 colours, emotes, undo, spicy prompts), Let Me Finish (2-speaker debate + draw, then one open floor jump-in) |
| The Jackbox Survey Scramble | 2024 | — | Built on Poll Mine; team modes over live, self-updating poll data |
| The Jackbox Party Essentials | 2026 | — | Netflix-exclusive: Drawful 2, Quiplash 3, Fibbage 4. Uses Netflix Game Controller app + QR, **not** room codes |
| Trivia Murder Party 3 | 2026 | — | Early access Sept 2026; 1.0 in 2027 |

---

## Part 3 — Patterns worth stealing (engineering view)

Grouping the 67 titles by the **input primitive** they need, because that's what determines what you
build once and reuse. Each pack only ever needs 2–3 of these.

### Response primitives

1. **Text write-in** — Quiplash family, Fibbage family, Dictionarium, Job Job, Doominate, We Forgot
   a Card, Survive the Internet, Debate and Switch, MegaPals, Joke Boat, Roomerang.
   *Cheapest primitive; our `fibbers.html` / `familytrivia.html` already cover it.*
2. **Drawing (static)** — Drawful family, Tee K.O. family, Champ'd Up, Patently Stupid, Cookie Haus,
   Bidiots. *One canvas component serves all of these.*
3. **Drawing (animated / real-time shared)** — Drawful: Animate (2 frames), Civic Doodle (two players
   same canvas), FixyText (shared text, no backspace). *Hardest; needs stroke batching.*
4. **Numeric guess / scale** — Guesspionage, Nonsensory, Timejinx, Split the Room.
5. **Ordering / sorting** — Quixort (falling blocks), Idol Factions (category paths), Poll Mine
   (rank reveal).
6. **Vote-only** — every judging game reduces to this: show N options, collect votes, award share.
7. **Social deduction** — Fakin' It, Push the Button, Weapons Drawn, Hypnotorious, Suspectives.
   *Needs asymmetric information per phone, plus a hidden-role state machine.*
8. **Microphone audio** — Hear Say, Talking Points, Junktopia/Patently Stupid/Joke Boat pitching.
   *Skip; expensive and needs review/moderation.*

### Scoring engines

| Engine | Rule | Used by |
|---|---|---|
| Vote share | points ∝ your share of votes in a head-to-head | Quiplash, Earwax, Mad Verse City, Champ'd Up, Let Me Finish |
| Truth + fooled | points for picking truth *plus* per player your lie fooled | Fibbage family, Drawful family |
| Proximity | points decay with distance from the true number/position | Guesspionage, Nonsensory, Timejinx, Quixort |
| Majority match | points for agreeing with the modal answer | Role Models, MegaPals |
| Bracket | seeded single-elimination vote tree | Bracketeering, Tee K.O. 2 |
| Survival | wrong answer sends you to a minigame/risk of elimination | Trivia Murder Party 1–3, Push the Button |
| Correct + speed | money for right answers, faster = more | YDKJ, Lie Swatter, Legends of Trivia |
| Inverted balance | reward the answer that splits the room most evenly | Split the Room |
| Economy | money, bids, haggling, profit | Bidiots, Junktopia |
| Cooperative net | shared score vs a target | Devils and the Details, Zeeple Dome, Legends of Trivia |
| Team accuracy | per-team correctness + speed bonus | Poll Mine, Quixort, Idol Factions |

The three engines that carry most of the catalogue are **vote share**, **truth + fooled**, and
**proximity**. Build those three scoring functions and roughly 40 of the 67 titles become variations
on content plus a phase graph.

### Player counts

- Minimum ever: 1 (Bomb Corp., Zeeple Dome, Quixort, Timejinx, Dodo Re Mi, Legends of Trivia, TMP).
- Max ever: 16 (Bracketeering); 100 for Lie Swatter; otherwise 6–10.
- Sweet spot across the catalogue: **3–8**. Most of our existing games target this correctly.

### TV vs phone split (universal)

- **Phone**: secret input, private choices, personal hand/role, voting. Never spoil shared reveals.
- **TV**: question display, shuffled answer wall, reveal theatre, scoreboard, TTS performance.
- The joke of nearly every Jackbox game lives in the **reveal transition**, not the input phase —
  worth over-investing in animation there.

---

## Part 4 — Gaps in this document

- **Survey Scramble modes**: only described generically on Wikipedia; individual mode rules unconfirmed.
- **Party Essentials**: content is a known repackage, but the Netflix controller flow differs from
  room codes and is not relevant to us.
- **Megapicker**: launcher only, no mechanics.
- **TMP3**: early access, rules still in flux.
- Per-game **exact round counts, timers and point values** are not in any public encyclopaedic
  source. Those need the actual games or their in-game tutorials; treat any numbers here as
  approximate.

## Part 5 — What this repo already covers

Measured against the 28 games in the repo, not against ambition. "Adjacent" means the
mechanic exists but the scoring engine or the joke is different — usually worth a separate
game rather than an extension.

| Archetype | Repo game | Verdict |
|---|---|---|
| Bluff trivia (Fibbage) | `fibbers` | **covered** |
| Write-in comedy, head-to-head vote share (Quiplash) | `bigmouth` | **covered** (new) |
| Judge-picks-funniest card play (CAH lineage) | `lastlaugh` | **covered** |
| Draw-and-guess race (skribbl/Pictionary) | `doodleparty` | **covered** |
| Drawing telephone (Telestrations) | `brokenpencil` | **covered** |
| Story + multiple-choice trivia | `familytrivia` | **covered** |
| Buzz-in trivia | `buzzin` | **covered** |
| Estimate + bet (Wits & Wagers) | `bestguess`, `oddsheep` | **covered** |
| Majority answer (Herd Mentality) | `herdmind` | **covered** |
| Category race (Scattergories) | `categoryclash` | **covered** |
| Word race (Boggle) | `letterstorm` | **covered** |
| Secret roles, moderator on TV (Werewolf) | `moonlightvillage` | **covered** |
| Auction / economy | `goinggone`, `cornerthemarket` | **covered** |
| Shedding + trick + classic card games | `lastcard`, `kingscorner`, `gofish`, `idoubtit`, `blackjack`, `liarsdice` | **covered** |
| Draw + fake captions (truth + fooled, on art) | `fauxgallery` | **covered** (new) |
| **Survival trivia (wrong answer costs you)** | — | **missing** |
| **Bracket of user-made artefacts** | — | **missing** (`bracket.js` exists, unused for this) |
| **Ordering / sorting under time** | — | **missing** |
| Co-operative score vs a target | `chorewars` | **covered** (new) |
| Inverted scoring (reward the even split) | `splitsville` | **covered** (new) |
| **Constrained writing (build a joke from supplied parts)** | — | **missing** |
| Monologue / improv for an audience | — | missing (needs voice; high effort) |
| Rhythm | — | missing (probably skip) |
| Microphone audio | — | missing (expensive: needs moderation) |

Four real gaps, all of them reachable with the primitives and engines documented in Part 3.
(`bigmouth`, `splitsville`, `glossary`, `fauxgallery` and `chorewars` have each closed one since
this table was first drawn up — a row only stays "missing" until a game actually exists.)

---

## Part 6 — Concepts that fill those gaps

Names, looks and words are **ours**; only the mechanic lineage is shared, which is the rule
this repo has followed throughout (`fibbers` ≠ Fibbage, `bigmouth` ≠ Quiplash, `doodleparty`
≠ skribbl). Effort ratings are my judgement, not measurements.

### 1. `fauxgallery` — draw it badly, title it beautifully  ✅ **BUILT** (`fauxgallery.html`)
*Lineage: the bluff-caption drawing game (Drawful family).* **3–8 players · Effort M**
Everyone gets a nonsense prompt and draws it on their phone; the TV shows each drawing and
everyone else types a **fake title**. Votes go to a title; you score for picking the real
prompt **and** for every player your lie fooled. Reuses `truth + fooled` — the engine
`fibbers` already has — but points it at art, which is the one thing the repo's drawing games
don't do.
*Look:* a dim gallery wall, each drawing hung in a cheap gilt frame; the real title revealed
as a brass plaque sliding into place.

### 2. `splitsville` — make the room disagree
*Lineage: filled-in hypothetical with inverted scoring.* **3–8 · Effort S**
Each player fills a missing half of a yes/no scenario, and the room votes yes or no. You want
the vote to land **as close to 50/50 as possible** — a lopsided question earns almost nothing.
The only engine in Part 3 the repo doesn't have, and it's the cheapest of the six because it
uses the write-in and vote primitives already in `bigmouth`.
*Look:* a hand-drawn seesaw that must balance; the needle slams to one side on a bad split.

### 3. `lastrites` — the wrong answer is the entertainment
*Lineage: survival trivia (Trivia Murder Party lineage).* **1–8 · Effort L**
Trivia where a wrong answer drops you onto a minigame floor rather than merely costing points;
miss twice and you're out, but you keep watching and your ghost can still affect the living.
This is the biggest build here because **each minigame is its own little game** — start with
two (a reflex tap and a one-word bluff) and add more over time.
*Look:* a creaky Victorian boarding house; paper-cut silhouettes, gaslight yellow, a host
who is visibly enjoying this too much.

### 4. `threadbare` — design a terrible garment
*Lineage: bracket of user-made artefacts (Tee K.O. lineage).* **3–8 · Effort M**
Draw one image, write three slogans, then the game pairs random art with random slogans and
you pick the combination; the results go through a **single-elimination bracket** on the TV.
`bracket.js` already exists, byes and round names included, so the new work is the pairing UI
and the reveal.
*Look:* a launderette / market stall; screen-printed ink, pegboard, cardboard price tags.

### 5. `sortshop` — put the world in order
*Lineage: ordering under time pressure (Quixort lineage).* **1–10, teams · Effort M**
Answers fall as blocks and each team drags them into the right order ("animals by leg count").
Score by how close each block lands. Uses the `proximity` engine, which `oddsheep` and
`bestguess` already prove out.
*Look:* a warehouse conveyor; crate stencils, hazard stripes, a foreman's clipboard.

### 6. `chorewars` — everyone loses together  ✅ **BUILT** (`chorewars.html`)
*Lineage: co-operative score against a target (Devils and the Details lineage).* **3–8 · Effort M**
A family of incompetents must complete a list of mundane chores before the day ends; several
chores need one player to *talk* another through a sequence, which is where the comedy is.
One shared score against a target, so the room wins or loses together — the engine the repo
has no version of, and a good change of pace from all the competition.
*Look:* a cutaway doll's house; wonky wallpaper, sticky-tape fixes, a clock that only goes
backwards.

### 7. `glossary` — words that don't exist
*Lineage: constrained writing (Dictionarium lineage).* **3–8 · Effort S**
Three rounds on one invented word: write its **definition**, then a **synonym**, then a
**sentence** using that synonym. Everyone votes each round; the joke compounds, and the final
round is funniest because it inherits the invented vocabulary.
*Look:* a leather-bound dictionary with the entries hand-corrected in biro; foxed paper,
red ink, library-card stamps.

### 8. `telltale` — one of you is not answering honestly
*Lineage: asymmetric-information deduction (Fakin' It / Insider lineage).* **4–8 · Effort M**
Everyone gets the same prompt except one player, who gets a subtly different one. Answers are
revealed together; the room argues, then votes. The saboteur scores for surviving, the room
scores for catching them.
*Look:* a pub quiz gone wrong; beer mats, a wonky projector, chalkboard scores.

**Suggested order:** `splitsville` and `glossary` (both small, both a new engine, both reuse
`bigmouth`'s phase machine), **then `fauxgallery` (done) and `threadbare` (the art games the repo
was missing), then the medium builds — `chorewars` is done, so `sortshop` and `telltale` remain —
with `lastrites` last because each minigame is its own project.

---

## Part 7 — The house visual language

The point of a style guide here is that it applies to games that have not been written yet, and
that it stops a new game drifting into the look that reads as machine-made.

**Do:**

- **Bold flat vector with a thick ink outline.** Every shape gets a consistent outline weight;
  the outline is what makes it read as drawn rather than rendered.
- **Tactile surfaces.** Paper, card stock, chalkboard, newsprint, pegboard, fabric. Surfaces
  want a texture (grain, foxing, halftone) and a slight rotation; nothing should sit perfectly
  square except the thing you want the eye to land on.
- **Deliberate imperfection.** Hand-set baselines, slightly rotated stickers, marker that
  overshoots its line. One or two per screen, not all over it.
- **One colour identity per game**, chosen before the layout: a dominant, one contrasting
  accent, one "paper" neutral. `bigmouth` = aubergine room, hot spotlight yellow, dirty cream.
- **Big type, high contrast.** TV text is read from a sofa: fat display headings, minimal body
  copy, no text below roughly 1vw at 1080p.
- **The reveal is the product.** Nearly every game in Part 1 lives or dies on the transition
  where the answer appears. Spend the animation budget there, not on the input screen.
- **Sound with edges.** Short, dry, percussive cues — clicks, stamps, gasps, a typewriter. Music
  is a bed, and ducking it under a sting is most of the perceived polish.

**Don't** (these are the tells that make a UI look generated):

- Glossy gradients, glassmorphism, soft ambient drop-shadows on everything.
- Smooth plastic 3D, bevels, and "premium" metallic renders.
- Uniform rounded-corner cards for every element with even spacing and no hierarchy.
- Emoji used as the primary illustration medium — fine as scene ambience (this repo does that
  well), not as the art direction.
- Centred everything, and stock-icon row footers.

**How it's already encoded here:** `llmwiki/animation-conventions.md` for motion, the ambient
`mountScene` figures for background life, `tvLobby` for the waiting screen, and the shared
control strip for consistent chrome. A new game should look like it belongs to that family
while owning its own palette.

**One boundary worth stating plainly.** Game *mechanics* are fair to study and reuse — that is
what Part 1 is for. Another studio's **mascots, host characters, logos and per-game show
branding** are not: copying those is what turns "inspired by" into infringement. Everything in
Part 6 is deliberately a mechanic with our own name, look and words.

## Sources

- [The Jackbox Party Pack — Wikipedia](https://en.wikipedia.org/wiki/The_Jackbox_Party_Pack) (primary
  source for titles, player counts and mechanics summaries)
- Pack ranking/commentary referenced in `gameideas.md`:
  [TheGamer](https://www.thegamer.com/every-jackbox-games-party-packs-best-ranked/) ·
  [whatNerd](https://whatnerd.com/every-jackbox-party-pack-ranked/)
- Netflix Essentials coverage: [The Verge](https://www.theverge.com/streaming/909415/netflix-games-jackbox-party-essentials)

## How this connects to the code

Three of the engines in Part 3 already exist in this repo — do not rebuild them:

- **Bracket** (Bracketeering, Tee K.O. 2) → [`bracket.js`](../bracket.js) —
  `makeBracket`/`nextMatch`/`reportWinner`/`roundName`, byes handled. See
  [elimination-modes.md](elimination-modes.md) for why a knockout bracket is *not* battle royale, and
  note the open item that `ticktacktoe.html` still carries its own copy.
- **Vote share / ranking** → `rankByScore` in `common.js`, plus the `mrank-*` podium block colours.
  See [podium-and-scoring.md](podium-and-scoring.md) so equal scores share a place.
- **Social deduction roles** → the asymmetric per-phone information pattern; check
  [shared-core.md](shared-core.md) for what `common.js` already gives you before adding a new
  hand-rolled connection layer (see also [connection-and-reconnect.md](connection-and-reconnect.md)).

Mapping to our own titles: `fibbers.html` sits on the **truth + fooled** engine (Fibbage/Drawful
family), `familytrivia.html` on **correct + speed**, `cornerthemarket.html` on the **economy**
engine, and `ticktacktoe.html`'s knockout mode on **bracket**. Anything in the 67 above that is pure
**vote share** or **proximity** is content work plus a phase graph, not new engineering.

