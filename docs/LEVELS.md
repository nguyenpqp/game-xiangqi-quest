# Level pipeline

How the saga and endless levels are made, checked and regenerated. The design decisions behind the
curriculum live in [SPEC.md](SPEC.md) §3 and §4. All commands run from the repo root.

## The three tiers

1. **The curriculum table**, edited by hand: `src/game/config/curriculum.ts`. One row per saga level, with its
   chapter, role (`learn`, `familiar`, `combine`, `review`, `boss`), rules, move range, and a `theme` on
   combine and review rows. `rowOf(id)` finds a level's row. `chapters.ts` derives the chapter bounds.
2. **Recipes, motifs and proofs** in `scripts/levels/`.
   - `plan.ts` maps each row to a recipe key: `learn:<rule>`, `familiar:<rule>`, the theme, or the boss.
   - `course/<topic>.ts` holds the recipes. A recipe is a drill or a mate shape built from a motif.
     `course/opening.ts` is the exception: each Opening row stands on a fixed board, the standard start and the moves
     written in the recipe, or its mirror image. `course/middle.ts` draws a middle-game
     board: both Generals behind their guard, a few Soldiers, the row's motif, then as many Chariots, Horses and
     Cannons for each side.
   - `motifs*.ts` place the pieces: the target, the red pieces, the walls.
   - `proofs*.ts` hold one proof per theme: true when a stored level shows the theme.
     `proofOf(row)` finds it.
   - `roles.ts` holds the spare moves by role and `MANY_KEYS`, the themes that keep several key moves.
3. **Generated data**: `src/game/config/levels/saga.ts` and `endless.ts` (`pnpm levels`), and `playouts.ts`, the saga's endgame rows, and `endgames.ts` (`pnpm endgames`). The full games of A whole game are built from their rows. Never edit them.

## The checks on each level

`build.ts` (`attempt`) makes one candidate from a recipe and a seed. A candidate is kept only when it passes
the checks below. `verify.ts` (`problemsOf`) runs the same checks on the whole bank before a write.

- The solver proves the fewest moves against black's replies at the level (`repliesAt` in `logic/bot`), the
  replies the game's bot can play. The move limit is the fewest moves plus the spare moves of the role.
- No red play within the move limit plus a revive's moves but the last (`HELD_PAST_LIMIT`) reaches a position
  where each red move leaves black held: to move, with legal moves of still kinds only (`reachesHeld` in
  `held.ts`). The round refuses such a move while red has another.
- The round refuses at most 1 red first move (`refusedFirstMoves` in `held.ts`, `MAX_REFUSED_FIRST`).
- Combine and review rows have one key move, except the `MANY_KEYS` themes. Before the Check chapter, a first
  move that gives check is a key only when it wins in the fewest moves (`keyMoves` in `early.ts`).
- `row-checks.ts` (`rowProblems`), cheapest first:
  - The start board holds only the kinds the level allows (`boardProblems` in `board-checks.ts`): red's
    `redKindsAt`, black's `blackKindsAt`, the meet row's kind, the twin row's 1 black twin on a start point
    (`twinAt`, placed by `withTwin` in `plan.ts`), and the row's bot.
  - Red moves only piece kinds already taught, and meets a check or mate goal only after its rule.
  - The bot gives red no check before `check.escape` (L87).
  - A kind captures only from its capture row on. Its move row has a quiet move by it and no capture; its
    capture row (`shows: 'capture'`) has a capture by it (`captureRowProblems` in `line-checks.ts`).
  - Black shows no rule early (`blackLineProblems`, `blackWalkProblems`): only the General and the kinds of
    `blackMovesAt` move, and below the Check chapter black captures nothing on the line. SPEC §4.3 has the
    exact rules.
  - The theme's proof holds.
  - In the Opening and Middle game chapters, black cannot take back the piece that made the stored line's last
    capture (`retaken`), except on the rows of `mid.value`, where the trade is the lesson. In the Middle game no
    stored black reply takes a red piece, and the rows before `mid.checkTake` give no check.
  - Below the boss, no red piece of the stored line goes back to a square it left (`returnOf`).
  - Each rule of the row is shown: `rules-shown.ts` has one predicate per rule (`SHOWN`).
  - Taught before met: on red's fastest play and every bot reply, no move is refused by a rule that is not
    taught yet (`earlyRules`, `REFUSAL_RULE` in `hidden-rules.ts`).
- Over the whole bank, `rules-audit.ts` runs `ledgerProblems` (at most one new thing per level) and
  `chapterMoveProblems` (each boss in its move range, no row below it longer).
- Seeds are `saga-<id>-<i>`, tried in order. The same table and recipes give the same bank on every run.

## Commands

| Task | Command | Time on this PC |
|---|---|---|
| Typecheck and test the scripts | `pnpm exec tsc -p scripts/levels`, then `pnpm exec vitest run --config scripts/levels/vitest.config.ts` | |
| Regenerate all saga and endless levels | `pnpm levels` | 745 s on 1 thread (`main.ts 1`) for the 122-row bank; 417 s on 3 threads for the 132-row bank |
| Regenerate the saga's endgame rows and the endgame bank only | `pnpm endgames` | 18.5 s on 2 threads |
| Try rows before a full run | `node --import ./scripts/levels/hooks.ts scripts/levels/probe.ts [seconds] [id ...]` | up to `seconds` a row (default 60) |
| Redo some saga levels | `node --import ./scripts/levels/hooks.ts scripts/levels/redo.ts 7 8 21`, then `pnpm exec biome format --write src/game/config/levels` | |
| List rules met before their learn level, and levels with two new things | `node --import ./scripts/levels/hooks.ts scripts/levels/rules-audit.ts` | |
| Tune the full-game bot's rungs | `node --import ./scripts/levels/hooks.ts scripts/levels/match-ladder.ts [games] [seed offset] [pairs \| odds]`; pairs are `n` (n against n - 1) or `a-b` | 454 s for the 11 neighbour pairs at 100 games, plus the top rung against rung 1, which exits 1 unless it wins every game; `odds` 88 s at 20 |

- `pnpm levels` runs the scripts' typecheck and tests first, then `main.ts`, then `biome format`. It uses half the
  cores. On this weak PC, run its steps by hand and pass `1` to `main.ts` to use one worker thread:
  `node --import ./scripts/levels/hooks.ts scripts/levels/main.ts 1`.
- A full run tries each row for at most `MAX_ATTEMPTS` (200,000) attempts in `pool.ts`. A row that reaches it
  fails the run. The slowest rows of the last run: L47 (38,239 attempts), L44 (24,566) and L60 (22,078).
- `probe.ts` uses the same seeds as the full run, so its hit is the level the full run finds. A row that stops
  on time with fewer than 200,000 attempts is slow, not missed: probe it again with more seconds.
- `redo.ts` replaces only the levels named. It runs on one worker and skips a position already in the bank.
- No script in the repo counts where the attempts of a row fail. To find out why a row misses, add a counter
  to a local copy of `attempt` in `build.ts`.

## Change a level

1. Change the row in `curriculum.ts`, or its recipe in `scripts/levels/course/`.
2. Run `probe.ts` on the row. It must print a hit.
3. Run `redo.ts` on the row, or `pnpm levels` when other rows share the recipe.
4. Run `pnpm check`, then the scripts' typecheck and tests.
5. Play the level in `pnpm dev` with `?level=<id>`.
