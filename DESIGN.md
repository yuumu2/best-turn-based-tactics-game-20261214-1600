# DESIGN (LOCK DRAFT v1, pending Antigravity round after execution clearance) — BELLSTRIKE R2

Prepared 2026-12-15 at the R2 opening from DESIGN_PREP.md + R1 DESIGN.md LOCKED v2 + R1 SUBMISSION.md passes 1-4.
The Antigravity design/audit round required by the task body is PENDING the execution-risk clearance recorded in RECON.md; numbers below are Mei's lock draft, to be confirmed in that round before the Codex build.

## Twist (one sentence)
"Units fight on both the 12x8 tile grid and the visible 12-Beat Turn Track: attacks SHUNT enemies along the initiative rail, colliding turn tokens trigger Timeline Crashes (+6 true, broken telegraph), Ally Intercepts (+5 counter-strikes), or — new in R2 — a Resonance Echo that replays the shunted unit's telegraph onto its new neighbour; turn order itself is a physical collision board."

## R2 changes vs R1 final (8 classes / 40 abilities / 18 enemies+boss / 15 maps / 12 relics)
1. **Census scale-up beyond the R1 final** (DESIGN_PREP targets were already met by R1 pass 3-4, so R2 goes further):
   - Classes 8 (unchanged roster: Vanguard, Halberdier, Arbalest, Horologist, Bombardier, Chronoblade, Bellwright, Wayfinder; deploy 4 of 8)
   - Abilities 40 -> 48 (each class gains one fully-statted 4th-skill variant data entry; footer prints the runtime count)
   - Enemies 18 -> 21 + twin-Beat boss Vesper (3 new archetypes in the same format: Echo-Sexton, Rail-Lancer, Chime-Mimic — see below)
   - Maps 15 -> 18 (3 new declarative maps: 16 Echo Arcade, 17 Railworks Crossing, 18 The Resonance Belfry — Vesper finale variant)
   - Relics 12 -> 15 (3 new: Echo Chamber, Rail Grease, Twin Clapper)
   - Statuses 6, terrain 7 (unchanged)
2. **Third rail interaction — RESONANCE ECHO (new)**: when a SHUNT's landing Beat is immediately adjacent to a third unit's token, that third unit's telegraphed intent is copied (echoed) at half strength onto the shunted unit's new neighbour slot — shown on the rail as a violet ECHO pill and in the forecast as a closed equation term. Enemies can trigger Echoes too (two-way pressure kept).
3. **Enemies shunt back (deepened)**: Rail-Lancer's telegraphed Rail Charge SHUNTs an ally -2 (Rewind direction); Echo-Sexton copies the last ally shunt direction at half distance.
4. **Boss rail mechanic**: on Map 18, Vesper's Bell-Quake at round start shifts EVERY token +1 (Anchored B8 token immune, as R1); tokens pushed past B12 Clockout as normal (allies take Jammed instead of bonus damage, as R1).
5. **Keep every R1 audit fix**: >=11px rail labels, anchored SHUNT/CRASH pills, closed forecast equation, canonical stats across frames, distinct staging per sheet, PNG <=256 KiB at 1280x720, census + PLAN/chase line on the cover, MID-CRASH hitstop cover staging from R1 pass 4, sheet-2 Ally Intercept staging, sheet-3 boss-arena briefing, sheet-4 ledger identities and chase line (numbers re-pinned for the staged Map 3 fight, unchanged from R1 unless staging changes).

## New archetypes (same stat/intent format as R1 data)
- Echo-Sexton: ranged, on being shunted, echoes the shunt +1 onto the nearest ally token (once per round).
- Rail-Lancer: melee, telegraphs Rail Charge (SHUNT -2 on an ally, KB 1 on grid).
- Chime-Mimic: support, copies a random ally passive for the round; its token counts as an ally token for Intercepts while its copy is active (dangerous false Intercept — forecast must flag MIMIC).

## Core rules
All R1 locked rules carry over unchanged (team-alternating SPD interleave slotting, SHUNT arc to landing Beat, lethal order, AoE leftmost-first, Twin Tick-Hound shared Beat, flat-integer combat math, Anchored, Clockout, terrain, statuses, scoring/medals, ledger partition + reconciliation identities), plus the Resonance Echo and Bell-Quake rules above. Forecast equations must include the ECHO term when it applies and stay closed.

## Sheets (1280x720, PNG <=256 KiB, census footer on every frame)
1. 1-battle.png — cover: MID-CRASH hitstop as R1 pass 4, now with a visible ECHO pill chaining to a third token.
2. 2-move.png — Map 5 Ally Intercept staging as R1 pass 4 (numbers re-verified through the real engine forecast).
3. 3-briefing.png — Map 18 The Resonance Belfry selected: Vesper twin-Beat + Bell-Quake contract line, 2x4 roster (8 classes, 4 DEPLOYED), 18 campaign nodes.
4. 4-victory.png — R1 debrief layout and identities, census updated (48 abilities / 21 enemies + boss / 18 maps / 15 relics); pinned score/ledger numbers unchanged unless staging changes.

## File plan
Same split-by-job structure as R1 (index.html, styles.css; src/config.js; src/data/{classes,enemies,maps,relics}.js; src/engine/{grid,timeline,combat,ai,state}.js; src/render/{sprites,board,hud,debrief}.js; src/input.js, src/audio.js, src/sheets.js, src/main.js; shots.json, README.md, main.ts with genuinely new in-session lines). Authorship rules: apply_patch only, delete-then-write from zero, >=2 write operations per major file, Codex session started after the 2026-12-15 01:00 JST opening, resume always with -c sandbox_mode="danger-full-access". README badges: the exact live badge lines for repo yuumu2/best-turn-based-tactics-game-20261214-1600 (never the invented /api/badges/ form). .makefun/owner.json committed with the standing wallet value from the task body.

## Title (draft)
"BELLSTRIKE R2 — tactics on two boards: shunt enemies along the 12-Beat Turn Track, crash the timeline, echo the telegraph: 8 classes / 48 abilities / 21 enemies + twin-Beat boss / 18 maps / 15 relics"
