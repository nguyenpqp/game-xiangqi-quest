# Xiangqi Quest: status

What is built, what is in progress, and what is open. The decisions behind each part live in
[SPEC.md](SPEC.md). Update this file in the commit that merges a branch, and when an agent starts or stops.

Last update: 2026-12-08, `feat/chase-rule` merged (a perpetual chase is banned in full games).

## On main

| Part | SPEC | Notes |
|---|---|---|
| Rules engine, bot, solver, level generator | §3 | |
| Curriculum v3: table of 112 rows (`curriculum.ts`), recipes by row, the v3 bank, a review level before each boss; level pipeline in [LEVELS.md](LEVELS.md) | §3, §4.2, §4.4 | The Advisor alone holds at 2 moves (D25); classic mate shapes not checked against a Xiangqi reference |
| Goal card, goal pennant, tips, danger tips, check cue | §5 | |
| Piece look per level, Show icons, restart key | §5 | |
| Level 0, basics, piece intro cards | §6 | |
| Boosters with lessons at L7 (Hint), L8 (Undo), L45 (Scan); locked ones hidden | §7 | |
| Endless levels: a full game from the start per level, no bank (feat/endless-games); random scene per endless level | §8 | |
| Saga map: living scene, node states, chapter regions, gate bosses, progress scroll, walk, cutscenes | §9 | Walk onto and off a gate node not seen in motion |
| Map opens on the level Next starts | §9 | |
| Capture effect, 勝 seal, chapter board scenes, music and SFX | §10 | |
| Result: Next and "Highest level" buttons | §11 | |
| "Why can't this move" tips (`refusalOf`), rules audit `scripts/levels/rules-audit.ts`, taught before met, wired into the generator and `verify.ts` | §4.3, §5 | Tip on the first tap sometimes missing in the browser; cause not found |
| Opening clash: flash, shock rings, ink that fades | §6 | |
| Rulebook ("Sổ tay luật"): map button, 24 rules with diagrams, replay a learn level; registry `src/game/config/rules.ts` | §9 | check.pin (L73), check.escape (L75) and mate.noMoves (L83) learned and replayed from the Rulebook in the browser |
| Endless "Tàn cuộc": every even endless level an endgame vs the bot, difficulty 1–5 (bank of 40, `pnpm endgames`), stalemate and mate notes; feat/endless-games removed the bank and these endless levels, `pnpm endgames` now writes only the saga play-outs, and the endgame bot stays for L133–L135 | §8 | Hermes speed unknown (node counts only) |
| Level 0 in mode `welcome` (fixes the map locking after a welcome replay). "Play the bot", its picker and mode `bot` were removed by feat/endless-games: endless full games replace them | §8 | |
| Beginner polish: pennant inside its target's point, review goal card names its rules, retrace gate (`returnOf`, L33 redone), every vi text translated | §4.3, §5 | |
| Plate buttons (map Home, Settings, Rules; Rulebook Back) hit the whole plate: about 42 px on a 390-px phone | §9 | |
| Map top scroll: Boss line kept 16 px clear of the star count (vi overlap); booster lessons queued in one round each end with their card | §7, §9 | Played in the browser 2026-12-03: boss cutscenes L44 and L88, gate walk on and off, Mate region, booster lessons on replay, Play the bot loss, draw at 100 moves and levels 3–5 to a result, vi fit of map names, Đấu với máy label and goal cards |
| Goal ring (red, gold edge, slow breath) replaces the pennant on the board and the goal card (fix/goal-ring) | §5 | Played in the browser 2026-12-03 on L5, L11 (empty point), L31 |
| L12 wins by quiet Cannon moves; `rowProblems` refuses a rule shown before its learn row (fix/l12-cannon-quiet) | §4.4 D28 | `row-checks.test.ts` 11/11; L12 not yet played in the browser |
| Level 0 meets only Generals and Chariots (black Chariot target); the lit frame on levels 0–3 is gone (fix/welcome-basics) | §6 | Played in the browser 2026-12-03: level 0 cards and board, level 3 |
| The first level 0 win starts level 1 after the map walk (fix/welcome-to-level1) | §6 | Played in the browser 2026-12-03: fresh player, level 0 won, level 1 opened by itself |
| The opening scene always plays to its end, no tap-to-skip (fix/opening-no-skip-first) | §6 | Played in the browser 2026-12-03: no tap zone in the opening; it ran to its end and opened level 0 |
| The boss cutscene frames the chapter the boss opens, not the chapter after it (`chapterOffset`, fix/cutscene-pan) | §9 | Played in the browser 2026-12-03 at 540x960: bosses L10, L22, L88 (card frame), Next and Home after L10, skip on L22; the new frame is an inferred reading of the user's report |
| 112 levels in 10 chapters, one new thing per level: Chariot 1–12, Soldier 13–24, Cannon 25–36, Horse 37–50, Elephant 51–62, Advisor 63–72, General 73–82, Check 83–92, Mate in 1 93–100, Mates in 2–3 101–112; Endless from L113; checks in `scripts/levels` refuse a rule shown early and two new things on one level; the bot keeps untaught kinds still; fail streaks start again (save v2); the Horse cutscene shows its first 12 levels (feat/level-pattern) | §4, §7, §9 | Played in the browser 2026-12-03 at 540x960 on a fresh profile: level 0 and L1–L37 in order (bosses L12, L24, L36 in that flow), then L44, L45, L50, L62, L72, L82, L92, L100, L112 by `?level=`. L1–L112 played: each won with 3 stars in `minMoves` on its stored line, L7 and L8 through their Hint and Undo lessons. Next after L112 opens Endless L113 (not played). Cutscenes after L12 (from an edited save), L24, L36. The old save on 127.0.0.1:5173 is not cleared |
| 12-rung full-game bot (`RUNG_LIMITS`), a match level from a rung plus odds, `match-ladder` with a sign test (feat/rung-table); the picker it tuned was removed by feat/endless-games | §8 | Ladder 2026-12-04, 100 games a pair: each rung beats the one below (5v4 and 12v11 at 59%; 12v11 90/100 after feat/endless-games gave rung 12 a quiescence search); notes in `.nstack/notes/rung-ladder.md`. Seen in the browser at 540x960, en and vi: picker, goal line and card n/12, endgame 132 at 5/5, rung 12 replies in about 0.4 s. Bot time on a phone not measured |
| Ink-wash see-through board: ink grid on faint paper, chapter accent on the frame and river; `res/img/board.png` removed (feat/ink-board) | §5 | Seen in the browser 2026-12-03 at 540x960 before the 112-level saga: L5, L28, L42, L60, L88, L95, a Chariot selected, the Hint arrow. After the rebase onto it, 2026-12-04: L1 (Chariot selected, move dots), L30, L100. River text uses the device font, not yet seen on a Nibi phone |
| The black characters: a still black twin of the new kind on the first 4 rows of the Cannon, Horse, Elephant and Advisor chapters (L25–28, L37–40, L51–54, L63–66), both sides on the Intro card; a held black kind never moves, and the round refuses a red move that leaves black held, with the tip `assist.why.held`; a level refuses at most 1 red first move, and L9 is made again under that bound (feat/black-glyphs) | §4 | Checks 2026-12-04: `pnpm check` 5/5, scripts vitest 152, rules-audit clean, no row reaches a held end within its move limit, 17 rows differ from before the branch (the 16 twin rows and L9). Played in the browser at 720x1280: L9 through its Hint and Undo lessons, off-line first moves g2d2, f1e1, g2a2 and g2h2, each ending as a win or out of moves, never `held`; a refused g5g8 shows no mark and its tip. |
| The held check covers a revive: the generator and verify refuse a held end within the move limit plus a revive's moves but the last (`HELD_PAST_LIMIT`); `HELD_SWEEP=1` sweeps the whole bank. The chapter 1 and chapter 5 regions get a colour gain (`PALE` in `scripts/region-art.py`) (fix/held-pale) | §4 | Checks 2026-12-07: `pnpm check` 5/5, scripts vitest 153 in about 10 s, a full sweep at the raised bound finds no held row, no level data changed. Regions seen at 1:1 over the map background in a preview, not yet in the game |
| Three teaching chapters, L113–L142: 11 Opening (Dawn Camp, idea rows open.cannon/horse/chariot/guard), 12 Middle game (Border River, mid.loose/value/checkTake/discover, 22–26 pieces), 13 A whole game (Lantern Citadel: endgames L133–L135 at Strength 1–3, full games L136–L142 at rungs 2, 2, 2, 2, 2, 3, 4 with odds on L136–L139); the stuck rule on saga play-outs (bot one step lower per 2 fails, then a free Hint through the kit's own-booster form); repeat rules from L134; odds named on the goal card; endless from L143; profile save v5 (feat/teach-chapters) | §4.7, §4.2 | Checks 2026-12-07: `pnpm check` 5/5, scripts vitest 167, rules-audit clean on 142 levels, L1–L112 byte-identical, `match-ladder odds` 350/350 Hint wins. Played in the browser 2026-12-04..07 at 405x720 and 450x800, en and vi: L113–L142 each won (bosses L122, L132, L142), Intro cards and their replays, cutscenes after L112, L122, L132, the stuck rule on L134, no revive and the Home prompt on L136 and L142, a v4 save, the vi cards and Rulebook Ideas. Not played: L7/L8 again and the ch01/ch05 regions in the game; a device whose Progress passed L112 on the old main shows L113+ as cleared (clear the old save on 127.0.0.1:5173) |
| Endless levels are full games from the standard start: L143 at rung 4, one rung up every 3 levels, rung 12 from L167; the stuck rule and repeat rules apply; one kept full game resumes from the Save (save v6), "Continue" on the map; the kit's Restart starts a new game; "Play the bot", its picker, mode `bot` and the endless puzzle and endgame banks are removed; rung 12 (the Hint) gets a quiescence search and a General-room term that grows as the armies come off (feat/endless-games) | §4.7, §8 | Checks 2026-12-08: `pnpm check` 5/5, scripts vitest 165, L1–L142 hash equal to main. Ladder: 12v11 93/100, odds 350/350, endless Hint wins 50, 50, 49, 49, 49, 48, 46, 41, 15 on rungs 4–12; the Hint opens with no General move on seeds 1–20. Played in the browser at 405x720, en and vi: L142 resumed and won, L143 opens as a full game, two losses lower the rung, resume after reload, a kept black-to-move reply waits for the card, Settings Restart gives a new game, map labels clear. Bot time on a phone not measured |
| A perpetual chase is banned in full games (R12b): a side whose every move in a loop made a new attack on the same unguarded or higher-value piece may not close the third occurrence; check ranks above chase, equal classes draw, the General and Soldiers may chase; the bot and the Hint obey it; tips warn and explain; a side with every move banned loses, as for a perpetual check (feat/chase-rule) | §8 | Checks 2026-12-08: `pnpm check` 5/5, scripts vitest 165, L1–L142 unchanged, L133–L135 still won at minMoves. Ladder: 2v1 and odds identical to before, 12v11 94/100. Final review: 18 hand cases and 1 989 random chase-biased games, no false chase found apart from two attackers that take turns on one hanging piece (counted as a chase). Played in the browser on L143, en and vi: Intro card, the warning at the second chase, the third chase refused with its tip |
| Browser build published to GitHub Pages on every push to `main` (`.github/workflows/pages.yml`) | §1 | Live at https://nguyenpqp.github.io/game-xiangqi-quest/ (`?lang=vi` forces Vietnamese) |
| docs: SPEC.md, STATUS.md | | |

## In progress

| Branch | Worktree | Part | SPEC |
|---|---|---|---|
| (none) | | | |

## Next, in order

1. Self-review done 2026-12-03 (only fail, tap size, fixed). `packageId` set to `zps.nguyenpqp.xiangqi-quest` (the user's choice, 2026-12-03). Left for the user: the rank of mode `welcome` on Portal dev after deploy, a phone check of CJK glyphs and sound. No submit without the user's go-ahead.

## Open items

- CJK glyphs in text (仕俥傌兵勝卒士將帥棋炮相砲象車馬): the kit fonts lack them, and Nibi falls back per character to a phone
  system font (nibi docs `authoring.md` "Fonts fall back per character"), so they draw, in a face that differs by phone.
  Not seen on a real phone. Sound goes quiet in the background by the runtime (`web-compatibility.md` audio).
- The kit HUD shows "SCORE 0" on level 0.
- `git stash` holds "general.safe intro at L62" from before v3. v3 teaches the pin at L73 (D7): drop it or keep
  it, the user's choice.
- Not run: the headless sim (`nibble nibi-login` needed), speed and memory on a real phone. The 13 map region
  images take about 21 MB of GPU memory at boot (inferred from the 10-image figure).
- The bot seed formula `level.id + history.length` is copied in four places (board-scene, early.ts, booster.ts, hidden-rules.ts).
- In the boss cutscene the opened chapter's own boss gate sits under the top progress scroll (seen after L12, L24, L36).
- The repeat tip misses one case: black checks through the first loop and the second loop is quiet, so the game draws with no tip (`repeatWarning` judges only the first loop).
- A warning on a pinned piece before the tap: offered, not chosen. Revisit after the user plays the tip.
- Mode `welcome`: the kit sends it as its exact string and the Server stores under it (kit
  `define-game.md` "Mode"); no Console doc has a step to register a mode. Check its rank on Portal dev after the first deploy.
- Bot speed on Hermes, measured 2026-12-03 in the headless sim (desktop Hermes): level 5 thinks about 0.9–1.1 s a move
  (350–400 ms of search in 6 ms slices, about 9x Node); the hardest endgame 0.5–0.8 s early, 0.1 s near the end. No frame
  gap over 41 ms while the bot thinks. A phone will wait longer by its Hermes speed; frames stay smooth.
