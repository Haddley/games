#!/usr/bin/env python3
"""M4 test phase: deterministic local results, Python snapshot mirror + tests,
and the player-path message updates for routed actions."""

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


# ---- C#: the local actor gets their result synchronously ----------------------
_p = os.path.join(BASE, "Assets/Factorium/Scripts/Factory/FactorySimulation.cs")
_s = open(_p, encoding="utf-8").read()
if "player.playerId == Networking.LocalPlayer.playerId)" not in _s:
    patch("Assets/Factorium/Scripts/Factory/FactorySimulation.cs", [
        ('''        private void SendActionResult(VRCPlayerApi player, int action, int amount, int item)
        {
            if (Utilities.IsValid(player))
                SendCustomNetworkEvent(NetworkEventTarget.All, nameof(ReceiveActionResult),
                    player.playerId, action, amount, item);
        }''',
         '''        private void SendActionResult(VRCPlayerApi player, int action, int amount, int item)
        {
            if (!Utilities.IsValid(player)) return;
            // The owner's own taps get their result straight back; everyone else's
            // arrives as an event broadcast so only the right phone reacts to it.
            if (Networking.IsOwner(gameObject)
                && player.playerId == Networking.LocalPlayer.playerId)
            {
                if (view != null) view.ApplyActionResult(action, amount, item);
                return;
            }
            SendCustomNetworkEvent(NetworkEventTarget.All, nameof(ReceiveActionResult),
                player.playerId, action, amount, item);
        }'''),
    ])

# ---- Python mirror: the world snapshot and three tests -------------------------
patch("tests/test_simulation.py", [
    ('''TESTS = [v for k, v in sorted(globals().items()) if k.startswith("test_")]''',
     '''# ---- M4: the multiplayer world snapshot, mirrored from the C# --------------
# The layout matches FactorySimulation.BuildWorldSnapshot byte for byte in shape:
# a 19-int header, then goals, totals, rate history, research, power nets, the
# ghost cell list, robot jobs, deposits; then one 27-int record per active cell
# (plus 8 belt slots for belts); then one 6-int record per ghost. The editor
# bridge's `snapshot:N` command round-trips the real C# format in play mode.
SNAP_MAGIC = 0x46414354
SNAP_HEADER = 19
SNAP_RECORD = 27
SNAP_GHOST_RECORD = 6
SNAP_MAX_BYTES = 280496          # VRChat's manual-sync serialization cap


def snapshot_build(sim):
    size = len(sim.buildings)
    belts = sum(1 for c in sim.active if is_belt(sim.buildings[c]))
    rate_len = len(sim.rate_history)
    tech_len = len(sim.researched)
    net_len = len(sim.net_supply)
    goal_len = len(sim.goal_counter)
    out = []
    a = out.append
    a(SNAP_MAGIC); a(WIDTH); a(DEPTH); a(sim.ticks); a(sim.layout_revision)
    a(len(sim.active)); a(len(sim.ghosts)); a(0)          # ghost revision (C# only)
    a(0)                                                  # plates produced (C# only)
    a(sim.goal_index); a(sim.iron_plates); a(sim.copper_plates); a(sim.gears)
    a(sim.cables); a(sim.circuits); a(sim.belt_items); a(sim.net_count)
    a(sim.current_tech); a(sim.rockets_launched)
    for i in range(goal_len): a(sim.goal_counter[i])
    for i in range(goal_len): a(sim.goal_target[i])
    for i in range(ITEM_COUNT): a(sim.produced_total[i])
    for i in range(ITEM_COUNT): a(sim.consumed_total[i])
    for i in range(len(sim.rate_cursor)): a(sim.rate_cursor[i])
    for i in range(len(sim.rate_filled)): a(sim.rate_filled[i])
    for v in sim.rate_history: a(v)
    for i in range(tech_len): a(1 if sim.researched[i] else 0)
    for i in range(tech_len): a(sim.tech_done[i])
    for i in range(POCKET_SIZE): a(1 if sim.unlocked[i] else 0)
    for i in range(tech_len): a(0)                        # trigger stack (C# only)
    for i in range(tech_len): a(0)                        # trigger count (C# only)
    for i in range(net_len): a(sim.net_supply[i])
    for i in range(net_len): a(sim.net_demand[i])
    for i in range(net_len): a(sim.net_satisfaction[i])
    for i in range(net_len): a(sim.net_delivered[i])
    cells = list(sim.ghosts)
    for i in range(MAX_GHOSTS): a(cells[i] if i < len(cells) else -1)
    for j in range(MAX_ROBOT_JOBS):
        job = sim.jobs[j] if j < len(sim.jobs) else None
        a(-1 if job is None else job["home"])
        a(-1 if job is None else job["target"])
        a(0 if job is None else job["type"])
        a(0 if job is None else 0)                        # start tick (C# only)
        a(0 if job is None else job["arrive"])
        a(0 if job is None else job["back"])
        a(0 if job is None or not job["built"] else 1)
        a(0 if job is None or not job["to_pocket"] else 1)
    for c in range(size): a(sim.deposit_remaining[c])
    for cell in sim.active:
        a(cell); a(sim.buildings[cell]); a(sim.directions[cell]); a(sim.progress[cell])
        a(sim.out_item[cell]); a(sim.out_count[cell]); a(sim.carried[cell])
        a(sim.active_recipe[cell]); a(sim.split_toggle[cell]); a(sim.split_filter[cell])
        a(sim.split_lane[cell]); a(sim.inserter_filter[cell]); a(sim.recipe_choice[cell])
        a(sim.fuel[cell]); a(sim.fuel_burn[cell]); a(sim.ug_pair[cell])
        a(sim.chest_bar[cell]); a(sim.split_priority[cell]); a(sim.rocket_parts[cell])
        a(0)                                              # launch tick (C# only)
        a(sim.robots_out[cell])
        for slot in range(IN_SLOTS): a(sim.in_item[sim.in_slot(cell, slot)])
        for slot in range(IN_SLOTS): a(sim.in_count[sim.in_slot(cell, slot)])
        if is_belt(sim.buildings[cell]):
            for slot in range(BELT_SLOTS): a(sim.belt_slots[sim.slot(cell, slot)])
    for cell in sim.ghosts:
        t, d, r, f = sim.ghosts[cell]
        a(cell); a(t); a(d); a(r); a(f); a(1 if cell in sim.ghost_claimed else 0)
    return out


def snapshot_apply(sim, data):
    size = len(sim.buildings)
    if not data or data[0] != SNAP_MAGIC or data[1] != WIDTH or data[2] != DEPTH:
        return False
    rate_len = len(sim.rate_history)
    tech_len = len(sim.researched)
    net_len = len(sim.net_supply)
    goal_len = len(sim.goal_counter)
    at = 3
    sim.ticks = data[at]; at += 1
    sim.layout_revision = data[at]; at += 1
    expect_active = data[at]; at += 1
    expect_ghosts = data[at]; at += 1
    if not (0 <= expect_active <= size and 0 <= expect_ghosts <= MAX_GHOSTS):
        return False
    at += 1                                               # ghost revision
    at += 1                                               # plates produced
    sim.goal_index = data[at]; at += 1
    sim.iron_plates = data[at]; at += 1
    sim.copper_plates = data[at]; at += 1
    sim.gears = data[at]; at += 1
    sim.cables = data[at]; at += 1
    sim.circuits = data[at]; at += 1
    sim.belt_items = data[at]; at += 1
    sim.net_count = data[at]; at += 1
    sim.current_tech = data[at]; at += 1
    sim.rockets_launched = data[at]; at += 1
    for i in range(goal_len): sim.goal_counter[i] = data[at]; at += 1
    for i in range(goal_len): sim.goal_target[i] = data[at]; at += 1
    for i in range(ITEM_COUNT): sim.produced_total[i] = data[at]; at += 1
    for i in range(ITEM_COUNT): sim.consumed_total[i] = data[at]; at += 1
    for i in range(len(sim.rate_cursor)): sim.rate_cursor[i] = data[at]; at += 1
    for i in range(len(sim.rate_filled)): sim.rate_filled[i] = data[at]; at += 1
    for i in range(rate_len): sim.rate_history[i] = data[at]; at += 1
    for i in range(tech_len): sim.researched[i] = data[at] != 0; at += 1
    for i in range(tech_len): sim.tech_done[i] = data[at]; at += 1
    for i in range(POCKET_SIZE): sim.unlocked[i] = data[at] != 0; at += 1
    at += tech_len * 2                                     # trigger stack and count
    for i in range(net_len): sim.net_supply[i] = data[at]; at += 1
    for i in range(net_len): sim.net_demand[i] = data[at]; at += 1
    for i in range(net_len): sim.net_satisfaction[i] = data[at]; at += 1
    for i in range(net_len): sim.net_delivered[i] = data[at]; at += 1
    at += MAX_GHOSTS                                       # ghost cell list, rebuilt below
    jobs = []
    for _j in range(MAX_ROBOT_JOBS):
        home = data[at]; at += 1
        target = data[at]; at += 1
        kind = data[at]; at += 1
        at += 1                                            # start tick
        arrive = data[at]; at += 1
        back = data[at]; at += 1
        built = data[at] != 0; at += 1
        to_pocket = data[at] != 0; at += 1
        if home >= 0:
            jobs.append({"home": home, "target": target, "type": kind, "arrive": arrive,
                         "back": back, "built": built, "to_pocket": to_pocket})
    sim.jobs = jobs
    for c in range(size): sim.deposit_remaining[c] = data[at]; at += 1
    for cell in range(size):
        sim.buildings[cell] = EMPTY
        sim.directions[cell] = 0
        sim.progress[cell] = 0
        sim.out_item[cell] = NONE
        sim.out_count[cell] = 0
        sim.carried[cell] = NONE
        sim.active_recipe[cell] = R_NONE
        sim.split_toggle[cell] = 0
        sim.split_filter[cell] = NONE
        sim.split_lane[cell] = 0
        sim.inserter_filter[cell] = NONE
        sim.recipe_choice[cell] = R_NONE
        sim.fuel[cell] = 0
        sim.fuel_burn[cell] = 0
        sim.ug_pair[cell] = -1
        sim.chest_bar[cell] = 0
        sim.split_priority[cell] = 0
        sim.rocket_parts[cell] = 0
        sim.robots_out[cell] = 0
        for slot in range(IN_SLOTS):
            sim.in_item[sim.in_slot(cell, slot)] = NONE
            sim.in_count[sim.in_slot(cell, slot)] = 0
        for slot in range(BELT_SLOTS):
            sim.belt_slots[sim.slot(cell, slot)] = NONE
    sim.active = []
    import bisect
    for _i in range(expect_active):
        if at + SNAP_RECORD > len(data):
            return False
        cell = data[at]; at += 1
        building = data[at]; at += 1
        direction = data[at]; at += 1
        if not (0 <= cell < size and DRILL <= building <= MAX_BUILDING and 0 <= direction <= 3):
            return False
        sim.buildings[cell] = building
        sim.directions[cell] = direction
        sim.progress[cell] = data[at]; at += 1
        sim.out_item[cell] = data[at]; at += 1
        sim.out_count[cell] = data[at]; at += 1
        sim.carried[cell] = data[at]; at += 1
        sim.active_recipe[cell] = data[at]; at += 1
        sim.split_toggle[cell] = data[at]; at += 1
        sim.split_filter[cell] = data[at]; at += 1
        sim.split_lane[cell] = data[at]; at += 1
        sim.inserter_filter[cell] = data[at]; at += 1
        sim.recipe_choice[cell] = data[at]; at += 1
        sim.fuel[cell] = data[at]; at += 1
        sim.fuel_burn[cell] = data[at]; at += 1
        sim.ug_pair[cell] = data[at]; at += 1
        sim.chest_bar[cell] = data[at]; at += 1
        sim.split_priority[cell] = data[at]; at += 1
        sim.rocket_parts[cell] = data[at]; at += 1
        at += 1                                            # launch tick
        sim.robots_out[cell] = data[at]; at += 1
        for slot in range(IN_SLOTS): sim.in_item[sim.in_slot(cell, slot)] = data[at]; at += 1
        for slot in range(IN_SLOTS): sim.in_count[sim.in_slot(cell, slot)] = data[at]; at += 1
        if is_belt(building):
            for slot in range(BELT_SLOTS): sim.belt_slots[sim.slot(cell, slot)] = data[at]; at += 1
        bisect.insort(sim.active, cell)
    sim.ghosts = {}
    sim.ghost_claimed = set()
    for _g in range(expect_ghosts):
        if at + SNAP_GHOST_RECORD > len(data):
            return False
        cell = data[at]; at += 1
        kind = data[at]; at += 1
        if not (0 <= cell < size and DRILL <= kind <= MAX_BUILDING and sim.buildings[cell] == EMPTY):
            return False
        d = data[at]; at += 1
        r = data[at]; at += 1
        f = data[at]; at += 1
        claimed = data[at] != 0; at += 1
        sim.ghosts[cell] = (kind, d, r, f)
        if claimed:
            sim.ghost_claimed.add(cell)
    return at == len(data)


def test_the_multiplayer_snapshot_round_trips_the_whole_world():
    sim = Sim(free_power=False)
    sim.fund()
    steam_plant(sim)
    sim.place(19, SMALL_POLE)
    sim.place(20, ROBOPORT)
    sim.inventory[CONSTRUCTION_ROBOT] = 2
    sim.insert_from_pocket(20, CONSTRUCTION_ROBOT, 2)
    small_build(sim)
    sim.capture_blueprint(8, 18)
    sim.paste_blueprint(40)
    sim.researched[0] = True
    sim.tech_done[1] = 3
    sim.current_tech = 1
    sim.produced_total[IRON_PLATE] = 12
    sim.consumed_total[COAL] = 7
    sim.rate_history[5] = 9
    sim.rate_cursor[1] = 4
    sim.rate_filled[1] = 10
    sim.rocket_parts[8] = 4
    sim.goal_counter[3] = 2
    sim.unlocked[6] = True
    for _ in range(20):
        sim.step()
    data = snapshot_build(sim)
    assert len(data) * 4 <= SNAP_MAX_BYTES, "the snapshot fits VRChat's manual-sync cap"
    fresh = Sim(free_power=False)
    fresh.fund()
    assert snapshot_apply(fresh, data), "the snapshot applies to a fresh client"
    assert fresh.ticks == sim.ticks and fresh.layout_revision == sim.layout_revision
    assert fresh.buildings == sim.buildings and fresh.directions == sim.directions
    assert fresh.active == sim.active
    assert fresh.belt_slots == sim.belt_slots
    assert fresh.in_item == sim.in_item and fresh.in_count == sim.in_count
    assert fresh.out_item == sim.out_item and fresh.out_count == sim.out_count
    assert fresh.carried == sim.carried and fresh.progress == sim.progress
    assert fresh.active_recipe == sim.active_recipe and fresh.recipe_choice == sim.recipe_choice
    assert fresh.fuel == sim.fuel and fresh.fuel_burn == sim.fuel_burn
    assert fresh.ug_pair == sim.ug_pair
    assert fresh.chest_bar == sim.chest_bar and fresh.split_priority == sim.split_priority
    assert fresh.split_toggle == sim.split_toggle and fresh.split_filter == sim.split_filter
    assert fresh.split_lane == sim.split_lane and fresh.inserter_filter == sim.inserter_filter
    assert fresh.rocket_parts == sim.rocket_parts
    assert fresh.deposit_remaining == sim.deposit_remaining
    assert fresh.ghosts == sim.ghosts and fresh.ghost_claimed == sim.ghost_claimed
    assert fresh.robots_out == sim.robots_out
    assert fresh.goal_index == sim.goal_index
    assert fresh.goal_counter == sim.goal_counter and fresh.goal_target == sim.goal_target
    assert fresh.produced_total == sim.produced_total and fresh.consumed_total == sim.consumed_total
    assert fresh.rate_history == sim.rate_history
    assert fresh.rate_cursor == sim.rate_cursor and fresh.rate_filled == sim.rate_filled
    assert fresh.researched == sim.researched and fresh.tech_done == sim.tech_done
    assert fresh.unlocked == sim.unlocked and fresh.current_tech == sim.current_tech
    assert fresh.net_count == sim.net_count
    assert fresh.net_supply == sim.net_supply and fresh.net_demand == sim.net_demand
    assert fresh.net_satisfaction == sim.net_satisfaction and fresh.net_delivered == sim.net_delivered
    assert fresh.iron_plates == sim.iron_plates and fresh.copper_plates == sim.copper_plates
    assert fresh.gears == sim.gears and fresh.cables == sim.cables and fresh.circuits == sim.circuits
    assert fresh.belt_items == sim.belt_items and fresh.rockets_launched == sim.rockets_launched
    assert len(fresh.jobs) == len(sim.jobs)
    for f, s in zip(fresh.jobs, sim.jobs):
        assert f["home"] == s["home"] and f["target"] == s["target"] and f["type"] == s["type"]
        assert f["arrive"] == s["arrive"] and f["back"] == s["back"]
        assert f["built"] == s["built"] and f["to_pocket"] == s["to_pocket"]


def test_the_snapshot_restores_a_disturbed_world():
    sim = Sim()
    sim.fund()
    sim.place(8, CHEST)
    sim.capture_blueprint(8, 8)
    sim.paste_blueprint(40)
    for _ in range(10):
        sim.step()
    data = snapshot_build(sim)
    sim.place(9, BELT)
    sim.remove(8)
    sim.ticks += 100
    assert snapshot_apply(sim, data)
    assert sim.buildings[8] == CHEST and sim.buildings[9] == EMPTY
    assert 40 in sim.ghosts


def test_the_snapshot_refuses_corruption():
    sim = Sim()
    sim.fund()
    data = snapshot_build(sim)
    assert not snapshot_apply(sim, data[:-1]), "a truncated snapshot is refused"
    bad = list(data)
    bad[0] = 0
    assert not snapshot_apply(sim, bad), "a wrong magic is refused"


TESTS = [v for k, v in sorted(globals().items()) if k.startswith("test_")]'''),
])

# ---- Player path: routed actions report their new request/result wording -------
patch("tests/player_path.sh", [
    ('check "Place on a splitter sets an item filter" "$B display" "Splitter filter: iron ore"',
     'check "Place on a splitter sets an item filter" "$B display" "Splitter filter change requested"'),
    ('check "Place on a selected inserter sets its filter" "$B display" "Inserter filter: moves only iron ore"',
     'check "Place on a selected inserter sets its filter" "$B display" "Inserter filter change requested"'),
    ('check "tapping in line with the last belt lays the whole run" "$B display" "Laid 5 belts"',
     'check "tapping in line with the last belt lays the whole run" "$B display" "Belt line requested"'),
    ('check "choosing a technology says what to feed the labs" "$B display" "Researching Automation"',
     'check "choosing a technology says what to feed the labs" "$B display" "Research requested: Automation"'),
    ('check "dragging across a chest goes under it" "$B display" "and 1 underground pair"',
     'check "dragging across a chest goes under it" "$B display" "Belt line requested"'),
    ('''check "a construction robot builds the ghost" "$B inspect:$PASTE" "building=2"

if [ $fails -eq 0 ]''',
     '''check "a construction robot builds the ghost" "$B inspect:$PASTE" "building=2"

# Multiplayer (M4): the world snapshot round-trips through a disturbance in the
# real C# (build, step, apply, restored). The action routing itself is exercised
# by every tap above, which now goes request -> owner apply -> result.
check "the world snapshot round-trips through a disturbance" "$B snapshot:3" "round trip ok"

if [ $fails -eq 0 ]'''),
])

print("patched %d sites" % OK)
