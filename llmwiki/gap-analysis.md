# 40 gaps between this repo and a Jackbox game

Written from the repo's own numbers, not from memory of what Jackbox looks like — I cannot see
their games, so anything below about *their* production values is a reasonable inference from how
commercial party games are made, not a measured claim. Ours are checked.

Repo baseline: 30 games, ~60,000 lines of game code, 8–12 players per game, content banks of
**40–100 hand-written strings**, audio that is **100% synthesised** (18 files create an
AudioContext, zero audio files), one shared emoji token pool, no accounts, no servers, no
telemetry beyond a coffee-button click.

## A. Production values — the biggest gap, and the least closable from here

1. **Character art.** Jackbox draws bespoke mascots per game; every game here shares one emoji pool.
2. **Voiceover.** Most Jackbox games have a host voice reading prompts and reacting; ours is silent text.
3. **Composed music.** Several distinct tracks per game, one per phase; we have one ambient pad plus per-game synth loops.
4. **Sound-design density.** Dozens of contextual stingers; ours is ~6–12 synth blips per game.
5. **Writing volume.** Staff comedy writers and hundreds of tested jokes; our banks are 40–100 strings.
6. **Typography.** Licensed display faces chosen per game; ours is Google Fonts.
7. **Reveal theatre.** Character acting and bespoke transitions; ours is CSS transforms and confetti.
8. **A presence.** Jackbox games have an on-screen host/barker with attitude; we have a header and a clock.
9. **Backdrops.** Built sets per game; ours is CSS gradients and borders standing in for a room.

## B. Content

10. **Prompt volume.** `fauxgallery` ships 40 prompts; a Drawful title ships many hundreds, so ours repeats within a couple of evenings.
11. **Variety within a game.** Jackbox rotates categories and round shapes; our rounds are the same shape each time.
12. **Pack curation.** Jackbox sells an *evening* of five complementary games; we have an unordered shelf of 30.
13. **No expansion path.** New prompts are a code edit and a commit; there is no content pack, no import, no editor.
14. **No tuned presets.** Round counts and timers are constants I picked; theirs are tuned on playtest data.

## C. Platform and scale

15. **Hosted servers.** Jackbox is server-authoritative; here the host's tab *is* the server, so a refresh ends the evening.
16. **NAT/relay.** Their infrastructure relays through their own servers; we depend on the free PeerJS broker plus STUN, so strict NATs and corporate wifi can simply fail.
17. **Audience mode.** Jackbox scales to hundreds or thousands of extra voters; we cap at 8–12 players.
18. **Streaming integration.** Twitch/YouTube audience participation and stream-safe layouts; none here.
19. **Native platforms.** Consoles, Smart TVs, Apple TV, Fire TV; here it is a browser or nothing.
20. **Accounts and identity.** Theirs persists across devices and sessions; ours is `localStorage`, per browser, per device.
21. **History and stats.** No leaderboards, no "we played this last week", no per-family history.
22. **Room-code namespace.** Four letters after a game prefix, with no global collision space and no reservation.

## D. Robustness

23. **Deliberate device switch.** We recover a seat after a refresh; we cannot move you to another phone mid-game on purpose.
24. **Version skew.** We *detect* a stale build; there is no forced-update path, only a nag.
25. **Lag awareness.** Turn timers are fixed; there is no measured-latency compensation and no per-player lag display beyond a connection badge.
26. **Session durability.** Nothing can resume a host who closed the laptop; a P2P room dies with its host.
27. **No offline/LAN mode.** The broker is a single point of failure for a family whose internet blips.

## E. Safety and moderation

28. **Write-in moderation.** Every answer a player types goes straight to the TV unmoderated; Jackbox has review and reporting for exactly this.
29. **Family-friendly filter.** No profanity filtering and no prompt gating for younger rooms.
30. **Report/block/conduct.** Nothing: no reporting, no blocking, no code of conduct in-product.
31. **Rating posture.** No age gating or equivalent of an ESRB/PEGI conversation; we rely on "it's a family game" framing.

## F. Accessibility

32. **Colour-vision simulation.** We audit contrast numerically (ahead of most of the industry, honestly), but we never simulate deuteranopia/protanopia to check a palette *reads*.
33. **Text scaling.** No large-text mode; sizes are fixed per layout.
34. **Screen-reader paths.** Canvas drawing games are inherently visual, and we offer no alternative input or narration.
35. **Calm mode.** Reduced motion is honoured; there is no reduced-audio or no-flashing option.

## G. UX and onboarding

36. **How-to-play per game.** Jackbox teaches each game in-product; we explain via home-screen copy and hope the captain read it.
37. **Pause/abort.** We have next/again; there is no pause, no graceful abandon-with-results, no "skip this round".
38. **Late joiners.** No seat reservation for "you're in for the next round" — a latecomer either fits the lobby or waits.

## H. Business and operations

39. **Telemetry.** We log a coffee-click. There is no data on where a room stalls, which prompt dies, or where people quit.
40. **Commercial scaffolding.** Payments, entitlements, support, refunds, DMCA process, privacy policy beyond a footer — none of it exists, and none of it needs to.

---

## What actually matters for a family game night

Five, in order: **NAT/relay reliability (16)**, **host-tab durability (15, 26)**, **prompt volume
(10, 12)**, **moderation of write-ins (28)**, and **onboarding (36)**. Those are the ones a room
feels tonight. Voiceover and bespoke art (1–9) would raise the ceiling but cannot be built from
here, and the repo's whole style — flat vector, hand-set type, deliberate imperfection — is a
coherent alternative to that ceiling rather than a failure to reach it.

## Where this repo is genuinely ahead

- **Test rigour.** 347 unit tests, three-device end-to-end specs over real P2P, a 29-game smoke
  suite, a 58-case home-screen contract, and a WCAG contrast audit across every game in both
  palettes. That is more automated verification than most commercial party games ship.
- **Zero friction.** No install, no account, no purchase, no launcher app: a URL and a phone.
- **Nothing leaves the room.** P2P means no answers, drawings or names on anyone's server.
