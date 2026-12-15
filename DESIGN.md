# DESIGN (LOCKED v2) — BELLSTRIKE R2

Locked 2026-12-15 by Mei after the Antigravity critique round (DESIGN_AGY_CRITIQUE_RAW.txt; all 6 MUST FIX adopted, both NICE adopted). Base rules are R1 BELLSTRIKE LOCKED v2 (in ~/workspace/makefun_tactics/DESIGN.md and DESIGN_AGY.md 3.x for per-unit stats) carried over unchanged except where this file overrides. Where R1 final (pass 4) census/numbers are pinned, they stay pinned unless this file re-pins them.

## Twist (one sentence)
"Units fight on both the 12x8 tile grid and the visible 12-Beat Turn Track: attacks SHUNT enemies along the initiative rail, colliding tokens trigger Timeline Crashes (+6 true), Ally Intercepts (+5), or a Resonance Echo (+4 true to the token beside the landing Beat) — turn order itself is a physical collision board."

## Census (final, from line one)
- 8 classes (Vanguard, Halberdier, Arbalest, Horologist, Bombardier, Chronoblade, Bellwright, Wayfinder), deploy 4 of 8.
- 48 abilities = 6 per class, ALL reachable: 3 hotkey actives [1-3] + 1 passive + 2 loadout variants. A variant replaces hotkey slot [2] or [3] via the briefing loadout toggle (shown on Sheet 3 roster kit lines as "ALT: <name>"). check-sheets must assert every ability id appears in the loadout data.
- 21 enemy archetypes + twin-Beat boss Vesper (footer: 21 ENEMIES + TWIN-BEAT BOSS).
- 18 maps, 15 relics, 6 statuses, 7 terrain types.
- Census footer (runtime counts from data, every frame): "BELLSTRIKE R2 | 8 CLASSES - 48 ABILITIES - 21 ENEMIES + TWIN-BEAT BOSS - 18 MAPS - 15 RELICS | <map & phase> | <counts> | <hotkeys>".

## Resonance Echo — ONE unified rule (critique MUST 1)
- Trigger: a SHUNT (either direction, either team) whose shunted unit SURVIVES its landing resolution (slide, Crash, or Intercept). If the shunted unit dies, no Echo.
- Target: the token at D+1 (landing Beat + 1); if D+1 is empty or off-rail, the token at D-1; if both empty, no Echo. (Deterministic tie-break: D+1 first.)
- Effect: the resonance hurts the shunted unit's OWN side: if the target token is on the SAME team as the shunted unit, it takes +4 TRUE damage (Echo bucket in the ledger). If it is on the OPPOSING team, it takes Jammed (-2 MV) instead of damage. On Sheet 1 the shunted Sexton dies, so Echo never triggers. The shunted unit itself is never its own Echo target; the Crash occupant that bumped away from D is checked at its NEW Beat (so a bump to D+1 can be the Echo target).
- Forecast: Echo is a SEPARATE closed clause, never inside the main damage sum: "| ECHO B8 <UNIT> -4 TRUE (15 -> 11 HP)" or "| ECHO: NONE".
- Echo events count inside the "Crashes, Intercepts & Echoes x50" score category.
- New relics (exact specs; none is held in any staged sheet, so no staged forecast changes): Echo Chamber — your Echoes deal 6 instead of 4. Rail Grease — your SHUNTs gain +1 distance. Twin Clapper — the first Crash each round deals +3 extra true damage to the occupant.

## New enemies (one definition each; critique MUST 2/3)
- Echo-Sexton (ranged): PASSIVE only — when it is shunted and survives, once per round it echoes a +1 SHUNT onto the nearest ally token (Beat distance, tie = lower Beat). No active copy mechanic.
- Rail-Lancer (melee): telegraphs Rail Charge — SHUNT -2 on one ally + KB 1 on the grid. Rewind floor: a shunt landing below B1 stops at B1 and applies Jammed (no low-side Clockout).
- Chime-Mimic (support): at battle start it deterministically copies the passive of the deployed ally class with the LOWEST SPD; the copy is displayed ("MIMIC: <passive name>"). While the copy is active its token counts as an ALLY token for Intercepts; if an enemy is shunted into it, the Mimic takes the +5 Intercept damage itself and the copy ends ("MIMIC BROKEN" in the forecast). No randomness anywhere.
- Enemy shunt matrix: enemy shunting an ally into an ENEMY token = Hostile Block (ally takes Jammed, enemy occupant takes nothing). Enemy shunting an ally into an ALLY token = Jammed as R1. Enemy Clockout past B12 = forfeits round, no bonus damage (R1 wording; Jammed is NOT a Clockout effect).

## Boss rail mechanic — Bell-Quake (Map 18 only)
At round start Vesper's Bell-Quake shifts EVERY token +1, resolved rightmost-first (B12 -> B1). A token that would enter Vesper's Anchored B8 Beat stays in place and takes Jammed (ally) or Staggered (enemy). A token pushed past B12 Clockouts under the normal R1 rule. Anchored B8 token itself never moves.

## Sheets (1280x720, PNG <= 256 KiB, census footer on every frame, all labels >= 11px)
Terrain follows each arena's shape. Map 3 descends eastward in stepped bands, Map 5 has a moat around the central keep, and Map 18 uses clock-face spokes, a raised ring and low outer corners. Sheet 4 derives its 1,450-point Chrono-S threshold with `parScoreForMap(state.map)`.
All displayed numbers must be COMPUTED from staged data by the engine/render code (forecasts, ledger sums, score sums), never hard-coded strings that can drift; check-sheets.mjs asserts the identities below.
1. 1-battle.png — Map 3 Foundry Bell-Steps, Round 2. The same four heroes as Sheet 4 face a full-HP roster on the canonical rail. Arbalest (B4) at (4,3) on H2 fires Pinning Shunt at Crossbow-Sexton (B5) at (9,3). The Sexton survives the direct hit at 1 HP and dies on impact with Censer-Pyre at B7. The engine computes "10 BASE + 3 HIGH - 0 ARM = 13 DIRECT (14 -> 1 HP) | SHUNT B5 -> B7 CRASH | +6 CRASH = 19 TOTAL DMG (14 -> 0 HP) | ECHO: NONE | THREAT: NONE - SEXTON BROKEN". Show the single-line forecast, one 19 DMG hero numeral, a single attack arrow and impact burst, HP previews, and cased B5/B7 drop-lines. Held relics are Pendulum Boots and Iron Counterweight.
2. 2-move.png — Map 5 Astral Spire Ramparts Ally Intercept staging exactly as R1 pass 4 (Bombardier Concussion Bell vs Tick-Hound: 7 BASE + 3 HIGH - 0 ARM = 10 DIRECT, shunt B2 -> B3 into Chronoblade = +5 INTERCEPT, 15 DMG total, 12 -> 0 HP; incoming intents net of ARM 2), PLUS one Rail-Lancer at the board edge telegraphing "RAIL CHARGE: SHUNT -2" with a "REWIND FLOOR B1" note in the intent list.
3. 3-briefing.png — Map 18 The Resonance Belfry selected: live board, Vesper twin-Beat B2/B8, contract line naming Bell-Quake ("BELL-QUAKE: ALL TOKENS +1 AT ROUND START"), twist legend "SHUNT -> CRASH / INTERCEPT / ECHO / CLOCKOUT", roster 2x4 (8 classes, 4 DEPLOYED, kit lines show ALT variant names), campaign nodes as a 3x6 grid (18 nodes, all labels >= 11px).
4. 4-victory.png — Map 3 debrief, header "VICTORY - MAP 3/18: FOUNDRY BELL-STEPS CLEARED (ROUND 4 / PAR 5)", PLATINUM 1,305 PTS, chase "NEXT TIER: CHRONO-S at 1,450 pts - +145 to go". Ledger (Echo bucket added; re-pinned 2026-12-15 after the Antigravity audit so bucket totals divide into exactly the 6 scored rail events — 2 Crashes x12 + 3 Intercepts x5 + 1 Echo x4): Direct 67 + Crash 24 + Intercept 15 + Echo 4 + Brazier 6 = 116 dealt = 101 enemy base HP + 7 healed + 8 overkill. Squad: 85 - 15 gross + 6 healed = 76/85. Score: Defeated 6x60=360 + Rail events (Crash/Intercept/Echo) 6x50=300 + Intents Broken 3x40=120 + Rounds Spared (5-4+4)x60=300 + Surviving Squad 4x75=300 - Gross Damage Taken 15x5=75 = 1,305. Relic draft 1-of-3 includes Echo Chamber (new) + Brass Escapement + Chime Resonator.

## File plan (one job per file, <300 lines each; same as R1)
index.html, styles.css; src/config.js; src/data/{classes,enemies,maps,relics}.js; src/engine/{grid,timeline,combat,ai,state}.js; src/render/{sprites,board,hud,debrief}.js; src/input.js, src/audio.js, src/sheets.js, src/main.js; game/check-sheets.mjs; shots.json, README.md, main.ts (kit entrypoint with genuinely new in-session lines). vendor/makefun-game.ts unchanged from kit.

## Build assertions (check-sheets.mjs, run before captures are accepted)
- Census recomputed from data = 8 / 48 / 21+boss / 18 / 15; every ability id reachable in loadout data.
- Sheets 1 and 2 use the canonical team-alternating SPD interleave from slotRound(). Sheet 1 shows Arbalest at B4, Crossbow-Sexton at B5 and Censer-Pyre at B7 with a lethal Crash and no Echo.
- Sheet-1 forecast string equals the pinned closed string above (computed, not typed).
- Sheet-4 identities hold exactly: 67+24+15+4+6 = 116 = 101+7+8; 85-15+6 = 76; score components sum to 1,305; chase gap 145; rail buckets divide into exactly 6 rail events (2 Crashes, 3 Intercepts, 1 Echo).
- Echo rule unit checks: D+1 priority, D-1 fallback, no Echo on lethal shunt, same-team target takes the +4 damage, opposing-team target takes Jammed not damage. Sheet-1 staging uses the real Map 3 teams (Pyre and Acolyte both enemies) — no team-swapped test fixtures.
