# Xiangqi Quest: design and decisions

This file holds every design decision the user has settled, and why. Read it before you change the game.
Quoted Vietnamese is the user's own words. When the user changes a decision, update this file in the same
commit. What is built, in progress or open lives in [STATUS.md](STATUS.md).

## 1. Product

- Nibble Idea `co-tuong-co-up`, Project #342, Game `zps.nguyenpqp.xiangqi-quest`, name Xiangqi Quest.
- `packageId` in `nibi.yml` is `zps.nguyenpqp.xiangqi-quest`, the same as the Game id (the user's choice, 2026-12-03). Never rename it after the first deploy.
- Purpose: a saga of Xiangqi (cờ tướng) puzzles that teaches the game to a person who knows nothing of it.
  The user: "tôi muốn làm game này như một app học chơi cờ luôn".
- Priority: the friendliest possible game for beginners. Players who know Xiangqi may find early levels dull.
- Languages: English and Vietnamese only. Every player-visible text goes through `t()` in both.
- Public play outside the company: the browser build on GitHub Pages (the user's choice, 2026-12-26),
  published by `.github/workflows/pages.yml` on every push to `main`. This is separate from a Nibble submit.
  That build alone opens `?level=<n>`, so a link can go straight to a game against the bot (L143).
- Submit: only on the user's explicit go-ahead. The user said "đừng submit" for the current self-review.

## 2. Constraints

- Nibble rules: no ads of the game's own, no real-money sales, no energy timers, no network, no backend.
  The kit's HUD, Settings, result screen and Save stay in place.
- Phones run Nibi on Hermes: no JIT, no Worker, no DOM. All UI draws in the canvas. Any search during
  play stays under a per-frame budget.
- Levels are our own, generated and proved by our solver.
- Art and sound come from ZPS AI or are drawn in code. Fonts must be free (Noto Serif TC, OFL, for the seal).
- Modular code with one-way layers, low to high: `logic/xiangqi`; `config`, `i18n`; `logic/goal`,
  `logic/bot`; `logic/round-state`, `logic/assist`; `persistence`; `view`; `scenes`; `game.ts`.
  `src/architecture.test.ts` enforces it.
- Effects stay simple. The user: "không cần quan tâm chế độ giảm chuyển động". No reduced-motion paths.

## 3. Level pipeline

- Levels are not written by hand and are not loaded at run time. Three tiers:
  1. The curriculum table, edited by hand: `src/game/config/curriculum.ts`. It has one row per saga level:
     chapter, role (`learn`, `familiar`, `combine`, `review`, `boss`), rules, moves, and a theme on combine and
     review rows. `chapters.ts` derives the chapter bounds from it. The generator, the goal card and the
     Rulebook all read it. The user approved this ("ok").
  2. Recipes and proofs in `scripts/levels/` (`course/<topic>.ts`, `motifs*.ts`, `proofs*.ts`). Each row has
     a recipe. `verify.ts` proves that the level shows the row's rules in the row's move range.
  3. Generated data: `pnpm levels` writes `src/game/config/levels/saga.ts`, `pnpm endgames` the saga's endgame rows
     (`playouts.ts`). Never edit these. Endless levels are full games built from their id (§8): no bank.
- `verify.ts` (`problemsOf`) rejects any level that breaks a rule below. A full run of the 100-row bank took about 16 min on
  one worker. `pnpm check` lints `scripts/` but does not typecheck or test it: run `tsc -p scripts/levels` and the
  scripts vitest config. [LEVELS.md](LEVELS.md) describes the pipeline and its commands.

## 4. Curriculum

### 4.1 Earlier curricula (replaced)

- v2 had 100 saga levels in 10 chapters: Chariot 1–10, Cannon 11–22, Horse 23–34, Soldier 35–42, Elephant
  43–50, Advisor 51–58, General 59–66, Check 67–76, Mate in 1 77–88, Mate in 2–3 89–100.
- v3 kept 100 levels and the v2 anchors. The user: "người học được 1 luật mới sẽ chơi được 1 đến 2 màn làm quen,
  rồi kết hợp các luật cũ, số lượng kết hợp tăng dần". Its bounds: Chariot 1–10, Cannon 11–22, Horse 23–34,
  Soldier 35–44, Elephant 45–54, Advisor 55–62, General 63–70, Check 71–80, Mate in 1 81–88, Mate in 2–3 89–100.
- Fable's review of v3 (`.nstack/notes/level-review.md`) found levels that taught two or three things at once.
  The level pattern (§4.2) replaced v3. The plan is `.nstack/plans/level-pattern.md`.

### 4.2 The level pattern (current levels)

The user: "mỗi màn chỉ tập trung 1 thứ duy nhất: 1 quân mới, 1 luật mới", and "màn 1 giới thiệu cách di chuyển
quân mới học, màn 2 mục tiêu di chuyển mất 2 bước, màn 3 chỉ cách ăn quân, màn 4 kết hợp, màn tiếp kết hợp nhiều
thứ hơn. nếu quân mới có nhiều rule thì trải đều ra thêm màn chơi, mỗi rule mới có 1 màn riêng, màn kế thì kết
hợp 2 thứ hoặc phải đi 2 nước". The user chose the full size: 112 levels, not 100.

- `src/game/config/curriculum.ts` holds one row per level. `chapters.ts` derives the chapter bounds from it:
  Chariot 1–12, Soldier 13–24, Cannon 25–36, Horse 37–50, Elephant 51–62, Advisor 63–72, General 73–82,
  Check 83–92, Mate in 1 93–100, Mate in 2–3 101–112, Opening 113–122 (§4.5), Middle game 123–132 (§4.6), A whole game 133–142 (§4.7). Endless starts at 143.
- Bosses: 12, 24, 36, 50, 62, 72, 82, 92, 100, 112, 122, 132, 142. The Soldier chapter is second ("Soldier chapter second").
- Each level brings at most one new thing: a piece with its move, a rule, a goal type, a bot style, a booster,
  the Pictures card, the step to character only, or a meet card. An Intro card tells only the thing its level
  teaches.
- Chapter pattern for a piece:
  1. **learn** the move: 1 move to a marked point (`reach`).
  2. **familiar**: reach in 2 moves.
  3. The capture: a 1-move capture row (`shows: 'capture'`). The Chariot and the Cannon have a capture rule of
     their own, so their capture row is the rule's learn row.
  4. **familiar**: move, then capture, in 2 moves.
  5. One **learn** level per further rule, each followed by a **familiar** level that combines 2 things or needs
     2 moves.
  6. **Combine** levels, then a **review** level, then the **boss**.
- A learn level of a "cannot" rule is 1 move. The refused move aims at the goal: two pieces seem to reach the
  target, and the rule refuses one.
- The goal types `reach`, `capture`, `check` and `mate` come with the rule that needs them (L1, L3, L83, L93).
  `captureAll` has its own row (L9). The bot style `flee` first plays on L22, where a black Soldier across the
  river runs along its rank. `fight` first plays on L95. Chapter 1 has no fleeing piece: its boss L12 hunts
  Soldiers that stand still. The L24 boss is the first boss whose prey runs.
- Meet cards: one, the Soldier on L2. Every other kind is first seen on the first level of its own chapter,
  with its full Intro card. Level 0 meets only the Generals and the Chariot.
- Twin rows (R17, "để người chơi làm quen chữ cả 2 bên"): the first 4 rows of the Cannon, Horse, Elephant and
  Advisor chapters (L25–28, L37–40, L51–54, L63–66). On them, the black twin of the new kind stands still. It
  stands on a point where a real game starts it. The black character is no new thing of its own: one kind, two
  characters, one card. The Chariot, Soldier and General chapters get no twin rows. Their black piece shows on
  L0 or L2.
- The Pictures card falls on L4. The step to character only lands on the next row of its chapter that brings
  nothing else new (L10, L23, L34, L46, L60, L69, L79, L89, L99, L110).
- Anchors: Hint L7, Undo L8, Scan L45 (`horse.hidden`). Free danger marks end at L44 (`DANGER_UNTIL`, derived
  from Scan). The idle hint ends at L50, the Horse boss (`IDLE_HINT_UNTIL`, derived from the Horse chapter).
- The user chose to reset saved progress for the 112 levels, not to keep the level count. The code resets only
  the fail streaks: the profile save was version 5 when A whole game moved the endless ids to 143 (version 4 at
  133 for the Middle game, version 3 at 123 for the Opening), and its
  migration drops `failStreaks`, whose keys name the old levels, and keeps `gamesPlayed`. Version 6 (endless full
  games, §8) drops only the streaks above L142, which counted fails on the old endless puzzles and endgames, and adds
  the kept game. Progress, stars, boosters and Seen are the kit's records, and the kit has no
  call that lowers them. No build was deployed, so only development devices hold a save: clear those by hand.
- Boss moves: 4 to 5 in chapters 1 to 8, mate in 2 on L100, mate in 3 on L112. No row below a boss needs more
  moves than the boss's fewest.
- The goal card's lesson line follows the role: learn "New rule", familiar "Practice", combine the theme's
  lesson text, review "Review: " and the Rulebook names of the row's first two rules, boss "Boss: use all you
  learned". A chapter's place name does not tell a beginner what to use.
- Rule table. The 24 rules are the Rulebook's (`src/game/config/rules.ts`). The Rulebook lists them by chapter,
  in map order:

| Chapter | Rules |
|---|---|
| 1 Chariot | moves straight · captures · blocked by pieces |
| 2 Soldier | forward · sideways after the river · never back |
| 3 Cannon | moves like a Chariot (never jumps to an empty square) · captures by jumping exactly one screen |
| 4 Horse | moves in an L · leg blocked |
| 5 Elephant | two diagonal steps · eye blocked · cannot cross the river |
| 6 Advisor | one diagonal step in the palace |
| 7 General | one step in the palace · facing Generals |
| 8 Check | giving check · do not leave your General in check (pins) · escape check: move, block, capture |
| 9 Mate | mate in 1 · a side with no legal move loses |
| 10 Classic mates | Double Chariot · Horse and Cannon · Double Cannon, each one rule; other mate shapes are themes |
| 11 Opening (ideas) | Central Cannon · Horse up · Chariot out early · Guard the middle |
| 12 Middle game (ideas) | A loose piece · Piece values · Check, then take · Open a line |
| 13 A whole game | no rule: the rounds played out against the bot, and the repeat rules (§8) |

### 4.3 Taught before met (rule for every level)

- No level may need a rule before the level that teaches it. "Need" means: along the stored line or any
  defence the bot can play, a red move that would be legal without the rule is refused by it.
- This generalises the earlier rules: no red check before the Check chapter (`TAUGHT_AT`), and no
  facing-Generals pin before the General chapter. Cause found on v2's L17: the red Cannon was pinned by the
  facing Generals, 40 levels before that rule is taught.
- A refused step of the red General itself gets the in-game tip only. The generator does not block it.
  Exception: before `general.face`'s learn row, the generator refuses a red General capture that the facing
  rule refuses, and a black piece pinned by facing while it attacks a red piece, on the line or on red's
  fastest play.
- Black shows no rule early either (`scripts/levels/line-checks.ts`). A black piece moves only if it is the
  General or its kind is in `blackMovesAt`. Below the Check chapter, no stored black reply captures. No
  still kind can capture on the line, except on its last position, or after a red first capture that does
  not end the round. Below the Check chapter, black cannot take the piece red just moved, except after
  red's last move. Past the last level with danger marks, black may take it when red can take back.
  Off the line, the game's bot also moves only those kinds (`logic/bot`), and its General captures nothing
  before the level that teaches the General's capture, unless black has no other move it may play. Endgames and
  full games move every kind. The level solver, the Hint and the off-track check prove a saga win against these
  bot replies only (`repliesAt`), not every legal move.
- A held kind never moves, off the line too (R17). When only a held kind has a legal move, black has no reply
  (`repliesAt`). The round refuses a red move that leaves black so, while red has another move (`openMoves` in
  `logic/round-state`): the square shows no target mark, and a tap on it says why (`assist.why.held`). The Hint
  plays such a move only when red has no other. Reasons:
  - It is the one exception to the first bullet: the round refuses a move that Xiangqi allows, by no rule the
    player learns. The other choices each lose more. Black moving a held kind breaks the user's rule. A fail of
    the round is an unfair loss: a beginner's first move ended L9 and L37. A win teaches a wrong goal: the old
    L9 fell in 1 move and L10 to L12 in 2.
  - A generator check alone cannot do it. A red Chariot boxes a lone black General in 2 moves: a check drives
    it to the palace edge, then the Chariot takes the point diagonal to it. Measured on L2 to L12 under a check
    that refuses every board with a held position within the move limit: 0 boards in 200 000 samples on L2 to
    L6, L9 and L10, and none in 120 s on L7, L8, L11 and L12. Against the best possible bot (held only when
    every reply leads there), L7 and L8 alone found a board. So a wiser bot General does not
    help either: after the check its step is forced, or each of its steps can be boxed.
  - The refusal holds for every position, with no bound on moves: a revive adds moves past the limit.
  - The solver gives red no win when black has no reply, so `minMoves`, the stars and the key moves stay as
    proven, and no stored proof used such a move.
  - A level refuses at most 1 red first move (`refusedFirstMoves` in `scripts/levels/held.ts`). A round that
    refuses most first moves reads as a maze: the old L9 refused 8 of 13. L9 was made again under this bound.
    The welcome and L37 refuse 1 each, and every other row 0.
  - When every red move leaves black held, red plays one and the round ends as `held` (`verdict`): a fail with
    the note `round.held`, no revive, and the red pieces stay standing. On the welcome the board starts again.
    The generator and the verify refuse a level that can reach such a position within its move limit plus a
    revive's moves but the last (`reachesHeld` and `HELD_PAST_LIMIT` in `scripts/levels/held.ts`). A held end on
    the last revive move costs nothing: the round fails there anyway. L7 and L8 reach one there, and no stored
    level, nor the welcome, reaches one sooner. A test checks the rows that search fast, or the whole stored
    bank with `HELD_SWEEP=1` (`scripts/levels/held.test.ts`).
- The black kinds that move, by level (`blackMovesAt`): each kind from the first combine row of its chapter,
  after every rule of that kind is taught. Chariot L7, Soldier L21, Cannon L29, Horse L43, Elephant L59,
  Advisor L67. The black General's quiet step is the neutral reply; it captures nothing before L75, the
  General's capture row. A kind held early stands on black's half and does not move. The Soldier is held
  through its meet card, L2 to L20. A twin kind is held from its chapter's first row (`blackKindsAt`): Cannon
  L25–28, Horse L37–42, Elephant L51–58, Advisor L63–66.
- On a learn or familiar row of a refusal rule, the refused move aims at the goal square or the marked
  piece. That piece rule counts even when the line never moves the refused piece. A review's line shows at
  least 2 of its row's rules, each refusal rule in that goal form.
- A Soldier step aimed at the goal and refused (sideways before the river, or back) is early before the
  learn row of `soldier.sideways` or `soldier.noBack`. Off the goal, both count from the Soldier's first row.
- The start board holds only allowed kinds (`scripts/levels/board-checks.ts`). A red piece is the General or
  of a kind in `redKindsAt`. A black piece is of a kind in `blackKindsAt`. A meet row holds its kind, a twin row
  (`twinAt`) holds exactly 1 black piece of its kind, on a start point, and a level's bot is its row's.
- Over a bank, a level brings at most one new thing (`ledger`): a learn rule, a kind first seen, a booster
  lesson, the Pictures card, the step to character only, a goal type or a bot style used first. A goal type that comes with its rule is
  one thing with it. No review or boss row uses a goal type or bot style first. A chapter's boss stays in
  its move range, and no row below it needs more than the chapter's cap (`chapterMoveProblems`).
- The rule is wired: `scripts/levels/row-checks.ts` runs it (`REFUSAL_RULE`, `earlyRules`) in the generator
  and in `verify.ts`. `scripts/levels/rules-audit.ts` runs the bank checks (`ledgerProblems`,
  `chapterMoveProblems`).

### 4.4 Curriculum decisions (decided with Fable)

The plan's design owner, Fable, decided these for v3. The user approved the table ("ok", §3). The level
pattern (§4.2) changed D1, D3, D5, D6, D8, D12, D26 and D27, and moved the level numbers below to the 112-level table.

- D1 Chapter lengths 12, 12, 12, 14, 12, 10, 10, 10, 8, 12.
- D2 No chapter has fewer than 8 levels, so map bands do not overlap more than in v2.
- D3 Hint L7 and Undo L8 stay. The bosses move to 12, 24, 36, 50, 62, 72, 82, 92, 100, 112. Scan moves to L45 and
  `DANGER_UNTIL` to 44, both derived from the `horse.hidden` row.
- D4 The rule ids are the Rulebook's 24. No rule is added. The Opening and the Middle game add 4 ideas each, which are not rules (§4.5, §4.6).
- D5 Hint unlocks at L7, the first combine row, and L7 brings the Hint only: a black Chariot guards one of two
  Soldiers. L5 is the learn row of `chariot.block`.
- D6 A booster lesson sits on a combine row with few rules (L7, L8, L45): a new booster and a hard level never
  come together.
- D7 `check.pin` is taught in the Check chapter (L85).
- D8 The General's own refused step onto an attacked point is not gated. `general.face` is one rule, taught at L77.
  Before L77, a red General capture that the facing rule refuses is gated (§4.3).
- D9 Spare moves by role: learn 2, familiar 2, combine 1, review 1, boss 2 (§5).
- D10 Combine and review rows have one key move. Fork themes, team themes, and themes where the target cannot
  run on 3 moves or more (`cannon.twoScreens`) keep several (`MANY_KEYS` in `scripts/levels/roles.ts`). Before the
  Check chapter, a first move that gives check counts as a key only when it wins in the fewest moves (`keyMoves`).
- D11 A learn row for a "cannot" rule is 1 move: two pieces seem to reach the target, and the rule refuses one.
- D12 A familiar row is one level of 2 moves: it combines 2 things or needs 2 moves.
- D13 `soldier.sideways` and `soldier.noBack` gate on `soldier.forward`.
- D14 `chariot.block` is gated only when the blocked square holds a capture or the goal.
- D15 Red moves only piece kinds already taught.
- D16 The Check boss (L92) is `captureAll`: a mate goal before `mate.one` (L93) breaks taught before met.
- D17 The bot gives red no check before `check.escape` (L87).
- D18 `check.escape` is one rule: learn by a capture of the checker (L87), familiar by a block or a step (L88),
  then L89 and the review L91.
- D19 `mate.noMoves` (L96) uses the `mate` goal with a stalemate end and its own goal text.
- D20 `Level.lesson` is gone. The level id finds the row, so the table is the one source.
- D21 `theme` stays on combine and review rows. It names the recipe and reuses 31 translated v2 lesson lines.
- D22 The Horse and Cannon mate comes after the Double Chariot mate.
- D23 The mate reviews do not hold every chapter rule. L99 is a mate in 2, L111 the Horse and Cannon mate in 3.
- D24 The v2 mate shapes with no rule (iron bolt, trough, soldier, bottom Chariot, face General) stay as combine
  themes. Smothered, fishing and corner Horse mates leave the saga.
- D25 Advisor combine rows are teams with older pieces. The Advisor alone holds at 2 moves.
- D26 `IDLE_HINT_UNTIL` is the Horse chapter's last level (L50).
- D27 `chariot.move` is shown by any Chariot move, a capture too. `cannon.move` needs a move that does not capture.
  For a kind with no capture rule of its own, the move row has a quiet move by the kind and no capture by it,
  and its capture row (`shows: 'capture'`) has a capture by it (`captureRowProblems`).
- D28 A level's stored line shows no rule before its learn row. `rowProblems` refuses it (`it shows <rule> before it is taught`). L25 and L26 so win by quiet Cannon moves; the first Cannon capture is L27. `general.face` is the exception (D8).
- Row 30 `cannon.makeScreen`: the screen is a second red Cannon, 2 moves, one key move.
- Row 33 `cannon.moveScreen`: two black Soldiers on red's back rank (`backRankPair`).
- Row 34 `cannon.fork`: every red first move that wins in the fewest moves is the Cannon's fork.
- Row 35 `cannon.twoScreens`: several key moves.
- Row 44 `horse.avoidHobble`: 2 moves, the v2 drill.
- Row 46 `horse.unblock`: black Soldiers on a0 and c0, a red Chariot on b1, a red Horse on b3, mirrored. The
  Horse's capture crosses the point the Chariot left. Several key moves, as a team theme.
- Row 50, the Horse boss: the prey are two black Soldiers.
- Row 58 `elephant.river` familiar: black can take nothing at the start or after red's first move.
- Row 80 `general.combine`: several key moves, as a team theme.
- Row 90 `check.safe`: no `check.pin`. L85, L86 and the review L91 teach and review it.
- Row 110 `mate.trough` at 3 moves stays, a slow row: about 70 s of a full run.

### 4.5 The teaching chapters: Opening (L113–L122)

The user approved `.nstack/notes/r12-r13-draft.md` ("ok theo đề xuất", Q1–Q13): three chapters of 10 levels lead
from the puzzles to a whole game: chapter 11, Opening, chapter 12, Middle game (§4.6), and chapter 13, A whole game
(§4.7). Endless starts at 143.

- An **idea** is a good way to play, not a rule of the game: `RULES` entries with `idea: true` (`isIdea`). Nothing
  refuses a move by an idea, so "taught before met" skips ideas: a level may show one before its learn row. The
  ideas' learn rows work as a rule's do: the goal card says "New idea", and the Rulebook lists the ideas in a second
  section, "Ideas", under their chapter. The rule count stays 24. Each idea's learn row shows an Intro card with its
  name, its line and its Rulebook diagram.
- Boards are a real game a few moves in: the standard start, then at most 4 plies, written as moves in
  `scripts/levels/course/opening.ts`, each also mirrored left for right. The solver proves each row as for any puzzle.
- **Show rows** (`show: true`, L113, L115, L117): the game guides each move of the stored line from the first try,
  as it does after 3 fails. A quiet opening move to a point can be made by another piece (the Elephant also reaches
  e2), so the goal alone cannot teach which piece the idea moves.
- A capture on a full board teaches a free piece only if black cannot take back: on the stored line, no black piece
  may take the capturing piece (`row-checks.ts`, the chapters of ideas only).
- The learn and practice rows of `open.guard` start with red in check from a black Cannon on the middle file.
- A stored black reply is a move of a real game: of the replies that resist as long, a development move first
  (Horse out h9g7 or b9c7, a Cannon to the middle, the 3rd or 7th Soldier up), and a General step last
  (`openingReply` in `course/opening.ts`). Every Opening line replies h9g7; the boss then b9c7.
- Pieces show the character alone on every Opening level, as at the end of L112 and in endless. Its pieces are not
  new, and a chapter that opened on 70/30 again would undo the step to the character alone (R17 draft §7).

| L | Row | Board after these moves from the start | Goal |
|---|---|---|---|
| 113 | learn `open.cannon`, Show | the start | reach e2 (Cannon h2e2) |
| 114 | familiar `open.cannon` | g3g4 e6e5 | capture e5 in 2: Cannon to the middle, then take |
| 115 | learn `open.horse`, Show | h2e2 h7e7 | reach g2 (Horse h0g2) |
| 116 | familiar `open.horse`, 1 to 2 moves | h0g2 h7e7 c3c4 e7e3 | capture e3: the Horse takes back |
| 117 | learn `open.chariot`, Show | h2e2 h9g7 h0g2 i9h9 | reach h0 (Chariot i0h0) |
| 118 | familiar `open.chariot` | h2e2 h9g7 h0g2 h7h6 | capture h6 in 2: the Cannon between its Soldiers is trapped on the file |
| 119 | learn `open.guard` | e3e4 h7e7 e4e5 e6e5 (red in check) | reach e1 (Advisor block) |
| 120 | familiar `open.guard` | e3e4 b7e7 e4e5 e6e5 (red in check) | reach d1 in 2: Elephant blocks, the Horse comes through |
| 121 | review `open.chariot`, `open.guard`, 3 moves | h2e2 b7e7 h0g2 h7h3 | capture h3: Chariot out, guard the check, take |
| 122 | boss, 3 moves, bot `fight` | h2e2 b7b3 b0c2 c9e7 | capture b3: the raiding Cannon |

The draft sketched L116 at 1 to 2 moves, the review at 2 and the boss at 2 to 3. Measured: no 2-move capture on
these boards shows two ideas, so the review takes 3 moves, and the boss with it.

### 4.6 Middle game (L123–L132)

Four ideas of a crowded board, each a `RULES` entry with `idea: true` as in §4.5. A level shows each by its stored
line (`scripts/levels/middle-shown.ts`):

- **A loose piece** (`mid.loose`): a capture that black cannot take back.
- **Piece values** (`mid.value`): a cheaper piece takes a dearer one that black can take back. The values are the
  bot's: Chariot 9, Cannon 4.5, Horse 4, Advisor 2, Elephant 2, Soldier 1, 2 across the river. The Intro card lists
  them.
- **Check, then take** (`mid.checkTake`): a quiet move whose piece gives check, then that piece takes a piece it
  attacked. A check that also takes is a second gain, so it does not count.
- **Open a line** (`mid.discover`): a quiet move after which the check stays with the moved piece taken off the
  board. A piece that steps in as a Cannon's screen makes the check, so it opens nothing. On a capture row the piece
  that opened the line takes next.

How the chapter is built:

- Boards are drawn, not written (`scripts/levels/course/middle.ts`). Both Generals stand at home behind their
  Advisors and Elephants, on points a real game keeps them. Each side has 3 or 4 Soldiers at home or one step up.
  Then the row's motif, then as many Chariots, Horses and Cannons for each side, 3 or 4. A board holds 22 to 26
  pieces, inside the draft's 16 to 28.
- Black cannot take back the last capture, as in the Opening, except on the rows of `mid.value`: there the trade is
  the lesson.
- No stored black reply takes a red piece: the lesson is the piece red wins, and a black capture hides it.
- L123 to L126 win with no check (`quietMiddle` in `row-checks.ts`), so no line shows check-then-take before L127.
- A stored black reply that resists as long as another moves a Chariot, Horse or Cannon first, a Soldier next, an
  Advisor or Elephant next, and the General last (`middleReply`).
- L124 holds a bait: a black piece red can take now and black takes back. L125's fastest wins are all the Horse's.
  L127 checks with the Chariot, L128 with the Horse. On L129 every check red has opens a line.
- L127 is a learn row of 2 moves: the idea needs the check and the capture after it.
- The draft gave the review 2 to 3 moves and the boss 2 to 3. Measured: the review is 2, the boss a mate in 3.

| L | Row | Pieces | Stored line | Goal |
|---|---|---|---|---|
| 123 | learn `mid.loose` | 26 | Soldier takes the Cannon | capture, 1 |
| 124 | familiar `mid.loose` | 23 | Chariot attacks the Cannon, which runs; the Soldier takes it | capture, 2 |
| 125 | learn `mid.value` | 22 | Horse takes the guarded Chariot | capture, 1 |
| 126 | familiar `mid.value` | 24 | Chariot attacks the Chariot, which runs; a Soldier takes it | capture, 2 |
| 127 | learn `mid.checkTake`, 2 moves | 25 | Chariot checks on the e-file, then takes the Horse below it | capture, 2 |
| 128 | familiar `mid.checkTake` | 25 | Horse checks, then takes the Cannon | capture, 2 |
| 129 | learn `mid.discover` | 24 | Horse steps off the e-file; the Chariot behind checks | check, 1 |
| 130 | familiar `mid.discover` | 23 | Horse steps off the e-file; the Chariot behind checks; the Horse takes a Cannon | capture, 2 |
| 131 | review `mid.discover`, `mid.loose` | 22 | Horse opens the e-file with check, then takes a loose Horse | capture, 2 |
| 132 | boss, bot `fight` | 24 | Cannon takes the Elephant with check, Chariot checks, Chariot mates | mate, 3 |

### 4.7 A whole game (L133–L142)

Every row is played out against the bot from the first move: no stored line (`play` on the row, draft §2.5). The rows
step back from the end of a game to its start.

| L | Row | Round | Bot | The one new thing |
|---|---|---|---|---|
| 133 | combine `game.finish` | endgame, red a Chariot and more ahead | Strength 1 | the endgame round (Intro card "Play it out") |
| 134 | combine `game.finish` | endgame | Strength 2 | the repeat rules (their Intro card) |
| 135 | combine `game.finish` | endgame, black's defence holds a Cannon | Strength 3 | nothing |
| 136 | combine `game.odds` | full game, black without Chariots, Cannons, Horses | rung 2 | the full-game round (Intro card "A whole game") |
| 137 | combine `game.odds` | full game, black without Chariots, Cannons | rung 2 | nothing |
| 138 | combine `game.odds` | full game, black without Chariots | rung 2 | nothing |
| 139 | combine `game.odds` | full game, black without one Chariot | rung 2 | nothing |
| 140 | combine `game.full` | the first even game | rung 2 | nothing |
| 141 | review `game.review` | even game | rung 3 | nothing |
| 142 | boss | even game | rung 4 | nothing |

- **Rungs.** The draft named rungs 1, 2 and 3 of its table: random move rates 0.50, 0.35 and 0.20 at depth 1. The
  ladder was retuned before this chapter (`.nstack/notes/rung-ladder.md`): rung 1 is now 0.8 and rung 2 0.6, and the
  draft's rung 1 was dropped. The rows take the rungs that keep the draft's difficulty: draft 1 → rung 2 (0.6),
  draft 2 → rung 3 (0.4), draft 3 → rung 4 (0.2). Each is within 0.1 of the draft's rate, L140, L141 and L142 stay
  three steps, and the boss plays the rung endless was to start on (draft §3.2). Rung 3 for L136–L140 would leave the
  review no step above them.
- **Endgame rows.** `pnpm endgames` makes them (`scripts/levels/endgame.ts`,
  `src/game/config/levels/playouts.ts`): its four material classes, the Hint's mate in 5 to 14 against the row's
  Strength, and a move limit of half again. L135 draws from the class whose defence holds a Cannon. A saga row also
  proves that the Hint mates inside the limit at every weaker Strength, since the stuck rule may lower its bot.
- **Odds card.** On L136–L139 the goal card names black's missing pieces before the bot: "Bot without 2 Chariots,
  2 Cannons, 2 Horses · Difficulty 2 of 12". The bot alone would hide why the game is easier.
- **Full-game rows** are built from the row (`matchOf`): the start less black's odds, a cap of 100 red moves, a draw
  after it, no revive, and Home keeps the game (§8). 3 stars for a win in 40 red moves or fewer with no Hint. `match-ladder
  odds` plays the Hint's engine (rung 12) against each row's bot and exits 1 unless it wins every game. Measured at
  seed offset 3000, 50 games a row: 350 wins of 350, no cap or repeat draw, median 14 to 19 red moves a row, the
  longest 31 (Node, this PC, rung 12 at 50 ms a move). The stuck rule's rung 1 is the ladder's 12-1 pair: 100 of 100.
- **Repeat rules** (§8) hold on every full game and on the saga endgames from L134 (`REPEAT_FROM`, one row after the
  first play-out). L133 brings the round alone.
- **Stuck rule** (draft §3.3), on every play-out with a fail streak, endless full games included: every 2 fails in a row on the level lower
  its bot one step (Strength or rung), down to 1; 2 more fails there make the Hint free on that level
  (a tip says so on every try while it is free).
  The Hint button there shows the kit's "Free" mark, and a tap shows the Hint with no gate and no change to the
  wallet, whatever the wallet holds.
  A win clears the streak. The goal card shows the bot in play. A free Hint still gives 1 star. The fail guide
  (first move after 2 fails, every move after 3) is off on full games and saga play-outs: the stuck rule eases them
  instead: a full game has no stored line to guide.
- A full game of the saga plays in the saga's mode: Progress and stars move, its region's painting is behind it.
- The ledger counts a round kind's first use (L133 endgame, L136 full game) and the repeat rules (L134) as new
  things. A Strength or a rung is a number on one bot, not a bot style.
- The Rulebook has no page for this chapter: it teaches no rule or idea.
- Pieces show the character alone, as in the chapters of ideas.

## 5. Board and round

- The board is ink wash, not wood. The user chose "Bàn thủy mặc trong suốt" (2026-12-03): ink grid lines on a
  faint paper layer, so the chapter painting shows through. Each chapter's `accent` in `chapter-scenes.ts`, a
  mid-dark tone of its painting, colours the frame, the river band and 楚河 漢界. A test keeps the river text at
  3:1 contrast or more. The board is drawn in code (`src/game/scenes/board-ink.ts`), with no image file.
- The selection ring is ink, not white, so it reads on the paper.
- Goal types: capture the marked piece, capture every black piece but the General, reach the marked square,
  give check, checkmate in N.
- Each level opens with a goal card: the goal in one line, the lesson line, the move count, tap to start.
- The target carries a red ring with a gold edge just outside its rim, so it covers no character. The user chose
  it over the pennant ("bỏ lá cờ, dùng khung tròn đi, lá cờ không hay", 2026-12-03). It breathes slowly and
  never pulses like the Hint ring, so it does not read as "tap here".
- Tapping a red piece shows its legal targets. Only legal moves are possible, less a move that leaves black
  held (§4.3).
- Fail: the move limit runs out, or black is held with no other red move left (§4.3, no revive). Move limit = shortest solution + the spare moves of the level's role:
  2 on learn, familiar and boss levels, 1 on combine and review levels. An easy level must
  not fail on one slip. One free revive adds 2 moves.
- Stars: 3 = minimum moves and no Hint, 2 = no Hint, 1 = solved.
- Tips: check cue (in check, red pieces with a move red may play get a green ring); off-track warning; piece
  lost; wrong tap; "1 move left!"; loss reason plus the first right move. Danger tips hold about 6 s with a
  pulsing red glow.
- One "why can't this move" tip, in every level and mode, shown when the
  player taps a square the selected piece cannot reach. It names the first reason: facing Generals, leaves
  own General in check, Horse leg, Elephant eye, Elephant river, palace, Soldier sideways or back, Cannon
  screen, own piece. The tip appears on the tap, not when the position appears. A warning before the tap
  (a mark on a pinned piece) is an open option; the chat advised waiting until the user plays.
- Free danger squares L1–44, up to the Scan lesson. Idle hint up to L50, the Horse boss (`IDLE_HINT_UNTIL`). After 2 fails the first move is shown;
  after 3 the game guides each move.
- Pieces: a disc with an illustration and a Hán character, red pieces with red art. One look per level by
  levels since the latest teach level: 70/30, 50/50, 30/70, then character only. Endless and the chapters of ideas
  (Opening, Middle game) are character only.
  A kind the player meets for the first time shows at least 50/50 picture/character ("đảm bảo mỗi lần giới thiệu
  quân mới thì phải ít nhất 50/50 hình/chữ"). This holds for each side: the black character of each kind also
  first shows at 50/50 or more (a test reads the bank). The step to character only lands on a level with nothing
  else new.
  A hold button "Show icons" shows 70/30 while held.
- Every level shows its guidance again on each replay, for every player ("mọi màn đều có thể test đi test
  lại dễ dàng"). A free trial booster use does not stack on replays.
- Restart key in the HUD, drawn to match the kit's Home and Settings keys.

## 6. Onboarding

- Level 0 is its own map node (a rolled paper scroll, not the number 0). It holds the opening scene and the
  basics: two colours, the player is red, turns, the goal, both Generals (帥 is yours, 將 is the opponent's).
  The player can replay it at any time. It gives no stars.
- Level 0 introduces only the General and the Chariot ("màn 0 chỉ giới thiệu tướng và xe", "màn 0 bỏ quân mã
  đi"): the red Chariot takes an unguarded black Chariot.
- The first win of level 0 walks the map's marker to level 1, which then starts by itself ("màn 0 sang màn 1 tự
  nhảy luôn"). A replayed level 0 goes back to the map.
- No level dims the board around a lit area ("bỏ hẳn khung sáng luôn").
- Piece intros: every piece kind gets a card the first time it appears on any board. Two kinds of card: name
  only (e.g. "傌 / 馬 = Mã") when the piece only appears, a full guide in its own chapter. Both cards draw the red
  and the black piece side by side. The full guide tells the piece's move only. A rule it leaves out has its own learn row, and that row's goal card names it: the
  Soldier's sideways step L17, the Cannon's screen L27, the Elephant's river L57.
- Opening scene: remove the grey circle at the Generals' clash and make it more impressive.
- The opening scene always plays to its end; no tap skips it ("màn 0 không cho skip ở lần đầu tiên", then "tắt luôn
  không cho skip").

## 7. Boosters

- Hint (arrow to the right move), Undo (one move back, no move cost), Scan (pieces under attack and checking).
- Unlocks with a forced lesson and one free trial use: Hint L7, Undo L8 (a bait capture loses the Chariot),
  Scan L45 (a hidden Horse or Cannon attack). A locked booster is not drawn. No booster row on L1–3.
- Each booster shows its name and has an info view.

## 8. Endless (L143+)

- Every endless level is a full game from the standard start (R14). The user: "tôi muốn màn endless thì bàn chơi hoàn
  chỉnh"; the user approved `.nstack/notes/r12-r13-draft.md` §3 ("ok theo đề xuất"). This replaces two earlier
  decisions: the endless puzzle bank with its "Tàn cuộc" endgames, and "a full game after L200 was rejected: rounds too
  long for a casual portal".
- The level: `levelById(id)` past L142 builds it (`matchOf`), with no bank. Kind `match`, goal mate, the player is red
  and moves first, a new random seed per game. A cap of 100 red moves, then a draw. The repeat rules hold. Only a win
  clears the level; a loss and a draw are a fail with a note. No revive. It plays in the saga's mode, so Progress and
  the map's Endless node move on. The scene is a random chapter painting, never the one of the level before.
- Stars as on every full game: 3 for a win in 40 red moves or fewer with no Hint, 2 with no Hint, 1 with a Hint.
  Hint is the top rung's move for red; Undo and Scan as on any level. No booster lesson, no idle hint.
- **The curve** (`endlessRung`): rung `min(12, 4 + floor((id - 143) / 3))`, three levels a rung, flat at the top from
  L167. Draft §3.2 said "from rung 3", the rung its L142 boss played. R13 mapped draft rungs 1, 2, 3 to 2, 3, 4 (§4.7),
  so endless starts on L142's rung, 4, which `endlessRung` reads from L142's row. The draft's top at L170 becomes L167:
  the retuned ladder has one rung fewer above the start. Measured with `match-ladder endless` (seed offset 4000, 50
  games a rung; `.nstack/notes/rung-ladder.md`): the Hint's engine as red wins 46 to 50 of 50 against rungs 4 to 10
  (median 16 to 35.5 red moves), 41 against rung 11 (2 losses, 7 draws), and 15 against rung 12 (11 losses, 24
  draws), its equal: red and black score about even. Rung 12 against rung 11: 93 of 100. From L167 the Hint alone
  wins under a third of games, and the stuck rule carries the player down.
- **Stuck rule** (§4.7) holds on endless as on the saga: 2 fails in a row lower the rung one step, down to 1, and 2 more
  fails there make the Hint free on that level. Endless fails count in the profile's `failStreaks`. The fail guide is
  off: a full game has no stored line. The top rung mates rung 1 inside the cap in 100 of 100 games (§8 ladder pair
  12-1), so the free Hint leaves a win.
- **Resume** (draft §3.6, the user's Q6). The profile keeps the full game in play (`game`: level, seed, moves, Hint
  used), written when the game starts, as each red move lands (before the bot's reply, so a Home tap during the reply
  takes nothing back; a move that ends the game is not written, so it can be played again), on each red turn, after an
  Undo and after a Hint; cleared when the game ends, by the restart key and by the kit's Restart and Replay. A tap on
  the level plays the moves again through the round's own rules, with no search, and the game goes on where it stood;
  with black to move, the bot plays its seeded reply again once the goal card closes. A kept game that does not replay
  (another build, a hand edit, a game that ended) starts a new game and gets no "Continue". Home keeps the game, so
  it asks nothing. The map writes "Continue" under the node a tap resumes. Every full game keeps its game this way,
  the saga's L136–L142 too. One slot: a new full game replaces the kept one.
- Repeat rules, a simple form of the real ones (the user approved `.nstack/notes/r12-r13-draft.md` §1: "ok theo
  đề xuất"). A position is the board and the side to move. When a move makes a position for the third time,
  each side's moves in the loop since its last occurrence are judged. A side that gave check with every move
  checks; a side whose every move chased one same enemy piece chases; any other side is idle. Check ranks above
  chase, chase above idle.
  - The mover ranks higher: the move is banned, and the board does not offer it. A tap on its point says "Perpetual
    check is banned" or "Perpetual chase is banned". The other side ranks higher: the move is free. Equal ranks: the
    game is a draw, a fail with a "Draw" note. A side whose every legal move is banned loses.
  - A chase is the narrow form of draft §1.1. After the move, a Chariot, Cannon or Horse of the mover attacks an
    enemy piece that it did not attack before. A line the move opened counts. The piece is not the General, and not
    a Soldier on its own half. No piece can take back on its square, unless a Cannon or a Horse attacks a Chariot.
    The piece cannot take the attacker. The move gives no check.
  - An attack is a legal capture, so a pinned piece attacks nothing. In check, an attack before the move ignores the
    check and pins: a General that steps out of check and out of a pin at once frees no new attack. The General and
    the Soldiers may chase forever.
  - The bot and the Hint never play a banned move. A bot not behind on material keeps off a drawing move while it
    has another. A tip warns at the second occurrence, and an Intro card shows the rules before the first full game.
    Undo takes an occurrence back. Puzzles keep no repeat rules; the endgames keep them from L134 on.
- The full-game bot has 12 rungs (`RUNG_LIMITS`; the user approved 12 in the R12-R13 draft, Q9): depth 1 to 4, at most
  6 000 nodes a move, and a random move rate. Depth 4 rarely finishes inside 6 000 nodes, so only the top rung sits
  above depth 3; the others step by the rate. Only the top rung, which also gives the Hint, plays captures on past its
  depth until none is left (a quiescence search): without it, it opened every game with a Cannon for a Horse, whose
  recapture it did not see, and the first mover lost 9 of 10 games against its equal. The other rungs keep the old
  search: with captures on every rung, depth 1 beat depth 2 and rung 10 lost to rung 9. The top rung also scores a
  General's room only as the Chariots, Horses and Cannons come off (`evaluateFullGame`): the endgame score counts a
  General walled in by its own Advisors as near mate, so it opened with the General (e0e1) on 11 of 20 seeds. With no
  room at all it drew more of its late games. The other rungs and the endgame bots keep the full room term. The goal
  card shows the rung out of 12.
  `scripts/levels/match-ladder.ts` shows each rung beats the one below and the top rung mates rung 1 inside the cap.
- **Removed** (draft §3.5, the user's Q4 and Q5): the "Play the bot" button, its picker of 5 levels, the Console mode
  `bot`, the endless puzzle bank and the 40-start endgame bank. Endless is the one path to a full game. No build was
  deployed, so mode `bot` holds records only on a test device, where the kit keeps them unread.

## 9. Saga map

- Living scene: falling petals, drifting mist with parallax, birds, glints on the river, swaying lanterns.
- Node states: cleared = 1–3 gold stars and a red seal; current = glow and a pulsing halo; locked = mist.
- Each chapter has its own region (its scene painting) and a paper-scroll title. Each boss node is a city
  gate with a waving flag.
- A top progress scroll: chapter and place, total stars, levels left to the Boss.
- After a win the marker walks to the next node; after each boss a short cutscene plays. Its camera pans up to
  frame every level of the chapter the boss opens, with the "Next to learn" card over it, then pans back. While it
  plays, the title scrolls of later chapters stay hidden, so none hangs half under the top scroll. The
  Horse chapter (14 levels) is taller than the frame: the camera shows its first level at the bottom and the
  levels that fit above it.
- After Next on a replayed older level, the map opens on the level about to start.
- A Rulebook ("Sổ tay luật") button. It lists every rule learned with a mini
  diagram and one line; locked rules show their chapter; a tap replays the rule's learn level. The rule
  registry lives in `src/game/config/rules.ts`; the curriculum fills each rule's learn level. The Rulebook lists
  the chapters in map order, so the Soldier's rules come second.
- The map has 142 level nodes, then the Endless node, its name under the dais, where the marker never covers it. Its 13 regions follow the chapter order of §4.2. The Opening's
  region is Dawn Camp ("Trại Bình Minh"), an army camp at first light. Its pale painting keys nearer the paper
  (`scripts/region-art.py`). The Middle game's region is Border River ("Sông Giới"), a stone bridge over a wide river
  under storm clouds, with rain and glints on the water. A whole game's region is Lantern Citadel ("Thành Hoa Đăng"):
  a city gate and walls at dusk with red lanterns; lantern glows twinkle and smoke drifts. As the top region, its
  painting hangs below the progress scroll.

## 10. Effects, scenes and sound

- Capture: ink splash, the captured piece flies off and fades, light shake.
- Win: a red 勝 seal stamps down with ink and paper confetti (`scripts/seal-art.py`). No lanterns.
- Each chapter has an animated board background (`src/game/config/chapter-scenes.ts`).
- Music and SFX from ZPS AI.

## 11. Result screen

- Replaying an older level, the result offers two buttons: Next level, and "Màn cao nhất: {level}".

## 12. Out of scope

- Cờ úp (hidden pieces), online 1v1, local 2-player.
- Shop, daily rewards, lobby, skins. Resume of an unfinished puzzle round (a full game resumes, §8).

## 13. How we work on this repo

- One branch per worktree under `.worktrees/<name>`; rebase onto `main`, `pnpm check`, take
  `.git/merge.lock`, merge fast-forward only.
- Every translation goes to a Sonnet subagent. Browser checks use `agent-browser` only, never Playwright, and
  end with `agent-browser close`.
- The machine is weak: at most 2 Node jobs at once, no idle dev server.
- Ask the user before heavy ZPS AI jobs, a new dependency, or a change to `nibi.yml` permissions.
- Commits carry no AI credit.
