#!/usr/bin/env python3
"""M4 multiplayer port onto the roadmap branch of factorium-research.

Anchored, assert-counted patches across:
  FactoryPocket.cs            (new: per-player pocket + blueprint, manual sync)
  FactorySimulation.cs        (Manual sync, world snapshot, action routing)
  FactoryView.cs              (all world mutations routed through Request*)
  FactoriumPrototypeBuilder.cs(VRC Object Sync, pocket template, program)
  FactoriumBridge.cs          (snapshot round-trip debug command)
"""

import os
import sys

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


def write(path, content):
    global OK
    p = os.path.join(BASE, path)
    with open(p, "w", encoding="utf-8") as handle:
        handle.write(content)
    OK += 1


# ---------------------------------------------------------------- FactoryPocket
write("Assets/Factorium/Scripts/Factory/FactoryPocket.cs", '''using UdonSharp;
using UnityEngine;
using VRC.SDK3.UdonNetworkCalling;
using VRC.SDKBase;

namespace Factorium
{
    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]
    public class FactoryPocket : UdonSharpBehaviour
    {
        // ---- Per-player state: the pocket (items + buildings), hand crafting and
        // the blueprint being carried. The world owner reads the synced copies to
        // validate and apply a player's actions; each client captures its own
        // values into them, so a pocket is never the world's to tick.
        [UdonSynced, HideInInspector] public bool initialized;
        [UdonSynced, HideInInspector] public int[] inventory;
        [UdonSynced, HideInInspector] public int[] craftedTotal;
        [UdonSynced, HideInInspector] public int[] craftJobs;
        [UdonSynced, HideInInspector] public int craftJobCount;
        [UdonSynced, HideInInspector] public int craftRecipe = -1;
        [UdonSynced, HideInInspector] public int craftProgress;
        [UdonSynced, HideInInspector] public int craftQueued;
        [UdonSynced, HideInInspector] public bool craftStarted;
        [UdonSynced, HideInInspector] public bool craftInterrupted;
        [UdonSynced, HideInInspector] public int blueprintWidth;
        [UdonSynced, HideInInspector] public int blueprintDepth;
        [UdonSynced, HideInInspector] public int[] blueprintType;
        [UdonSynced, HideInInspector] public int[] blueprintDir;
        [UdonSynced, HideInInspector] public int[] blueprintRecipe;
        [UdonSynced, HideInInspector] public int[] blueprintFilter;

        public FactorySimulation factory;

        private bool bound;
        private bool dirty;
        private float syncElapsed;
        public float syncInterval = 1f;

        private void Start()
        {
            if (!Utilities.IsValid(factory))
            {
                Debug.LogError("FactoryPocket needs a FactorySimulation reference.");
                return;
            }
            if (Networking.IsOwner(gameObject) && !initialized)
            {
                // Factorio's freeplay kit: the same starter the world simulation
                // uses, so a fresh pocket and a fresh world agree.
                inventory = new int[FactorySimulation.PocketSize];
                inventory[FactorySimulation.IronPlate] = factory.startingIron;
                inventory[FactorySimulation.BuildingStack + FactorySimulation.Drill] = 1;
                inventory[FactorySimulation.BuildingStack + FactorySimulation.Furnace] = 1;
                craftedTotal = new int[FactorySimulation.PocketSize];
                craftJobs = new int[FactorySimulation.CraftQueueSize];
                craftRecipe = -1;
                blueprintType = new int[FactorySimulation.BlueprintMax * FactorySimulation.BlueprintMax];
                blueprintDir = new int[FactorySimulation.BlueprintMax * FactorySimulation.BlueprintMax];
                blueprintRecipe = new int[FactorySimulation.BlueprintMax * FactorySimulation.BlueprintMax];
                blueprintFilter = new int[FactorySimulation.BlueprintMax * FactorySimulation.BlueprintMax];
                initialized = true;
                dirty = true;
            }
            BindIfLocalOwner();
        }

        private void Update()
        {
            BindIfLocalOwner();
            if (!bound || !Networking.IsOwner(gameObject)) return;
            CaptureLocalState();
            syncElapsed += Time.deltaTime;
            if (!dirty || syncElapsed < Mathf.Max(0.1f, syncInterval)) return;
            syncElapsed = 0f;
            dirty = false;
            RequestSerialization();
        }

        public override void OnDeserialization()
        {
            if (Networking.IsOwner(gameObject)) return;
            BindIfLocalOwner();
        }

        private void BindIfLocalOwner()
        {
            if (bound || !initialized || !Networking.IsOwner(gameObject)) return;
            VRCPlayerApi localPlayer = Networking.LocalPlayer;
            if (!Utilities.IsValid(localPlayer)) return;
            if (inventory == null || inventory.Length != FactorySimulation.PocketSize
                || craftJobs == null || craftJobs.Length != FactorySimulation.CraftQueueSize
                || craftedTotal == null || craftedTotal.Length != FactorySimulation.PocketSize
                || blueprintType == null
                || blueprintType.Length != FactorySimulation.BlueprintMax * FactorySimulation.BlueprintMax)
            {
                Debug.LogError("FactoryPocket has invalid synchronized data.");
                return;
            }
            factory.BindLocalPocket(this);
            bound = true;
            dirty = true;
        }

        /// The simulation mutates the shared arrays directly (they are aliased), so
        /// the scalars are the change signal; MarkDirty covers the arrays.
        private void CaptureLocalState()
        {
            if (craftJobCount == factory.craftJobCount
                && craftRecipe == factory.craftRecipe
                && craftProgress == factory.craftProgress
                && craftQueued == factory.craftQueued
                && craftStarted == factory.craftStarted
                && craftInterrupted == factory.craftInterrupted
                && blueprintWidth == factory.blueprintWidth
                && blueprintDepth == factory.blueprintDepth) return;

            craftJobCount = factory.craftJobCount;
            craftRecipe = factory.craftRecipe;
            craftProgress = factory.craftProgress;
            craftQueued = factory.craftQueued;
            craftStarted = factory.craftStarted;
            craftInterrupted = factory.craftInterrupted;
            blueprintWidth = factory.blueprintWidth;
            blueprintDepth = factory.blueprintDepth;
            dirty = true;
        }

        public void MarkDirty()
        {
            if (Networking.IsOwner(gameObject)) dirty = true;
        }

        [NetworkCallable(maxEventsPerSecond: 12)]
        public void ApplyInventoryFromAuthority(int[] updatedInventory)
        {
            VRCPlayerApi caller = NetworkCalling.CallingPlayer;
            if (!Utilities.IsValid(caller) || !Utilities.IsValid(factory)
                || !Networking.IsOwner(caller, factory.gameObject)
                || !Networking.IsOwner(gameObject)) return;
            if (updatedInventory == null || updatedInventory.Length != FactorySimulation.PocketSize)
            {
                Debug.LogError("Factory authority sent an invalid pocket inventory.");
                return;
            }
            inventory = updatedInventory;
            bound = false;
            BindIfLocalOwner();
            MarkDirty();
        }
    }
}
''')

# ----------------------------------------------------------- FactorySimulation
patch("Assets/Factorium/Scripts/Factory/FactorySimulation.cs", [
    # Usings and sync mode.
    ('''using UdonSharp;
using UnityEngine;
''', '''using UdonSharp;
using UnityEngine;
using VRC.SDK3.UdonNetworkCalling;
using VRC.SDKBase;
using VRC.Udon.Common.Interfaces;
'''),
    ('''    [UdonBehaviourSyncMode(BehaviourSyncMode.None)]''',
     '''    [UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]'''),

    # Multiplayer fields and action ids, after the robot pacing field.
    ('''        public int robotTicksPerTile = 4;''',
     '''        public int robotTicksPerTile = 4;

        // ---- Multiplayer (M4) -------------------------------------------------
        /// The whole world, serialised for manual sync: public so the editor
        /// bridge can exercise the round trip, synced so every client renders it.
        [UdonSynced, HideInInspector] public int[] worldSnapshot;
        public float snapshotInterval = 2f;

        private const int SnapshotMagic = 0x46414354;
        private const int SnapshotHeaderSize = 19;
        private const int SnapshotRecordSize = 27;
        private const int SnapshotGhostRecordSize = 6;

        /// Action ids shared with the view so result messages can name them.
        public const int ActionMine = 1;
        public const int ActionPlace = 2;
        public const int ActionRemove = 3;
        public const int ActionCollect = 4;
        public const int ActionInsert = 5;
        public const int ActionCycleRecipe = 6;
        public const int ActionSetInserterFilter = 7;
        public const int ActionSetSplitterFilter = 8;
        public const int ActionSetRecipe = 9;
        public const int ActionRotate = 10;
        public const int ActionBeltLine = 11;
        public const int ActionSetSplitPriority = 12;
        public const int ActionSetChestLimit = 13;
        public const int ActionClearGhost = 14;
        public const int ActionPasteBlueprint = 15;
        public const int ActionLaunchRocket = 16;
        public const int ActionStartResearch = 17;

        private float syncElapsed;
        private bool worldDirty = true;
        private FactoryPocket localPocket;'''),

    # Initialize: fresh networking state.
    ('''            rocketsLaunched = 0;
            blueprintType = new int[BlueprintMax * BlueprintMax];''',
     '''            rocketsLaunched = 0;
            worldSnapshot = new int[0];
            localPocket = null;
            syncElapsed = 0f;
            worldDirty = true;
            blueprintType = new int[BlueprintMax * BlueprintMax];'''),

    # Update: one owner steps the world; every client crafts for its pocket.
    ('''        private void Update()
        {
            elapsed += Time.deltaTime;
            float interval = Mathf.Max(0.01f, tickSeconds);
            if (elapsed < interval) return;
            elapsed = Mathf.Min(elapsed - interval, interval);
            Step();
            view.Refresh();
        }''',
     '''        private void Update()
        {
            float delta = Time.deltaTime;
            elapsed += delta;
            syncElapsed += delta;
            float interval = Mathf.Max(0.01f, tickSeconds);
            if (elapsed >= interval)
            {
                elapsed = Mathf.Min(elapsed - interval, interval);
                // Exactly one client owns and steps the world; every client crafts
                // for its own pocket, so crafting ticks everywhere.
                if (Networking.IsOwner(gameObject))
                {
                    Step();
                    worldDirty = true;
                }
                if (localPocket != null) StepCraft();
                if (view != null) view.Refresh();
            }

            TryBindLocalPocket();
            if (Networking.IsOwner(gameObject) && worldDirty
                && syncElapsed >= Mathf.Max(interval, snapshotInterval))
            {
                PublishWorldSnapshot();
            }
        }

        public override void OnDeserialization()
        {
            // The owner's live arrays are authoritative (and hold per-owner scratch
            // like power credits that the snapshot deliberately does not carry);
            // only remote clients apply the snapshot.
            if (Networking.IsOwner(gameObject)) return;
            if (!ApplyWorldSnapshot())
            {
                Debug.LogError("Factory received an invalid shared-state snapshot.");
                return;
            }
            if (view != null) view.Refresh();
        }

        public override void OnPlayerJoined(VRCPlayerApi player)
        {
            if (Networking.IsOwner(gameObject)) PublishWorldSnapshot();
        }

        public override void OnOwnershipTransferred(VRCPlayerApi player)
        {
            if (!Utilities.IsValid(player) || !Utilities.IsValid(Networking.LocalPlayer)
                || player.playerId != Networking.LocalPlayer.playerId) return;
            syncElapsed = Mathf.Max(0.01f, Mathf.Max(tickSeconds, snapshotInterval));
            worldDirty = true;
            PublishWorldSnapshot();
        }'''),

    # Step: crafting now lives in Update so remote clients can craft.
    ('''            ticks++;
            StepCraft();
            StepPower();''',
     '''            ticks++;
            StepPower();'''),

    # Hand-crafting stats belong to the world owner: remote crafters would be
    # overwritten by the next snapshot otherwise (see StepCraft too).
    ('''        private void CountHandUse(int r, int sign)
        {
            if (handInA[r] > 0 && handInA[r] < ItemCount) consumedTotal[handInA[r]] += sign * handCountA[r];
            if (handInB[r] > 0 && handInB[r] < ItemCount) consumedTotal[handInB[r]] += sign * handCountB[r];
            if (handInC[r] > 0 && handInC[r] < ItemCount) consumedTotal[handInC[r]] += sign * handCountC[r];
        }''',
     '''        private void CountHandUse(int r, int sign)
        {
            if (!Networking.IsOwner(gameObject)) return;
            if (handInA[r] > 0 && handInA[r] < ItemCount) consumedTotal[handInA[r]] += sign * handCountA[r];
            if (handInB[r] > 0 && handInB[r] < ItemCount) consumedTotal[handInB[r]] += sign * handCountB[r];
            if (handInC[r] > 0 && handInC[r] < ItemCount) consumedTotal[handInC[r]] += sign * handCountC[r];
        }'''),
    ('''            craftedTotal[handOutput[r]] += handOutputCount[r];
            if (handOutput[r] < ItemCount) producedTotal[handOutput[r]] += handOutputCount[r];''',
     '''            craftedTotal[handOutput[r]] += handOutputCount[r];
            if (Networking.IsOwner(gameObject) && handOutput[r] < ItemCount)
                producedTotal[handOutput[r]] += handOutputCount[r];'''),

    # Pocket-change signals: the synced pocket follows each mutation.
    ('''            if (queued > 0) craftInterrupted = false;
            StartNextCraft();
            return queued;''',
     '''            if (queued > 0) craftInterrupted = false;
            StartNextCraft();
            if (queued > 0) MarkPocketDirty();
            return queued;'''),
    ('''            craftJobCount = 0;
            craftStarted = false;
            craftProgress = 0;
            craftRecipe = -1;
            craftQueued = 0;
        }''',
     '''            craftJobCount = 0;
            craftStarted = false;
            craftProgress = 0;
            craftRecipe = -1;
            craftQueued = 0;
            MarkPocketDirty();
        }'''),
    ('''            craftProgress++;
            if (craftProgress < handTicks[r]) return;''',
     '''            craftProgress++;
            MarkPocketDirty();
            if (craftProgress < handTicks[r]) return;'''),
    ('''            depositRemaining[cell]--;
            inventory[depositItem[cell]]++;
            return true;''',
     '''            depositRemaining[cell]--;
            inventory[depositItem[cell]]++;
            MarkPocketDirty();
            return true;'''),
    ('''            handInserting = false;
            return moved;''',
     '''            handInserting = false;
            if (moved > 0) MarkPocketDirty();
            return moved;'''),
    ('''            inventory[BuildingStack + ItemOf(building)]--;
            buildings[cell] = building;
            if (ghostType[cell] != Empty && !ghostClaimed[cell]) ClearGhost(cell);
            Activate(cell);''',
     '''            inventory[BuildingStack + ItemOf(building)]--;
            buildings[cell] = building;
            if (ghostType[cell] != Empty && !ghostClaimed[cell]) ClearGhost(cell);
            Activate(cell);
            MarkPocketDirty();'''),
    ('''                    jobBuilt[j] = true;
                    int type = jobType[j];
                    inventory[BuildingStack + type]++;''',
     '''                    jobBuilt[j] = true;
                    int type = jobType[j];
                    inventory[BuildingStack + type]++;
                    MarkPocketDirty();'''),
    ('''                if (ticks >= jobReturn[j])
                {
                    jobHome[j] = -1;
                    if (jobToPocket[j]) inventory[ConstructionRobot]++;
                    else robotsOut[home]--;
                }''',
     '''                if (ticks >= jobReturn[j])
                {
                    jobHome[j] = -1;
                    if (jobToPocket[j]) inventory[ConstructionRobot]++;
                    else robotsOut[home]--;
                    MarkPocketDirty();
                }'''),
    ('''                ghostClaimed[best] = true;
                inventory[BuildingStack + ghostType[best]]--;''',
     '''                ghostClaimed[best] = true;
                inventory[BuildingStack + ghostType[best]]--;
                MarkPocketDirty();'''),
    ('''            inventory[item] += count;
            lastCollected = item;
            return count;''',
     '''            inventory[item] += count;
            lastCollected = item;
            MarkPocketDirty();
            return count;'''),
    ('''                    blueprintFilter[i] = IsInserter(type) ? inserterFilter[cell] : type == Splitter ? splitFilter[cell] : ItemNone;
                    count++;
                }
            return count;
        }''',
     '''                    blueprintFilter[i] = IsInserter(type) ? inserterFilter[cell] : type == Splitter ? splitFilter[cell] : ItemNone;
                    count++;
                }
            MarkPocketDirty();
            return count;
        }'''),

    # The M4 layer, inserted just before the blueprint code.
    ('''        /// <summary>
        /// Copy the buildings in the rectangle between two corner cells (at most
        /// BlueprintMax square) into the blueprint, with direction, recipe and
        /// filters. Returns how many buildings it holds.
        /// </summary>''',
     '''        // ---- Multiplayer: the shared world and how players act on it --------

        /// Point the simulation's pocket-side arrays at the local player's pocket
        /// object, which owns and syncs them.
        public void BindLocalPocket(FactoryPocket pocket)
        {
            if (pocket == null || !Networking.IsOwner(pocket.gameObject)) return;
            localPocket = pocket;
            inventory = pocket.inventory;
            craftedTotal = pocket.craftedTotal;
            craftJobs = pocket.craftJobs;
            craftJobCount = pocket.craftJobCount;
            craftRecipe = pocket.craftRecipe;
            craftProgress = pocket.craftProgress;
            craftQueued = pocket.craftQueued;
            craftStarted = pocket.craftStarted;
            craftInterrupted = pocket.craftInterrupted;
            blueprintType = pocket.blueprintType;
            blueprintDir = pocket.blueprintDir;
            blueprintRecipe = pocket.blueprintRecipe;
            blueprintFilter = pocket.blueprintFilter;
        }

        private void TryBindLocalPocket()
        {
            if (localPocket != null) return;
            VRCPlayerApi player = Networking.LocalPlayer;
            if (!Utilities.IsValid(player)) return;
            FactoryPocket pocket = FindPocket(player);
            if (pocket != null && pocket.initialized) BindLocalPocket(pocket);
        }

        private FactoryPocket FindPocket(VRCPlayerApi player)
        {
            if (!Utilities.IsValid(player)) return null;
            GameObject[] playerObjects = Networking.GetPlayerObjects(player);
            if (playerObjects == null) return null;
            for (int i = 0; i < playerObjects.Length; i++)
            {
                if (playerObjects[i] == null) continue;
                FactoryPocket pocket = playerObjects[i].GetComponent<FactoryPocket>();
                if (pocket != null && pocket.initialized) return pocket;
            }
            return null;
        }

        private void MarkPocketDirty()
        {
            if (localPocket != null) localPocket.MarkDirty();
        }

        /// <summary>
        /// Serialise the whole world into one int array for manual sync. The fixed
        /// head holds scalars and full-map arrays; then one record per active cell
        /// (plus belt slots), then one per ghost. The format is mirrored by
        /// tests/test_simulation.py; change both together. Sized to stay under
        /// VRChat's ~280 KB per manual serialization (about 70k ints).
        /// </summary>
        public int[] BuildWorldSnapshot()
        {
            int size = buildings.Length;
            int belts = 0;
            for (int i = 0; i < activeCount; i++)
                if (IsBelt(buildings[activeCells[i]])) belts++;
            int length = SnapshotHeaderSize
                + 2 * GoalCount
                + 2 * ItemCount
                + 2 * RateRanges
                + RateRanges * 2 * RateSamples * ItemCount
                + 5 * TechCount
                + 4 * MaxNetworks
                + MaxGhosts
                + 8 * MaxRobotJobs
                + size
                + activeCount * SnapshotRecordSize
                + belts * BeltSlots
                + ghostCount * SnapshotGhostRecordSize;
            int[] snapshot = new int[length];
            int at = 0;
            snapshot[at++] = SnapshotMagic;
            snapshot[at++] = width;
            snapshot[at++] = depth;
            snapshot[at++] = ticks;
            snapshot[at++] = layoutRevision;
            snapshot[at++] = activeCount;
            snapshot[at++] = ghostCount;
            snapshot[at++] = ghostRevision;
            snapshot[at++] = platesProduced;
            snapshot[at++] = goalIndex;
            snapshot[at++] = ironPlates;
            snapshot[at++] = copperPlates;
            snapshot[at++] = gears;
            snapshot[at++] = cables;
            snapshot[at++] = circuits;
            snapshot[at++] = beltItems;
            snapshot[at++] = netCount;
            snapshot[at++] = currentTech;
            snapshot[at++] = rocketsLaunched;
            for (int i = 0; i < GoalCount; i++) snapshot[at++] = goalCounter[i];
            for (int i = 0; i < GoalCount; i++) snapshot[at++] = goalTarget[i];
            for (int i = 0; i < ItemCount; i++) snapshot[at++] = producedTotal[i];
            for (int i = 0; i < ItemCount; i++) snapshot[at++] = consumedTotal[i];
            for (int i = 0; i < RateRanges; i++) snapshot[at++] = rateCursor[i];
            for (int i = 0; i < RateRanges; i++) snapshot[at++] = rateFilled[i];
            for (int i = 0; i < RateRanges * 2 * RateSamples * ItemCount; i++) snapshot[at++] = rateHistory[i];
            for (int i = 0; i < TechCount; i++) snapshot[at++] = researched[i] ? 1 : 0;
            for (int i = 0; i < TechCount; i++) snapshot[at++] = techDone[i];
            for (int i = 0; i < TechCount; i++) snapshot[at++] = unlocked[i] ? 1 : 0;
            for (int i = 0; i < TechCount; i++) snapshot[at++] = techTriggerStack[i];
            for (int i = 0; i < TechCount; i++) snapshot[at++] = techTriggerCount[i];
            for (int i = 0; i < MaxNetworks; i++) snapshot[at++] = netSupply[i];
            for (int i = 0; i < MaxNetworks; i++) snapshot[at++] = netDemand[i];
            for (int i = 0; i < MaxNetworks; i++) snapshot[at++] = netSatisfaction[i];
            for (int i = 0; i < MaxNetworks; i++) snapshot[at++] = netDelivered[i];
            for (int i = 0; i < MaxGhosts; i++) snapshot[at++] = i < ghostCount ? ghostCells[i] : -1;
            for (int i = 0; i < MaxRobotJobs; i++)
            {
                snapshot[at++] = jobHome[i];
                snapshot[at++] = jobTarget[i];
                snapshot[at++] = jobType[i];
                snapshot[at++] = jobStart[i];
                snapshot[at++] = jobArrive[i];
                snapshot[at++] = jobReturn[i];
                snapshot[at++] = jobBuilt[i] ? 1 : 0;
                snapshot[at++] = jobToPocket[i] ? 1 : 0;
            }
            for (int i = 0; i < size; i++) snapshot[at++] = depositRemaining[i];

            for (int i = 0; i < activeCount; i++)
            {
                int cell = activeCells[i];
                snapshot[at++] = cell;
                snapshot[at++] = buildings[cell];
                snapshot[at++] = directions[cell];
                snapshot[at++] = progress[cell];
                snapshot[at++] = outItem[cell];
                snapshot[at++] = outCount[cell];
                snapshot[at++] = carried[cell];
                snapshot[at++] = activeRecipe[cell];
                snapshot[at++] = splitToggle[cell];
                snapshot[at++] = splitFilter[cell];
                snapshot[at++] = splitLane[cell];
                snapshot[at++] = inserterFilter[cell];
                snapshot[at++] = recipeChoice[cell];
                snapshot[at++] = fuelCount[cell];
                snapshot[at++] = fuelBurn[cell];
                snapshot[at++] = undergroundPair[cell];
                snapshot[at++] = chestBar[cell];
                snapshot[at++] = splitPriority[cell];
                snapshot[at++] = rocketParts[cell];
                snapshot[at++] = launchTick[cell];
                snapshot[at++] = robotsOut[cell];
                for (int slot = 0; slot < InSlots; slot++) snapshot[at++] = inItem[InSlot(cell, slot)];
                for (int slot = 0; slot < InSlots; slot++) snapshot[at++] = inCount[InSlot(cell, slot)];
                if (IsBelt(buildings[cell]))
                    for (int slot = 0; slot < BeltSlots; slot++) snapshot[at++] = beltSlots[Slot(cell, slot)];
            }

            for (int g = 0; g < ghostCount; g++)
            {
                int cell = ghostCells[g];
                snapshot[at++] = cell;
                snapshot[at++] = ghostType[cell];
                snapshot[at++] = ghostDir[cell];
                snapshot[at++] = ghostRecipe[cell];
                snapshot[at++] = ghostFilter[cell];
                snapshot[at++] = ghostClaimed[cell] ? 1 : 0;
            }
            return snapshot;
        }

        private void PublishWorldSnapshot()
        {
            if (!Networking.IsOwner(gameObject)) return;
            worldSnapshot = BuildWorldSnapshot();
            RequestSerialization();
            worldDirty = false;
            syncElapsed = 0f;
        }

        /// <summary>
        /// Rebuild the world from the synced snapshot. Power nets and wires are
        /// not carried: RebuildPower derives them from the layout on demand.
        /// </summary>
        public bool ApplyWorldSnapshot()
        {
            if (worldSnapshot == null || worldSnapshot.Length == 0) return true;
            int size = width * depth;
            if (worldSnapshot[0] != SnapshotMagic || worldSnapshot[1] != width
                || worldSnapshot[2] != depth) return false;
            int minimum = SnapshotHeaderSize + 2 * GoalCount + 2 * ItemCount + 2 * RateRanges
                + RateRanges * 2 * RateSamples * ItemCount + 5 * TechCount
                + 4 * MaxNetworks + MaxGhosts + 8 * MaxRobotJobs + size;
            if (worldSnapshot.Length < minimum) return false;

            int at = 3;
            ticks = worldSnapshot[at++];
            layoutRevision = worldSnapshot[at++];
            int expectActive = worldSnapshot[at++];
            int expectGhosts = worldSnapshot[at++];
            if (expectActive < 0 || expectActive > size || expectGhosts < 0 || expectGhosts > MaxGhosts) return false;
            ghostRevision = worldSnapshot[at++];
            platesProduced = worldSnapshot[at++];
            goalIndex = worldSnapshot[at++];
            ironPlates = worldSnapshot[at++];
            copperPlates = worldSnapshot[at++];
            gears = worldSnapshot[at++];
            cables = worldSnapshot[at++];
            circuits = worldSnapshot[at++];
            beltItems = worldSnapshot[at++];
            netCount = worldSnapshot[at++];
            currentTech = worldSnapshot[at++];
            rocketsLaunched = worldSnapshot[at++];
            for (int i = 0; i < GoalCount; i++) goalCounter[i] = worldSnapshot[at++];
            for (int i = 0; i < GoalCount; i++) goalTarget[i] = worldSnapshot[at++];
            for (int i = 0; i < ItemCount; i++) producedTotal[i] = worldSnapshot[at++];
            for (int i = 0; i < ItemCount; i++) consumedTotal[i] = worldSnapshot[at++];
            for (int i = 0; i < RateRanges; i++) rateCursor[i] = worldSnapshot[at++];
            for (int i = 0; i < RateRanges; i++) rateFilled[i] = worldSnapshot[at++];
            for (int i = 0; i < RateRanges * 2 * RateSamples * ItemCount; i++) rateHistory[i] = worldSnapshot[at++];
            for (int i = 0; i < TechCount; i++) researched[i] = worldSnapshot[at++] != 0;
            for (int i = 0; i < TechCount; i++) techDone[i] = worldSnapshot[at++];
            for (int i = 0; i < TechCount; i++) unlocked[i] = worldSnapshot[at++] != 0;
            for (int i = 0; i < TechCount; i++) techTriggerStack[i] = worldSnapshot[at++];
            for (int i = 0; i < TechCount; i++) techTriggerCount[i] = worldSnapshot[at++];
            for (int i = 0; i < MaxNetworks; i++) netSupply[i] = worldSnapshot[at++];
            for (int i = 0; i < MaxNetworks; i++) netDemand[i] = worldSnapshot[at++];
            for (int i = 0; i < MaxNetworks; i++) netSatisfaction[i] = worldSnapshot[at++];
            for (int i = 0; i < MaxNetworks; i++) netDelivered[i] = worldSnapshot[at++];
            for (int i = 0; i < MaxGhosts; i++) ghostCells[i] = worldSnapshot[at++];
            for (int i = 0; i < MaxRobotJobs; i++)
            {
                jobHome[i] = worldSnapshot[at++];
                jobTarget[i] = worldSnapshot[at++];
                jobType[i] = worldSnapshot[at++];
                jobStart[i] = worldSnapshot[at++];
                jobArrive[i] = worldSnapshot[at++];
                jobReturn[i] = worldSnapshot[at++];
                jobBuilt[i] = worldSnapshot[at++] != 0;
                jobToPocket[i] = worldSnapshot[at++] != 0;
            }
            for (int i = 0; i < size; i++) depositRemaining[i] = worldSnapshot[at++];

            for (int cell = 0; cell < size; cell++)
            {
                buildings[cell] = Empty;
                directions[cell] = 0;
                progress[cell] = 0;
                outItem[cell] = ItemNone;
                outCount[cell] = 0;
                carried[cell] = ItemNone;
                activeRecipe[cell] = RecipeNone;
                splitToggle[cell] = 0;
                splitFilter[cell] = ItemNone;
                splitLane[cell] = 0;
                inserterFilter[cell] = ItemNone;
                recipeChoice[cell] = RecipeNone;
                fuelCount[cell] = 0;
                fuelBurn[cell] = 0;
                undergroundPair[cell] = -1;
                chestBar[cell] = 0;
                splitPriority[cell] = 0;
                rocketParts[cell] = 0;
                launchTick[cell] = 0;
                robotsOut[cell] = 0;
                ghostType[cell] = Empty;
                ghostDir[cell] = 0;
                ghostRecipe[cell] = RecipeNone;
                ghostFilter[cell] = ItemNone;
                ghostClaimed[cell] = false;
                for (int slot = 0; slot < InSlots; slot++)
                {
                    inItem[InSlot(cell, slot)] = ItemNone;
                    inCount[InSlot(cell, slot)] = 0;
                }
                for (int slot = 0; slot < BeltSlots; slot++) beltSlots[Slot(cell, slot)] = ItemNone;
            }

            activeCells = new int[size];
            activeCount = 0;
            int previousCell = -1;
            for (int i = 0; i < expectActive; i++)
            {
                if (at + SnapshotRecordSize > worldSnapshot.Length) return false;
                int cell = worldSnapshot[at++];
                int building = worldSnapshot[at++];
                int direction = worldSnapshot[at++];
                if (cell <= previousCell || cell < 0 || cell >= size
                    || building < Drill || building > MaxBuilding
                    || direction < 0 || direction > 3) return false;
                previousCell = cell;
                buildings[cell] = building;
                directions[cell] = direction;
                progress[cell] = worldSnapshot[at++];
                outItem[cell] = worldSnapshot[at++];
                outCount[cell] = worldSnapshot[at++];
                carried[cell] = worldSnapshot[at++];
                activeRecipe[cell] = worldSnapshot[at++];
                splitToggle[cell] = worldSnapshot[at++];
                splitFilter[cell] = worldSnapshot[at++];
                splitLane[cell] = worldSnapshot[at++];
                inserterFilter[cell] = worldSnapshot[at++];
                recipeChoice[cell] = worldSnapshot[at++];
                fuelCount[cell] = worldSnapshot[at++];
                fuelBurn[cell] = worldSnapshot[at++];
                undergroundPair[cell] = worldSnapshot[at++];
                chestBar[cell] = worldSnapshot[at++];
                splitPriority[cell] = worldSnapshot[at++];
                rocketParts[cell] = worldSnapshot[at++];
                launchTick[cell] = worldSnapshot[at++];
                robotsOut[cell] = worldSnapshot[at++];
                for (int slot = 0; slot < InSlots; slot++) inItem[InSlot(cell, slot)] = worldSnapshot[at++];
                for (int slot = 0; slot < InSlots; slot++) inCount[InSlot(cell, slot)] = worldSnapshot[at++];
                if (IsBelt(building))
                {
                    if (at + BeltSlots > worldSnapshot.Length) return false;
                    for (int slot = 0; slot < BeltSlots; slot++) beltSlots[Slot(cell, slot)] = worldSnapshot[at++];
                }
                activeCells[activeCount++] = cell;
            }

            for (int g = 0; g < expectGhosts; g++)
            {
                if (at + SnapshotGhostRecordSize > worldSnapshot.Length) return false;
                int cell = worldSnapshot[at++];
                int type = worldSnapshot[at++];
                if (cell < 0 || cell >= size || type < Drill || type > MaxBuilding
                    || buildings[cell] != Empty) return false;
                ghostType[cell] = type;
                ghostDir[cell] = worldSnapshot[at++];
                ghostRecipe[cell] = worldSnapshot[at++];
                ghostFilter[cell] = worldSnapshot[at++];
                ghostClaimed[cell] = worldSnapshot[at++] != 0;
                ghostCells[g] = cell;
            }
            ghostCount = expectGhosts;

            // Nets, wires and boilers derive from the new layout; rebuild on demand.
            powerRevision = -1;
            return at == worldSnapshot.Length;
        }

        // ---- Action routing: players ask, the owner validates and applies ------

        public void RequestMine(int cell) { SendAction(ActionMine, cell, 0, 0, 0); }
        public void RequestPlace(int cell, int building, int direction, int recipe)
        {
            SendAction(ActionPlace, cell, building, direction, recipe);
        }
        public void RequestRemove(int cell) { SendAction(ActionRemove, cell, 0, 0, 0); }
        public void RequestCollect(int cell) { SendAction(ActionCollect, cell, 0, 0, 0); }
        public void RequestInsert(int cell, int item, int count) { SendAction(ActionInsert, cell, item, count, 0); }
        public void RequestCycleRecipe(int cell) { SendAction(ActionCycleRecipe, cell, 0, 0, 0); }
        public void RequestInserterFilter(int cell, int item)
        {
            SendAction(ActionSetInserterFilter, cell, item, 0, 0);
        }
        public void RequestSplitterFilter(int cell, int item)
        {
            SendAction(ActionSetSplitterFilter, cell, item, 0, 0);
        }
        public void RequestRecipe(int cell, int recipe) { SendAction(ActionSetRecipe, cell, recipe, 0, 0); }
        public void RequestRotate(int cell, int direction) { SendAction(ActionRotate, cell, direction, 0, 0); }
        public void RequestBeltLine(int startCell, int endCell, int building, int direction)
        {
            SendAction(ActionBeltLine, startCell, endCell, building, direction);
        }
        public void RequestSplitPriority(int cell, int priority)
        {
            SendAction(ActionSetSplitPriority, cell, priority, 0, 0);
        }
        public void RequestChestLimit(int cell, int limit) { SendAction(ActionSetChestLimit, cell, limit, 0, 0); }
        public void RequestClearGhost(int cell) { SendAction(ActionClearGhost, cell, 0, 0, 0); }
        public void RequestPasteBlueprint(int corner) { SendAction(ActionPasteBlueprint, corner, 0, 0, 0); }
        public void RequestLaunchRocket(int cell) { SendAction(ActionLaunchRocket, cell, 0, 0, 0); }
        public void RequestStartResearch(int tech) { SendAction(ActionStartResearch, 0, tech, 0, 0); }

        private void SendAction(int action, int cell, int a, int b, int c)
        {
            VRCPlayerApi player = Networking.LocalPlayer;
            if (!Utilities.IsValid(player)) return;
            if (Networking.IsOwner(gameObject))
            {
                ApplyPlayerAction(player, action, cell, a, b, c);
                return;
            }
            SendCustomNetworkEvent(NetworkEventTarget.Owner, nameof(ReceivePlayerAction), action, cell, a, b, c);
        }

        [NetworkCallable(maxEventsPerSecond: 12)]
        public void ReceivePlayerAction(int action, int cell, int a, int b, int c)
        {
            if (!Networking.IsOwner(gameObject)) return;
            VRCPlayerApi caller = NetworkCalling.CallingPlayer;
            if (!Utilities.IsValid(caller)) return;
            ApplyPlayerAction(caller, action, cell, a, b, c);
        }

        private void ApplyPlayerAction(VRCPlayerApi player, int action, int cell, int a, int b, int c)
        {
            FactoryPocket pocket = FindPocket(player);
            if (pocket == null || !Networking.IsOwner(player, pocket.gameObject)
                || pocket.inventory == null || pocket.inventory.Length != PocketSize)
            {
                SendActionResult(player, action, 0, ItemNone);
                return;
            }

            // Apply the action against the caller's pocket (items leave and enter
            // theirs), then restore the owner's own aliases.
            int[] worldInventory = inventory;
            int[] worldBlueprintType = blueprintType;
            int[] worldBlueprintDir = blueprintDir;
            int[] worldBlueprintRecipe = blueprintRecipe;
            int[] worldBlueprintFilter = blueprintFilter;
            int worldBlueprintWidth = blueprintWidth;
            int worldBlueprintDepth = blueprintDepth;
            inventory = pocket.inventory;
            if (pocket.blueprintType != null && pocket.blueprintType.Length == BlueprintMax * BlueprintMax)
            {
                blueprintType = pocket.blueprintType;
                blueprintDir = pocket.blueprintDir;
                blueprintRecipe = pocket.blueprintRecipe;
                blueprintFilter = pocket.blueprintFilter;
                blueprintWidth = pocket.blueprintWidth;
                blueprintDepth = pocket.blueprintDepth;
            }
            int amount = 0;
            int item = ItemNone;

            if (cell >= 0 && cell < buildings.Length)
            {
                if (action == ActionMine && MineByHand(cell))
                {
                    amount = 1;
                    item = depositItem[cell];
                }
                else if (action == ActionPlace && a >= Drill && a <= MaxBuilding
                    && c >= RecipeNone && c < RecipeCount && Place(cell, a, b))
                {
                    amount = 1;
                    item = ItemOf(a);
                    if (a == Assembler && c != RecipeNone) recipeChoice[cell] = c;
                }
                else if (action == ActionRemove && buildings[cell] != Empty)
                {
                    item = ItemOf(buildings[cell]);
                    if (Remove(cell)) amount = 1;
                }
                else if (action == ActionCollect)
                {
                    amount = CollectOutput(cell);
                    item = lastCollected;
                }
                else if (action == ActionInsert && a > ItemNone && a < ItemCount && b > 0)
                {
                    item = a;
                    amount = InsertFromPocket(cell, a, b);
                }
                else if (action == ActionCycleRecipe && buildings[cell] == Assembler)
                {
                    CycleRecipe(cell);
                    amount = 1;
                }
                else if (action == ActionSetInserterFilter && IsInserter(buildings[cell])
                    && a >= ItemNone && a < ItemCount)
                {
                    inserterFilter[cell] = a;
                    amount = 1;
                    item = a;
                }
                else if (action == ActionSetSplitterFilter && buildings[cell] == Splitter
                    && a >= ItemNone && a < ItemCount)
                {
                    splitFilter[cell] = a;
                    amount = 1;
                    item = a;
                }
                else if (action == ActionSetRecipe && buildings[cell] == Assembler
                    && a >= RecipeNone && a < RecipeCount)
                {
                    recipeChoice[cell] = a;
                    progress[cell] = 0;
                    activeRecipe[cell] = RecipeNone;
                    amount = 1;
                }
                else if (action == ActionRotate && buildings[cell] != Empty && a >= 0 && a <= 3)
                {
                    directions[cell] = a;
                    amount = 1;
                }
                else if (action == ActionBeltLine && a >= 0 && a < buildings.Length
                    && (b == Belt || b == FastBelt || b == ExpressBelt) && buildings[cell] == b
                    && buildings[a] == Empty)
                {
                    // The whole drag-build is one action: turn the first belt, then
                    // lay the run, bridging obstacles with underground belts.
                    int startX = cell % width, startZ = cell / width;
                    int endX = a % width, endZ = a / width;
                    if (startX == endX || startZ == endZ)
                    {
                        int length = Mathf.Abs(endX - startX) + Mathf.Abs(endZ - startZ);
                        int expected = endX > startX ? 0 : endZ > startZ ? 1 : endX < startX ? 2 : 3;
                        if (length >= 2 && length <= 24 && c == expected)
                        {
                            if (directions[cell] != c && (!Remove(cell) || !Place(cell, b, c))) amount = 0;
                            else
                            {
                                amount = LayBelts(cell, a, b, c);
                                item = ItemOf(b);
                            }
                        }
                    }
                }
                else if (action == ActionSetSplitPriority && buildings[cell] == Splitter && a >= 0 && a <= 2)
                {
                    splitPriority[cell] = a;
                    amount = 1;
                }
                else if (action == ActionSetChestLimit && IsChest(buildings[cell]) && a >= 0 && a < InSlots)
                {
                    chestBar[cell] = a;
                    amount = 1;
                }
                else if (action == ActionClearGhost && buildings[cell] == Empty
                    && ghostType[cell] != Empty)
                {
                    ClearGhost(cell);
                    amount = 1;
                }
                else if (action == ActionPasteBlueprint)
                {
                    amount = PasteBlueprint(cell);
                }
                else if (action == ActionLaunchRocket && buildings[cell] == RocketSilo)
                {
                    if (LaunchRocket(cell)) amount = 1;
                }
            }
            else if (action == ActionStartResearch)
            {
                if (StartResearch(a)) amount = 1;
            }

            inventory = worldInventory;
            blueprintType = worldBlueprintType;
            blueprintDir = worldBlueprintDir;
            blueprintRecipe = worldBlueprintRecipe;
            blueprintFilter = worldBlueprintFilter;
            blueprintWidth = worldBlueprintWidth;
            blueprintDepth = worldBlueprintDepth;
            if (amount > 0)
            {
                if (Networking.IsOwner(pocket.gameObject)) pocket.MarkDirty();
                else pocket.SendCustomNetworkEvent(NetworkEventTarget.Owner,
                    nameof(FactoryPocket.ApplyInventoryFromAuthority), pocket.inventory);
                worldDirty = true;
                PublishWorldSnapshot();
            }
            SendActionResult(player, action, amount, item);
        }

        private void SendActionResult(VRCPlayerApi player, int action, int amount, int item)
        {
            if (Utilities.IsValid(player))
                SendCustomNetworkEvent(NetworkEventTarget.All, nameof(ReceiveActionResult),
                    player.playerId, action, amount, item);
        }

        [NetworkCallable(maxEventsPerSecond: 20)]
        public void ReceiveActionResult(int playerId, int action, int amount, int item)
        {
            VRCPlayerApi caller = NetworkCalling.CallingPlayer;
            if (!Utilities.IsValid(caller) || !Networking.IsOwner(caller, gameObject)
                || !Utilities.IsValid(Networking.LocalPlayer)
                || Networking.LocalPlayer.playerId != playerId || view == null) return;
            view.ApplyActionResult(action, amount, item);
        }

        /// <summary>
        /// Copy the buildings in the rectangle between two corner cells (at most
        /// BlueprintMax square) into the blueprint, with direction, recipe and
        /// filters. Returns how many buildings it holds.
        /// </summary>'''),
])

# ------------------------------------------------------------------ FactoryView
patch("Assets/Factorium/Scripts/UI/FactoryView.cs", [
    ('''            int taken = factory.CollectOutput(cell);
            if (taken > 0)
            {
                message = "Collected " + taken + " " + itemNames[factory.lastCollected];
                if (collectSound != null) collectSound.Play();
            }
            else
            {
                message = "Nothing to collect here";
                if (errorSound != null) errorSound.Play();
            }
            Refresh();
        }''',
     '''            factory.RequestCollect(cell);
            message = "Collect requested";
            Refresh();
        }

        /// The world owner's answer to a routed action: the real outcome, so a
        /// phone shows what actually happened rather than what it asked for.
        public void ApplyActionResult(int action, int amount, int item)
        {
            if (amount > 0)
            {
                if (action == FactorySimulation.ActionCollect)
                    message = "Collected " + amount + " " + itemNames[item];
                else if (action == FactorySimulation.ActionInsert)
                    message = "Inserted " + amount + " " + itemNames[item];
                else if (action == FactorySimulation.ActionLaunchRocket)
                    message = "ROCKET LAUNCHED! The factory has done what it set out to do.";
                else if (action == FactorySimulation.ActionBeltLine)
                    message = "Laid " + amount + " belts";
                else if (action == FactorySimulation.ActionPasteBlueprint)
                    message = amount + " ghosts placed: construction robots build them from your pocket";
                else
                    message = "Factory action accepted";
                if (collectSound != null) collectSound.Play();
            }
            else
            {
                message = "Factory action refused: the factory or your pocket changed";
                if (errorSound != null) errorSound.Play();
            }
            Refresh();
        }'''),
    ('''                if (factory.MineByHand(cell))
                {
                    UpdateChunks(cell);
                    message = "Mined 1 " + itemNames[factory.depositItem[cell]];
                    if (collectSound != null) collectSound.Play();
                }
                else message = "This deposit is exhausted";''',
     '''                factory.RequestMine(cell);
                UpdateChunks(cell);
                message = "Mining requested";'''),
    ('''            if (tool == 8)
            {
                direction = (direction + 1) % 4;
                if (rotateSound != null) rotateSound.Play();
            }''',
     '''            if (tool == 8)
            {
                if (building == FactorySimulation.Empty && selected >= 0
                    && factory.buildings[selected] != FactorySimulation.Empty)
                {
                    factory.RequestRotate(selected, (factory.directions[selected] + 1) % 4);
                    pipetteMessage = "Rotation requested";
                }
                else direction = (direction + 1) % 4;
                if (rotateSound != null) rotateSound.Play();
            }'''),
    ('''                if (factory.buildings[selected] == FactorySimulation.RocketSilo)
                {
                    if (factory.LaunchRocket(selected))
                    {
                        message = "ROCKET LAUNCHED! The factory has done what it set out to do.";
                        if (plateSound != null) plateSound.Play();
                    }
                    else
                    {
                        message = "The rocket needs " + (FactorySimulation.RocketPartsNeeded
                            - factory.rocketParts[selected]) + " more parts";
                        if (errorSound != null) errorSound.Play();
                    }
                }''',
     '''                if (factory.buildings[selected] == FactorySimulation.RocketSilo)
                {
                    if (factory.rocketParts[selected] >= FactorySimulation.RocketPartsNeeded)
                    {
                        factory.RequestLaunchRocket(selected);
                        message = "Launch requested";
                    }
                    else
                    {
                        message = "The rocket needs " + (FactorySimulation.RocketPartsNeeded
                            - factory.rocketParts[selected]) + " more parts";
                        if (errorSound != null) errorSound.Play();
                    }
                }'''),
    ('''                else if (factory.buildings[selected] == FactorySimulation.Assembler)
                {
                    factory.CycleRecipe(selected);
                    int choice = factory.recipeChoice[selected];
                    message = "Recipe: " + (choice == 0 ? "automatic" : recipeNames[choice]);
                }''',
     '''                else if (factory.buildings[selected] == FactorySimulation.Assembler)
                {
                    factory.RequestCycleRecipe(selected);
                    message = "Recipe change requested";
                }'''),
    ('''                    int next = filterOrder[(at + 1) % filterOrder.Length];
                    factory.inserterFilter[selected] = next;
                    message = next == FactorySimulation.ItemNone ? "Inserter: no filter (moves anything)"
                        : "Inserter filter: moves only " + itemNames[next];''',
     '''                    int next = filterOrder[(at + 1) % filterOrder.Length];
                    factory.RequestInserterFilter(selected, next);
                    message = "Inserter filter change requested";'''),
    ('''                    if (factory.splitFilter[selected] != FactorySimulation.ItemNone && at == filterOrder.Length - 1)
                    {
                        factory.splitFilter[selected] = FactorySimulation.ItemNone;
                        factory.splitPriority[selected] = 1;
                        message = "Splitter priority: front first, overflow to the side";
                    }
                    else if (priority == 1)
                    {
                        factory.splitPriority[selected] = 2;
                        message = "Splitter priority: side first, overflow to the front";
                    }
                    else if (priority == 2)
                    {
                        factory.splitPriority[selected] = 0;
                        message = "Splitter: no filter or priority (alternates outputs)";
                    }
                    else
                    {
                        int next = filterOrder[(at + 1) % filterOrder.Length];
                        factory.splitFilter[selected] = next;
                        message = "Splitter filter: " + itemNames[next] + " goes straight on, the rest turns";
                    }''',
     '''                    if (factory.splitFilter[selected] != FactorySimulation.ItemNone && at == filterOrder.Length - 1)
                    {
                        factory.RequestSplitterFilter(selected, FactorySimulation.ItemNone);
                        factory.RequestSplitPriority(selected, 1);
                        message = "Splitter priority change requested";
                    }
                    else if (priority == 1)
                    {
                        factory.RequestSplitPriority(selected, 2);
                        message = "Splitter priority change requested";
                    }
                    else if (priority == 2)
                    {
                        factory.RequestSplitPriority(selected, 0);
                        message = "Splitter priority change requested";
                    }
                    else
                    {
                        int next = filterOrder[(at + 1) % filterOrder.Length];
                        factory.RequestSplitterFilter(selected, next);
                        message = "Splitter filter change requested";
                    }'''),
    ('''                    factory.CycleChestBar(selected);
                    int bar = factory.chestBar[selected];
                    message = bar == 0 ? "Chest limit off: inserters may fill all " + FactorySimulation.InSlots + " slots"
                        : "Chest limit: inserters fill " + bar + " of " + FactorySimulation.InSlots + " slots (hands ignore it)";''',
     '''                    int bar = factory.chestBar[selected] >= FactorySimulation.InSlots - 1 ? 0
                        : factory.chestBar[selected] + 1;
                    factory.RequestChestLimit(selected, bar);
                    message = bar == 0 ? "Chest limit off: inserters may fill all " + FactorySimulation.InSlots + " slots"
                        : "Chest limit: inserters fill " + bar + " of " + FactorySimulation.InSlots + " slots (hands ignore it)";'''),
    ('''                else if (factory.Place(selected, building, direction))
                {
                    if (placeSound != null) placeSound.Play();
                    lastBeltCell = building == FactorySimulation.Belt || building == FactorySimulation.FastBelt
                        ? selected : -1;
                    if (building == FactorySimulation.Assembler && heldRecipe > 0)
                    {
                        factory.recipeChoice[selected] = heldRecipe;
                        message = "Recipe pasted: " + recipeNames[heldRecipe];
                    }
                }
                else
                {
                    message = "Needs an empty tile";
                    if (errorSound != null) errorSound.Play();
                }''',
     '''                else
                {
                    factory.RequestPlace(selected, building, direction, heldRecipe);
                    if (placeSound != null) placeSound.Play();
                    lastBeltCell = building == FactorySimulation.Belt || building == FactorySimulation.FastBelt
                        || building == FactorySimulation.ExpressBelt ? selected : -1;
                    message = building == FactorySimulation.Assembler && heldRecipe > 0
                        ? "Placement and recipe requested" : "Placement requested";
                }'''),
    ('''            if (selected >= 0 && tool == 10 && factory.buildings[selected] == FactorySimulation.Empty
                && factory.ghostType[selected] != FactorySimulation.Empty)
            {
                factory.ClearGhost(selected);
                message = "Ghost removed";
                if (removeSound != null) removeSound.Play();
            }
            else if (selected >= 0 && tool == 10)
            {
                if (factory.Remove(selected))
                {
                    message = "Removed building and its contents";
                    if (removeSound != null) removeSound.Play();
                }
                else if (errorSound != null) errorSound.Play();
            }''',
     '''            if (selected >= 0 && tool == 10 && factory.buildings[selected] == FactorySimulation.Empty
                && factory.ghostType[selected] != FactorySimulation.Empty)
            {
                factory.RequestClearGhost(selected);
                message = "Ghost removal requested";
                if (removeSound != null) removeSound.Play();
            }
            else if (selected >= 0 && tool == 10)
            {
                factory.RequestRemove(selected);
                message = "Removal requested";
                if (removeSound != null) removeSound.Play();
            }'''),
    ('''            // Turn the first belt to face along the line.
            if (factory.directions[lastBeltCell] != dir && factory.Remove(lastBeltCell))
                factory.Place(lastBeltCell, building, dir);
            // Obstacles on the way are bridged with underground belts from the pocket.
            int laid = factory.LayBelts(lastBeltCell, cell, building, dir);
            int pairs = factory.lastUndergroundPairs;
            bool reached = factory.lastLaidCell == cell;
            lastBeltCell = factory.buildings[factory.lastLaidCell] == building ? factory.lastLaidCell : -1;
            direction = dir;
            message = "Laid " + laid + " " + names[building].ToLower() + "s"
                + (pairs > 0 ? " and " + pairs + " underground " + (pairs == 1 ? "pair" : "pairs") : "")
                + (reached ? "" : ": stopped short (out of belts, or nothing to bridge with)");
            if (placeSound != null) placeSound.Play();
            Refresh();
            return true;''',
     '''            // The whole run (turning the first belt, bridging obstacles with
            // underground belts) is one action on the world owner.
            factory.RequestBeltLine(lastBeltCell, cell, building, dir);
            lastBeltCell = cell;
            direction = dir;
            message = "Belt line requested";
            if (placeSound != null) placeSound.Play();
            Refresh();
            return true;'''),
    ('''                // The flask button loads whatever the machine runs on: packs into a
                // lab, rocket parts into a silo, robots into a roboport.
                int type = factory.buildings[selected];
                int moved;
                if (item == FactorySimulation.AutomationPack && type == FactorySimulation.RocketSilo)
                {
                    item = FactorySimulation.LowDensityStructure;
                    moved = factory.InsertFromPocket(selected, item, 1000)
                        + factory.InsertFromPocket(selected, FactorySimulation.RocketControlUnit, 1000);
                }
                else if (item == FactorySimulation.AutomationPack && type == FactorySimulation.Roboport)
                {
                    item = FactorySimulation.ConstructionRobot;
                    moved = factory.InsertFromPocket(selected, item, 1000);
                }
                else
                {
                    moved = factory.InsertFromPocket(selected, item, 1000);
                    if (item == FactorySimulation.AutomationPack)
                        moved += factory.InsertFromPocket(selected, FactorySimulation.LogisticPack, 1000);
                }
                if (moved > 0)
                {
                    message = "Inserted " + moved + " " + (item == FactorySimulation.AutomationPack
                        ? "science packs" : itemNames[item]);
                    if (collectSound != null) collectSound.Play();
                }
                else
                {
                    message = factory.InventoryOf(item) <= 0 ? "No " + itemNames[item] + " in your pocket"
                        : names[factory.buildings[selected]] + " will not take " + itemNames[item];
                    if (errorSound != null) errorSound.Play();
                }''',
     '''                // The flask button loads whatever the machine runs on: packs into a
                // lab, rocket parts into a silo, robots into a roboport. Each load is
                // one action on the world owner; the result arrives via
                // ApplyActionResult.
                int type = factory.buildings[selected];
                if (item == FactorySimulation.AutomationPack && type == FactorySimulation.RocketSilo)
                {
                    factory.RequestInsert(selected, FactorySimulation.LowDensityStructure, 1000);
                    factory.RequestInsert(selected, FactorySimulation.RocketControlUnit, 1000);
                }
                else if (item == FactorySimulation.AutomationPack && type == FactorySimulation.Roboport)
                {
                    factory.RequestInsert(selected, FactorySimulation.ConstructionRobot, 1000);
                }
                else
                {
                    factory.RequestInsert(selected, item, 1000);
                    if (item == FactorySimulation.AutomationPack)
                        factory.RequestInsert(selected, FactorySimulation.LogisticPack, 1000);
                }
                if (factory.InventoryOf(item) <= 0)
                {
                    message = "No " + itemNames[item] + " in your pocket";
                    if (errorSound != null) errorSound.Play();
                }
                else
                {
                    message = "Insertion requested";
                    if (collectSound != null) collectSound.Play();
                }'''),
    ('''            else
            {
                int placed = factory.PasteBlueprint(cell);
                message = placed + " ghosts placed: construction robots build them from your pocket";
            }''',
     '''            else
            {
                factory.RequestPasteBlueprint(cell);
                message = "Paste requested";
            }'''),
    ('''            if (factory.StartResearch(t))
            {
                message = "Researching " + techNames[t] + ": feed labs " + factory.techRed[t] + " red"
                    + (factory.techGreen[t] > 0 ? " and " + factory.techGreen[t] + " green" : "") + " packs";
                if (rotateSound != null) rotateSound.Play();
            }
            else''',
     '''            if (factory.CanResearch(t))
            {
                factory.RequestStartResearch(t);
                message = "Research requested: " + techNames[t];
                if (rotateSound != null) rotateSound.Play();
            }
            else'''),
])

# ------------------------------------------------------- FactoriumPrototypeBuilder
patch("Assets/Factorium/Editor/FactoriumPrototypeBuilder.cs", [
    ('''            CreateProgram("Factory/FactorySimulation");
            CreateProgram("UI/FactoryView");''',
     '''            CreateProgram("Factory/FactorySimulation");
            CreateProgram("Factory/FactoryPocket");
            CreateProgram("UI/FactoryView");'''),
    ('''            var factory = new GameObject("Factory state").AddUdonSharpComponent<FactorySimulation>();
            var view = new GameObject("Factory display").AddUdonSharpComponent<FactoryView>();
            factory.view = view;
            view.factory = factory;''',
     '''            var factory = new GameObject("Factory state").AddUdonSharpComponent<FactorySimulation>();
            // VRC Object Sync: exactly one client owns and steps the world; the
            // rest request actions and render manual-sync snapshots.
            factory.gameObject.AddComponent<VRC.SDKBase.VRCObjectSync>();
            var view = new GameObject("Factory display").AddUdonSharpComponent<FactoryView>();
            factory.view = view;
            view.factory = factory;
            CreatePocketTemplate(factory);'''),
    ('''        private static void CreateProgram(string relativePath)''',
     '''        [MenuItem("Factorium/Upgrade Prototype Scene for Multiplayer")]
        public static void UpgradePrototypeSceneForMultiplayer()
        {
            UnityEngine.SceneManagement.Scene scene = EditorSceneManager.GetActiveScene();
            if (scene.path != ScenePath)
            {
                Debug.LogError("Open " + ScenePath + " before upgrading it for multiplayer.");
                return;
            }
            if (scene.isDirty)
            {
                Debug.LogError("Save the current scene changes before running the multiplayer upgrade.");
                return;
            }

            CreateProgram("Factory/FactoryPocket");
            try
            {
                UdonSharpCompilerV1.CompileSync();
            }
            catch (Exception exception)
            {
                Debug.LogError("UdonSharp compilation failed; the scene was not changed.\\n" + exception);
                return;
            }
            if (UdonSharpProgramAsset.AnyUdonSharpScriptHasError())
            {
                Debug.LogError("UdonSharp reported a script error; the scene was not changed.");
                return;
            }

            FactorySimulation factory = UnityEngine.Object.FindObjectOfType<FactorySimulation>();
            if (factory == null)
            {
                Debug.LogError("The active prototype scene has no FactorySimulation.");
                return;
            }

            CreatePocketTemplate(factory);
            EditorSceneManager.MarkSceneDirty(scene);
            if (!EditorSceneManager.SaveScene(scene))
                Debug.LogError("The multiplayer pocket template was added but the scene could not be saved.");
        }

        /// The per-player pocket lives on a VRC Player Object so each instance has
        /// its own inventory, crafting queue and blueprint, synced for the world
        /// owner to validate actions against.
        private static void CreatePocketTemplate(FactorySimulation factory)
        {
            VRC.SDKBase.VRCPlayerObject[] existing =
                UnityEngine.Object.FindObjectsOfType<VRC.SDKBase.VRCPlayerObject>();
            for (int i = 0; i < existing.Length; i++)
            {
                FactoryPocket pocket = existing[i].GetComponent<FactoryPocket>();
                if (pocket == null) continue;
                pocket.factory = factory;
                UdonSharpEditorUtility.CopyProxyToUdon(pocket);
                return;
            }

            GameObject template = new GameObject("Factory player pocket template");
            VRC.SDKBase.VRCPlayerObject playerObject = template.AddComponent<VRC.SDKBase.VRCPlayerObject>();
            FactoryPocket newPocket = template.AddUdonSharpComponent<FactoryPocket>();
            newPocket.factory = factory;
            UdonSharpEditorUtility.CopyProxyToUdon(newPocket);
        }

        private static void CreateProgram(string relativePath)'''),
])

# ------------------------------------------------------------ FactoriumBridge
patch("Assets/Factorium/Editor/FactoriumBridge.cs", [
    ('''            if (parts[0] == "teleport" && parts.Length >= 2)''',
     '''            if (parts[0] == "snapshot" && parts.Length >= 2)
            {
                // Round-trip the multiplayer world snapshot: serialise, disturb the
                // world, apply, and prove the disturbance is gone.
                int disturb = ParseInt(parts[1], 3);
                sim.worldSnapshot = sim.BuildWorldSnapshot();
                int before = sim.ticks;
                for (int i = 0; i < disturb; i++) sim.Step();
                bool restored = sim.ApplyWorldSnapshot() && sim.ticks == before;
                return restored
                    ? Ok(command, "snapshot round trip ok (restored tick " + before + ")", "")
                    : new BridgeResult { id = command.id, status = "error",
                        message = "snapshot round trip failed", detail = "" };
            }

            if (parts[0] == "teleport" && parts.Length >= 2)'''),
])

print("patched %d sites" % OK)
