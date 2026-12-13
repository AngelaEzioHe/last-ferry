# Last Ferry · Player guide

[中文说明](../README.md) · [Build from source](DEVELOPMENT.md)

## Play

Download **Last-Ferry.html** from [Releases](https://github.com/AngelaEzioHe/last-ferry/releases) when available or run `npm ci` and `npm run build` from the source directory. Open the downloaded file or **dist/Last-Ferry.html** in a desktop browser with WebGL 2 enabled. This single file embeds the game, all 73 GLBs, styles, shaders and sound generators. No installation or connection is required to play. Chrome on macOS was tested. Use headphones for directional cues. The game includes flashes of lightning and a light pulse. Settings can reduce flashes and camera movement, enlarge captions, change sensitivity and volume, or hide the direction marker.

默认界面为简体中文。双击打开离线版，选择「新游戏」和难度，然后点击「开始疏散」。先到候船大厅左前方阅读调度单，长按 E 互动。按 M 查看地图，按 J 查看任务，按 I 查看背包。返回主菜单后可选择「继续游戏」。右上角可切换语言，也可在设置里减弱闪电和镜头晃动。

For English, click **ENGLISH** at the upper right. Pick **New game**, choose the difficulty and click **Begin crossing**. Leave the seed blank for a new run or enter a number to repeat the same starting conditions. Seed 650 on Story is a useful first trip. Start at the desk in the northwest corner of the hall. Follow the dispatch slip to the staff office.

| Difficulty | Departure countdown | What changes |
| --- | --- | --- |
| Story | 18 min | Gentler pursuit and damage, room for collecting evidence |
| Survival | 15 min | Default pressure and resources |
| Nightmare | 12 min | Faster pursuit and heavier damage |

The 10–15 minute experience depends on exploration, navigation and reading. Menus and conversations freeze the clock. A player who already knows the codes and route can finish sooner.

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
- Dim your light, turn corners and crouch to break pursuit. Lockers marked for hiding provide cover. A Listener follows sound particularly well. Fog reduces sight range. Pump repairs make noise and return some battery charge.
- Supplies take one slot each. If the pack is full the cache stays available. Progress items and the ten archive entries use separate storage. A run varies supplies, the nurse’s request, patrols, codes, weather timing and the service gate. Necessary quest components have fixed locations.
- Use the chart to track tasks. The diamond points toward the destination in a straight line. Walls still matter. Passage markers connect separate map levels. You can return to shore from the aft end of the ferry until you confirm departure at the bridge.

<details>
<summary>Route and ending spoilers</summary>

Read dispatch, unlock the office and take the pass. Leave through either exit. Fit the Tide Mart belt to the east pump and the Warehouse 09 fuse to the west pump in either order. Read the warehouse shift book for the dock switch. Recover the triage recording in Tent 01, use the south stairs to calibrate the customs rooftop aerial, and energize the docks. These jobs can overlap. Follow the lighthouse stairs up to the radio, answer on the new band and return to Pier 04. Board, open the bridge and use the console.

Lin needs the pharmacy parcel. Mei needs water or food, with a guaranteed matching supply by the picnic table. Help neither survivor for **Adrift**, one for **A light remains**, or both for **All hands**. **Silent passage** also requires the ship's ledger and at least seven archive entries in total, including that ledger. The clock expiring or health reaching zero produces a separate failure screen.

</details>

## Saves and recovery

There is one active run per browser storage location. The game saves periodically in safer conditions, on progress and inventory changes, on returning to the menu and on page exit when possible. Pause also offers **Save and resume**. New game replaces the active run. Restart uses its original seed. Winning clears Continue.

Major progress creates a checkpoint. Loading it restores at least 65 health and 40 battery charge, rewinds at least 30 seconds up to the start, and gives at least three minutes remaining. Reloading a save recreates patrols from the seed with a short grace period. Their exact positions and transient sounds are not serialized. If persistent storage is blocked, saves fall back to memory until the page closes. Browsers may separate saves for local files, hosted copies and private windows.
