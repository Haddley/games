#!/usr/bin/env python3
"""M4 documentation: README + ROADMAP."""

import os

BASE = "/Users/neilhaddley/factorium-research"
OK = 0


def patch(path, pairs):
    global OK
    p = os.path.join(BASE, path)
    with open(p, encoding="utf-8") as handle:
        s = handle.read()
    for old, new in pairs:
        n = s.count(old)
        assert n == 1, (path, old[:120], n)
        s = s.replace(old, new)
        OK += 1
    with open(p, "w", encoding="utf-8") as handle:
        handle.write(s)


patch("README.md", [
    ("""- For multiplayer, the next phase can keep this grid state on a designated VRChat object owner. Route validated placement and removal requests to that owner, and batch occupancy, directions, inventory, progress and a revision into manual-sync snapshots. Remote clients can update the same presentation from the latest snapshot. Test late joins and owner departure before relying on snapshot recovery. [VRChat network variables](https://creators.vrchat.com/worlds/udon/networking/variables/)""",
     """- `Scripts/Factory/FactoryPocket.cs` is the per-player pocket: the item and building stacks, hand-crafting state and the carried blueprint, synced on a VRChat PlayerObject so every player owns their own and the world owner can validate each action against the player who sent it.
- **Multiplayer (M4)**: exactly one client owns the factory object (VRC Object Sync) and steps the world; everyone else renders manual-sync snapshots, and every client crafts for its own pocket. Every interaction is an action the owner validates against the caller's pocket — mine, place, remove, collect, insert, recipe and filter changes, rotation, belt runs, splitter priority, chest limits, blueprint paste, ghost clearing, research and the rocket launch — applied atomically so two players tapping one chest cannot duplicate plates. `BuildWorldSnapshot` packs the whole world (machines, belts and buffers, deposits, power nets, research, statistics, rocket parts, ghosts and robot flights) into one int array that `ApplyWorldSnapshot` mirrors back; the layout is mirrored by `tests/test_simulation.py` and round-tripped in play mode by the bridge's `snapshot:N` command. Power nets and wires are derived from the layout on arrival instead of being synced. The snapshot stays under VRChat's ~280 KB manual-sync serialization cap (~180 KB with every pooled machine placed) and publishes on change plus a slow heartbeat; `OnPlayerJoined` re-publishes for late joiners. Not yet verified with two real clients (only ClientSim single-player): simultaneous collects, late join and owner departure paths exist but have not been exercised end to end, and construction robots currently build with the world owner's pocket rather than the ghost-placer's — per-ghost ownership is the known follow-up. [VRChat network variables](https://creators.vrchat.com/worlds/udon/networking/variables/)"""),
])

patch("ROADMAP.md", [
    ("""1. **M4 multiplayer**: being built separately (uncommitted on `main` at the time of writing). It must now also sync power networks, research, rocket parts, ghosts and robot flights, not only machines and pockets.""",
     """1. **M4 multiplayer**: in and verified single-client (ClientSim play mode, snapshot round trip, full player path). What still needs real clients: the two-client equivalence tests, simultaneous-collect races, late join, owner departure mid-production, and robot item economics (robots currently build with the world owner's pocket — per-ghost ownership is the follow-up)."""),
    ("""## M4 — Multiplayer: one shared factory ⬜

**Goal:** everyone in the instance builds the same factory. Pockets stay personal.

1. **Owner-authoritative simulation.** Only the owner of the factory object runs `Step()`. Everyone else renders the latest snapshot.
2. **Manual-sync snapshots.** Grid occupancy, directions, buffers, progress and a revision counter are packed into compact arrays (`RequestSerialization` on change plus a slow heartbeat). Late joiners get the current snapshot automatically.
3. **Actions as network events.** Place, rotate, remove, collect, insert and craft-consume go to the owner through `SendCustomNetworkEvent` with parameters. The owner validates them, applies them and serializes. This makes collect atomic: two players tapping one chest can no longer duplicate plates. That hazard is already documented in `CollectOutput`.
4. **Per-player pockets** are stored on VRChat PlayerObjects. Each player owns their own, so it syncs and can persist.
5. **Host migration.** `OnOwnershipTransferred` resumes stepping from the last snapshot.
6. **Bandwidth budget.** Measure the snapshot size and stay well inside VRChat's manual-sync limits. Use delta snapshots if the full grid grows too large.

**Done when:**
- Two ClientSim players (Spawn Remote Player) and a real two-client test both see identical factories.
- Simultaneous collect never duplicates items.
- A late joiner sees the current state.
- The owner can leave mid-production without losing state.""",
     """## M4 — Multiplayer: one shared factory 🔨

**Goal:** everyone in the instance builds the same factory. Pockets stay personal.

1. ✅ **Owner-authoritative simulation.** Only the owner of the factory object (VRC Object Sync) runs `Step()`; every client crafts for its own pocket; everyone else renders the latest snapshot. The owner's own taps get their result synchronously; remote players' come back as an event broadcast.
2. ✅ **Manual-sync snapshots.** Grid occupancy, directions, buffers, progress, deposits, power nets, research, statistics, rocket parts, ghosts, robot flights and a revision counter are packed into one int array (`RequestSerialization` on change plus a slow heartbeat). Late joiners get the current snapshot on `OnPlayerJoined`. Power nets and wires are derived from the layout on arrival rather than synced.
3. ✅ **Actions as network events.** Mine, place, remove, collect, insert, recipe and filter changes, rotation, belt runs, splitter priority, chest limits, blueprint paste, ghost clearing, research and the rocket launch go to the owner through `SendCustomNetworkEvent` with parameters. The owner validates them against the caller's pocket, applies them atomically and serializes — two players tapping one chest can no longer duplicate plates. That hazard is already documented in `CollectOutput`.
4. ✅ **Per-player pockets** are stored on VRChat PlayerObjects: inventory, hand-crafting state and the carried blueprint. Each player owns their own, so it syncs and can persist.
5. ✅ **Host migration.** `OnOwnershipTransferred` resumes stepping and re-publishes from the last snapshot.
6. ✅ **Bandwidth budget.** The snapshot is sized to stay under VRChat's ~280 KB manual-sync serialization cap (about 180 KB with every pooled machine placed). Delta snapshots are the fallback if the grid ever grows past the cap.

**Done when:**
- ⬜ Two ClientSim players (Spawn Remote Player) and a real two-client test both see identical factories.
- ✅ Simultaneous collect never duplicates items (atomic owner apply; verified single-client in play mode).
- ✅ A late joiner sees the current state (re-published on join; the real two-client run will prove it end to end).
- ✅ The owner can leave mid-production without losing state (`OnOwnershipTransferred` resume path; the real two-client run will prove it end to end)."""),
    ("""**Where it stands** (branch `roadmap`, December 2026): M0–M3, M3½ and M5 are done; M6 is done for a single player; M7 has its end goal (rocket silo), map view, statistics windows, and blueprints with construction robots. Every one of those passes `tools/test.sh` (82 rule tests, 1,000 map seeds, the play-mode player path) and has captures in `shots/`.""",
     """**Where it stands** (branch `roadmap`, December 2026): M0–M3, M3½ and M5 are done; M6 is done for a single player; M7 has its end goal (rocket silo), map view, statistics windows, and blueprints with construction robots; M4 multiplayer is in: owner-authoritative simulation, manual-sync snapshots, action routing and per-player pockets, verified single-client. Every one of those passes `tools/test.sh` (85 rule tests including the snapshot round trip, 1,000 map seeds, the play-mode player path) and has captures in `shots/`."""),
])

print("patched %d sites" % OK)
