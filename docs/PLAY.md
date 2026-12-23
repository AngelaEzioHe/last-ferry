# Last Ferry · Player guide

[简体中文](../README.md) · [English home](../README.en.md) · [Build from source](DEVELOPMENT.md)

## Play

[Play online](https://angelaeziohe.github.io/last-ferry/) · [Download Last-Ferry.html](https://github.com/AngelaEzioHe/last-ferry/releases/latest/download/Last-Ferry.html) · [All releases](https://github.com/AngelaEzioHe/last-ferry/releases)

Use a desktop browser with WebGL 2, a keyboard and a mouse. To play offline, double-click **Last-Ferry.html** to open it in Chrome. The local build embeds all 75 models, styles, shaders and sound generators. Published releases may include fewer models. The source ZIP requires a [local build or dev server](DEVELOPMENT.md).

The game opens in Simplified Chinese. Click **ENGLISH** at the upper right, then **New game → Story → Begin crossing**. Leave the seed blank for a new run or enter `650` to reproduce the starting conditions in the [English screenshot](images/start-en.jpg). Walk up the center aisle, turn left just before the hanging 04 sign and **hold E** at the desk to read **Last dispatch**. It leads to the staff office.

The game includes lightning and light pulses. In Settings you can reduce flashes and camera movement, enlarge captions, adjust sensitivity and volume, or hide the direction marker. Turn off **Show first-person arms** to hide the hands and flashlight. **Reduce motion** removes breathing and step sway. Headphones help locate sounds.

| Difficulty | Departure countdown | What changes |
| --- | --- | --- |
| Story | 18 min | Gentler pursuit and damage, room for collecting evidence |
| Survival | 15 min | Default pressure and resources |
| Nightmare | 12 min | Faster pursuit and heavier damage |

Menus and conversations freeze the clock. Take your time reading the map and recovered documents.

## Controls

| Input | Action |
| --- | --- |
| W A S D, Shift | Walk, hold Shift to sprint |
| Mouse | Look around. If pointer lock is unavailable, drag to look or use arrow keys |
| C | Toggle crouch for quieter movement |
| Hold E | Read, search, talk, open doors, use machinery, enter or leave cover and cross passages |
| Click or Space | Discharge a pulse of light |
| F | Cycle low, high and off |
| 1 or 2 | Use first aid or a spare battery |
| I or Tab | Open or close the eight-slot pack. Select an item and drag its model to rotate |
| M | Chart. Click a numbered lead or place your own waypoint. Select a lead to clear a custom pin |
| J | Objectives, optional leads and past radio calls. The Archive tab holds collected documents |
| Digits, Backspace, Enter | Use a keypad. The on-screen buttons work too |
| Esc or P | Pause, return, save, retry, restart, adjust settings or go to the main menu |

## Survival

- The white line shows health. The thinner line below it tracks stamina. Rations reduce sprint fatigue for 90 seconds. Water restores stamina. Reserve a supply if a survivor asks for it.
- The flashlight and pulse share a battery. A normal pulse spends nine charge, interrupts visible infected within eight metres and draws others toward the noise. The heavy worker and the mutation recover faster. Fit two circuit boards from the pack to shorten recovery. A locked customs annex holds another upgrade.
- Dim your light, turn corners and crouch to break pursuit. Lockers marked for hiding provide cover. Fog reduces sight range. Pump repairs return some battery charge.
- Supplies take one slot each. If the pack is full the cache stays available. Progress items and the ten archive entries use separate storage. A run varies supplies, the nurse’s request, patrols, codes, weather timing and the service gate. Necessary quest components have fixed locations.
- Use the chart to track tasks. The diamond follows the target in view, and an arrow at the edge shows which way to turn. The distance is measured in a straight line. Passage markers connect separate map levels. You can return to shore from the aft end of the ferry until you confirm departure at the bridge.

| Infected | Spot the cue | What to do |
| --- | --- | --- |
| Deckhand · 甲板工 | Yellow rain gear. A grunt and a turn toward a pump as it starts. | Clear the approach and leave while it checks the machinery. The running hum is ambience. |
| Sprinter · 突袭者 | Lean frame. It coils low and makes a sharp rising call. | Move sideways during the warning. It rushes in the direction it picked and pauses to catch its breath. A pulse also interrupts the rush. |
| Rigger · 重装工 | Broad shoulders. It lifts both arms and gives a low warning at the marked movable barricade in West Warehouse. | Leave the yellow lane and go around either end. Pulse before contact if you have a clear view of the Rigger. |
| Listener · 听者 | Headgear. Short chirps as it checks a footfall. | Crouch behind cover and leave the last noisy spot. Sprinting carries through walls. |
| Bloom · 变异体 | Asymmetric growth. A drawn-out growl as it searches around the last place it saw you. | Dim the light, round a corner and hide or leave by another exit. |

The HUD captions these cues in Chinese and English, including when audio is muted.

<details>
<summary>Route and ending spoilers</summary>

Read dispatch, unlock the office and take the pass. Leave through either exit. Fit the Tide Mart belt to the east pump and the Warehouse 09 fuse to the west pump in either order. Read the warehouse shift book for the dock switch. Recover the triage recording in Tent 01, use the south stairs to calibrate the customs rooftop aerial, and energize the docks. These jobs can overlap. Follow the lighthouse stairs up to the radio, answer on the new band and return to Pier 04. Board, open the bridge and use the console.

Lin needs the pharmacy parcel. Mei needs water or food, with a guaranteed matching supply by the picnic table. Help neither survivor for **Adrift**, one for **A light remains**, or both for **All hands**. **Silent passage** also requires the ship's ledger and at least seven archive entries in total, including that ledger. The clock expiring or health reaching zero produces a separate failure screen.

</details>

## Saves and recovery

There is one active run per browser storage location. The game saves periodically in safer conditions, on progress and inventory changes, on returning to the menu and on page exit when possible. Pause also offers **Save and resume**. New game replaces the active run. Restart uses its original seed. Winning clears Continue.

Major progress creates a checkpoint. Loading it restores at least 65 health and 40 battery charge, rewinds at least 30 seconds up to the start, and gives at least three minutes remaining. Reloading a save recreates patrols from the seed with a short grace period and restores the barricade position from that save. Enemy positions and transient sounds are not serialized. If persistent storage is blocked, saves fall back to memory until the page closes. Browsers may separate saves for local files, hosted copies and private windows.
