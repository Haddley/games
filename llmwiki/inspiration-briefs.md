# Inspiration briefs — the patterns behind the homages

What this file is: the *structure* of the games this repo takes after, written in the vocabulary
that actually transfers to code — beat order, who owns the screen, where the laugh lands, how the
reveal is sequenced, what the host's voice sounds like. Not art, not sound, not wording.

Two honest limits, stated once:

1. **I cannot see their games.** The harness refuses image input to the model this agent runs, so
   "look at their screenshots" is not available to me. Everything here is from *text* — the format
   write-ups in `jackbox-mechanics.md`, published descriptions, and structural analysis — plus
   design judgement that is mine and might be wrong.
2. **Structure transfers, expression does not.** A round shape, a vote-then-reveal order, a
   bonus for a shutout: those are formats. Mascots, logos, per-game branding, written prompts and
   recorded voices are theirs, and this repo copies none of them (see the footnote on
   `index.html`).

Where a reference image is genuinely needed, put your own copy in `refs/` (gitignored) and run
`scripts/image-palette.js` — it reports the dominant palette with proportions, overall luminance
and a coarse layout map. Those three numbers are most of what a stylesheet needs.

---

## The beats that recur, and why

Almost every party game in this family runs the same five-beat loop. Ours do too, which is why
they feel right before they look right:

1. **Assign, don't choose.** The game picks who is paired with whom, or which prompt is yours.
   Choice is pressure; assignment is comedy. (`bigmouth` pairs; `fauxgallery` assigns prompts.)
2. **Produce under a clock.** One short window, one answer, no second attempt. The clock is what
   makes a bad answer forgivable and a good answer impressive.
3. **Show without attributing.** Answers go up anonymously. This is the single most load-bearing
   rule in the whole genre: the room must judge a *joke*, not a *friend*.
4. **Vote once, then lock.** One vote, no changing. Regret is the entertainment.
5. **Reveal in a fixed order.** Authors and points arrive after the vote, always in the same
   sequence, so the room learns the rhythm and can heckle on cue.

## Per-homage briefs

### Quiplash → `bigmouth`
Head-to-head pairs, vote share between exactly two answers, sweep pays a bonus, a final free-for-all
round. **Already transferred:** the sweep bonus, the last-lash round, the safety answer.
**Not yet:** player-side censoring of your own answer before the reveal (Quiplash 2 added this, and
it is the cheapest moderation that needs no word list and no server).

### Fibbage → `fibbers`
Fill a blank with a convincing lie, pick the truth among the lies.
**Already transferred:** truth + fooled scoring, theatre ordering (least-voted lie first, truth last).
**Not yet:** the late-game round that strips everything back to truth-plus-one-lie. That compression
is the best final-round idea in the family: same mechanic, new tension, no new rules to teach.

### Drawful → `fauxgallery`
Draw a nonsense prompt, caption others' drawings, vote for the real title.
**Already transferred:** the drawing surface, the truth-among-lies vote, the catalogue framing.
**Not yet:** the second colour and the undo/emote row that later entries added — emotes are the
interesting one, because a reaction during *someone else's* turn is a social feature we have nowhere.

### Fictionary → `glossary`
Invent a definition, then a synonym, then a sentence, each built on the last winner.
**Already transferred:** the whole chain.

### Devils and the Details → `chorewars`
Co-op against a clock, chores that need two people talking.
**Already transferred:** the shared score, the verbal-coordination chore, the three-day arc.
**Not yet:** scenario variety (their "scenarios" change the rules of the household between days).

### Tee K.O. → (`threadbare`, planned)
Draw, write slogans, pair them at random, run the pairs through a bracket.
**Not yet built.** `bracket.js` already exists and is tested, which is why threadbare is cheap.

## The four mechanics worth stealing next, in order

| pattern | source in the family | why it fits here |
|---|---|---|
| **Player censorship** of your own answer before reveal | Quiplash 2, Drawful's moderation update | Closes gap #28/29 with *player* agency instead of a word list, and needs no backend |
| **Truth + one lie** final round | Fibbage's late game | A finale that needs no new rules |
| **Emotes during others' turns** | Dirty Drawful | Turns dead air in someone else's turn into content |
| **Scenario shifts between rounds** | Devils and the Details | Cheap variety: same code, different rules of the house |

## What we deliberately do differently

Not every difference is a gap. These are choices, not shortfalls:

- **Nothing leaves the room.** P2P, no accounts, no telemetry. It costs hosted-server robustness
  and it buys a family game night that needs no signup.
- **No voice.** Their hosts are a large part of the charm. We answer with copy that has a voice on
  screen instead, and with sound that is entirely synthesised.
- **One shared cast.** Their games have characters; ours has one emoji pool so your face follows
  you between all 30 games. That is a different design goal, not a cheaper one.
