# Xiangqi Quest: status

What is built, what is in progress, and what is open. The decisions behind each part live in
[SPEC.md](SPEC.md). Update this file in the commit that merges a branch, and when an agent starts or stops.

Last update: 2026-12-03, `fix/tap-size` merged.

## On main

| Part | SPEC | Notes |
|---|---|---|
| Rules engine, bot, solver, level generator | §3 | |
| Curriculum v3: table of 100 rows (`curriculum.ts`), recipes by row, the v3 bank, a review level before each boss; level pipeline in [LEVELS.md](LEVELS.md) | §3, §4.2, §4.4 | The Advisor alone holds at 2 moves (D25); classic mate shapes not checked against a Xiangqi reference |
| Goal card, goal pennant, tips, danger tips, check cue | §5 | |
| Piece look per level, Show icons, restart key | §5 | |
| Level 0, basics, piece intro cards | §6 | |
| Boosters with lessons at L7, L8, L31; locked ones hidden | §7 | |
| Endless bank; random scene per endless level | §8 | |
| Saga map: living scene, node states, chapter regions, gate bosses, progress scroll, walk, cutscenes | §9 | Walk onto and off a gate node not seen in motion |
| Map opens on the level Next starts | §9 | |
| Capture effect, 勝 seal, chapter board scenes, music and SFX | §10 | |
| Result: Next and "Highest level" buttons | §11 | |
| "Why can't this move" tips (`refusalOf`), rules audit `scripts/levels/rules-audit.ts`, taught before met, wired into the generator and `verify.ts` | §4.3, §5 | Tip on the first tap sometimes missing in the browser; cause not found |
| Opening clash: flash, shock rings, ink that fades | §6 | |
| Rulebook ("Sổ tay luật"): map button, 24 rules with diagrams, replay a learn level; registry `src/game/config/rules.ts` | §9 | check.pin (L73), check.escape (L75) and mate.noMoves (L83) learned and replayed from the Rulebook in the browser |
| Endless "Tàn cuộc": every even endless level an endgame vs the bot, difficulty 1–5 (bank of 40, `pnpm endgames`), stalemate and mate notes | §8 | Hermes speed unknown (node counts only); in-game Hint on an endgame covered by tests only; existing saves past L101 get new content |
| "Play the bot": full game vs the bot, 5 difficulties, opens after the Mate-in-1 boss; mode `bot`; level 0 in mode `welcome` (fixes the map locking after a welcome replay) | §8 | Loss and draw not played in the browser; levels 3–5 not played to a result |
| Beginner polish: pennant inside its target's point, review goal card names its rules, retrace gate (`returnOf`, L33 redone), every vi text translated | §4.3, §5 | |
| Plate buttons (map Home, Settings, Rules, Play the bot; Rulebook Back) hit the whole plate: about 42 px on a 390-px phone | §9 | |
| docs: SPEC.md, STATUS.md | | |

## In progress

| Branch | Worktree | Part | SPEC |
|---|---|---|---|

## Next, in order

1. Self-review done 2026-12-03 (only fail, tap size, fixed). Left for the user: the `packageId` (nibi.yml has `dev.nibi.xiangqi-quest`, SPEC names `zps.nguyenpqp.xiangqi-quest`), the Console modes, a phone check of CJK glyphs and sound. No submit without the user's go-ahead.

## Open items

- CJK glyphs inside i18n text (帥, 將, piece names) may have no font on Nibi. Not checked.
- The kit HUD shows "SCORE 0" on level 0.
- Not played in the browser on the v3 bank: the boss cutscenes (L44, L88), the Mate region on the map, the
  booster lessons on replay. Played to a win: L1, L5, L7, L8, L16, L22, L25, L31, L33, L73, L75, L80, L83, L100.
- L5, a learn level, opens with two cards before its goal card (Meet the Cannon, Smaller pictures) for a player
  who has not met the Cannon.
- `git stash` holds "general.safe intro at L62" from before v3. v3 teaches the pin at L73 (D7): drop it or keep
  it, the user's choice.
- Not run: the headless sim (`nibble nibi-login` needed), speed and memory on a real phone. The 10 map region
  images take about 16 MB of GPU memory at boot.
- Vietnamese fit on the map scrolls not checked ("Pháo đài ven sông" is the longest name).
- `IDLE_HINT_UNTIL = 40` may need to become 66.
- Confirm the `packageId` before the first deploy.
- The bot seed formula `level.id + history.length` is copied in four places (board-scene, early.ts, booster.ts, hidden-rules.ts).
- A warning on a pinned piece before the tap: offered, not chosen. Revisit after the user plays the tip.
- Before a submit, the Console must accept the modes `bot` (full game vs the bot) and `welcome` (level 0):
  no file in the repo declares a mode. Telemetry is off in dev, so both work on the device now.
- "Play the bot": Vietnamese fit of the "Đấu với máy" map label not checked on screen. Bot speed on Hermes not measured (level 5: about 41 ms a move in Node on this PC).
