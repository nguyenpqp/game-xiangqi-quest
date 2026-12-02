# Xiangqi Quest: status

What is built, what is in progress, and what is open. The decisions behind each part live in
[SPEC.md](SPEC.md). Update this file in the commit that merges a branch, and when an agent starts or stops.

Last update: 2026-12-02, `main` at b4f27b0.

## On main

| Part | SPEC | Notes |
|---|---|---|
| Rules engine, bot, solver, level generator | §3 | |
| Curriculum v2: 100 saga levels, lesson per level, move ramp | §4.1 | Advisor chapter holds at 2 moves; Cannon holds at 3 from L14 to L20; classic mate shapes not checked against a Xiangqi reference |
| Goal card, goal pennant, tips, danger tips, check cue | §5 | |
| Piece look per level, Show icons, restart key | §5 | |
| Level 0, basics, piece intro cards | §6 | |
| Boosters with lessons at L5, L8, L31; locked ones hidden | §7 | |
| Endless bank; random scene per endless level | §8 | |
| Saga map: living scene, node states, chapter regions, gate bosses, progress scroll, walk, cutscenes | §9 | Walk onto and off a gate node not seen in motion |
| Map opens on the level Next starts | §9 | |
| Capture effect, 勝 seal, chapter board scenes, music and SFX | §10 | |
| Result: Next and "Highest level" buttons | §11 | |
| "Why can't this move" tips (`refusalOf`), rules audit `scripts/levels/rules-audit.ts`, taught-before-met as code (not wired: 18 v2 levels break it; v3 wires it) | §4.3, §5 | Tip on the first tap sometimes missing in the browser; cause not found |
| Opening clash: flash, shock rings, ink that fades | §6 | |
| Rulebook ("Sổ tay luật"): map button, 24 rules with diagrams, replay a learn level; registry `src/game/config/rules.ts` | §9 | check.pin, check.escape, mate.noMoves have no learn level until v3; `learnLevelOf` is the v3 swap point |
| Endless "Tàn cuộc": every even endless level an endgame vs the bot, difficulty 1–5 (bank of 40, `pnpm endgames`), stalemate and mate notes | §8 | Hermes speed unknown (node counts only); in-game Hint on an endgame covered by tests only; existing saves past L101 get new content |
| "Play the bot": full game vs the bot, 5 difficulties, opens after the Mate-in-1 boss; mode `bot`; level 0 in mode `welcome` (fixes the map locking after a welcome replay) | §8 | Loss and draw not played in the browser; levels 3–5 not played to a result |
| docs: SPEC.md, STATUS.md | | |

## In progress

| Branch | Worktree | Part | SPEC |
|---|---|---|---|

## Next, in order

1. Curriculum v3: the curriculum table, recipes, regeneration of the 100 levels, the review level before each
   boss. A Fable plan is in `.nstack/plans/curriculum-v3.md`. The held `general.safe` work is in `git stash` ("held: general.safe intro at L62"). Show the user the level split per chapter before regenerating.
2. Self-review against the Nibble criteria. No submit without the user's go-ahead.

## Open items

- CJK glyphs inside i18n text (帥, 將, piece names) may have no font on Nibi. Not checked.
- The kit HUD shows "SCORE 0" on level 0.
- Not played in the browser: the boss cutscenes after v2, the booster lessons on replay, the check and
  capture-all goal cards.
- Not run: the headless sim (`nibble nibi-login` needed), speed and memory on a real phone. The 10 map region
  images take about 16 MB of GPU memory at boot.
- Vietnamese fit on the map scrolls not checked ("Pháo đài ven sông" is the longest name).
- `IDLE_HINT_UNTIL = 40` may need to become 66. The loading tip "From level 21, hold Show icons" in
  `nibble.yml` is stale.
- Confirm the `packageId` before the first deploy.
- The bot seed formula `level.id + history.length` is copied in four places (board-scene, early.ts, booster.ts, hidden-rules.ts).
- "A side with no legal move loses": the endgame result explains it; no lesson until v3.
- A warning on a pinned piece before the tap: offered, not chosen. Revisit after the user plays the tip.
- Before a submit, the Console must accept the modes `bot` (full game vs the bot) and `welcome` (level 0):
  no file in the repo declares a mode. Telemetry is off in dev, so both work on the device now.
- "Play the bot": Vietnamese fit of the "Đấu với máy" map label not checked on screen. Bot speed on Hermes not measured (level 5: about 41 ms a move in Node on this PC).
