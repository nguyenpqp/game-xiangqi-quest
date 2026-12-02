# Xiangqi Quest: design and decisions

This file holds every design decision the user has settled. Read it before you change the game. Each
decision names its status: **done** (on `main`), **in progress** (a branch exists), or **planned**.
Quoted Vietnamese is the user's own words. When the user changes a decision, update this file in the
same commit.

## 1. Product

- Nibble Idea `co-tuong-co-up`, Project #342, Game `zps.nguyenpqp.xiangqi-quest`, name Xiangqi Quest.
- Purpose: a saga of Xiangqi (cờ tướng) puzzles that teaches the game to a person who knows nothing of it.
  The user: "tôi muốn làm game này như một app học chơi cờ luôn".
- Priority: the friendliest possible game for beginners. Players who know Xiangqi may find early levels dull.
- Languages: English and Vietnamese only. Every player-visible text goes through `t()` in both.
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
  1. Curriculum config, edited by hand: `src/game/config/chapters.ts`, `lessons.ts`, `scripts/levels/ramp.ts`.
  2. Recipes and proofs in `scripts/levels/` (`course-*.ts`, `motifs*.ts`, `proofs*.ts`). Each lesson has a
     recipe; the solver proves the position teaches that idea in the stated number of moves.
  3. Generated data: `pnpm levels` writes `src/game/config/levels/saga.ts` and `endless.ts`. Never edit these.
- `verify.ts` (`problemsOf`) rejects any level that breaks a rule below. A full run takes about 18 min on one
  worker. `pnpm check` does not cover `scripts/`: run `tsc -p scripts/levels` and the scripts vitest config.
- **Planned (curriculum v3):** one curriculum table replaces `lessons.ts` and `ramp.ts`. One row per saga
  level: chapter, role (`learn`, `familiar`, `combine`, `review`, `boss`), rules, moves. The generator and the
  Rulebook both read it. The user approved this ("ok").

## 4. Curriculum

### 4.1 Current (curriculum v2, done)

- 100 saga levels in 10 chapters, a boss at each chapter end, endless from 101:
  Chariot 1–10, Cannon 11–22, Horse 23–34, Soldier 35–42, Elephant 43–50, Advisor 51–58, General 59–66,
  Check 67–76, Mate in 1 77–88, Mate in 2–3 89–100.
- Each level teaches one idea, named on the goal card ("Bài học").
- The shortest win grows inside a chapter (about 1, 2, 2, 3, 3, 3, 4; boss 4–5).
- Known gaps: the Advisor chapter holds at 2 moves; the Cannon chapter holds at 3 from L14 to L20; the classic
  mate shapes were not checked against a Xiangqi reference.

### 4.2 Curriculum v3 (planned, approved)

The user: "người học được 1 luật mới sẽ chơi được 1 đến 2 màn làm quen, rồi kết hợp các luật cũ, số lượng kết
hợp tăng dần". Keep 100 levels and 10 chapters (map regions, scenes and bosses stay).

- Chapter template:
  1. For each new rule: a **learn** level (1 move, only that rule, few pieces), then a **familiar** level
     (1–2 moves, same rule, one distractor).
  2. **Combine** levels: the new rules mixed with older ones. The number of rules combined (2, 3, 4) and the
     move count grow.
  3. A **review** level before the boss, mixing the chapter's rules.
  4. The **boss**: every rule learned so far, the hardest level of the chapter.
- One rule per learn level. A level that introduces a rule is easy. The user: "luật mới thì màn chơi phải dễ,
  tránh tình trạng khó cả 2".
- Rule table:

| Chapter | Rules |
|---|---|
| 1 Chariot | moves straight · captures · blocked by pieces |
| 2 Cannon | moves like a Chariot (never jumps to an empty square) · captures by jumping exactly one screen |
| 3 Horse | moves in an L · leg blocked |
| 4 Soldier | forward · sideways after the river · never back |
| 5 Elephant | two diagonal steps · eye blocked · cannot cross the river |
| 6 Advisor | one diagonal step in the palace |
| 7 General | one step in the palace · facing Generals |
| 8 Check | giving check · do not leave your General in check (pins) · escape check: move, block, capture |
| 9 Mate | mate in 1 · a side with no legal move loses |
| 10 Classic mates | each pattern (Horse-Cannon, Double Chariot, stacked Cannons, …) counts as one rule |

- Before v3 regenerates, the chat shows the user the level split per chapter for approval.

### 4.3 Taught before met (rule for every level)

- No level may need a rule before the level that teaches it. "Need" means: along the stored line or any
  defence the bot can play, a red move that would be legal without the rule is refused by it.
- This generalises the earlier rules: no red check before the Check chapter (`TAUGHT_AT`), and no
  facing-Generals pin before the General chapter. Cause found on L17: the red Cannon was pinned by the
  facing Generals at L17, 40 levels before that rule is taught.
- A refused step of the red General itself gets the in-game tip only. The generator does not block it.
- **In progress** (branch `fix/face-free`): `refusalOf` in `src/game/logic/xiangqi`, the audit lever
  `scripts/levels/rules-audit.ts`, and the rule as code. The 15-level partial regeneration was cancelled
  in favour of v3.

## 5. Board and round

- Goal types: capture the marked piece, capture every black piece but the General, reach the marked square,
  give check, checkmate in N.
- Each level opens with a goal card: the goal in one line, the lesson line, the move count, tap to start.
- The target carries a small waving red pennant with a pole (not a ring: a ring read as "tap this").
- Tapping a red piece shows its legal targets. Only legal moves are possible.
- Fail: the move limit runs out. Move limit = shortest solution + 2. One free revive adds 2 moves.
- Stars: 3 = minimum moves and no Hint, 2 = no Hint, 1 = solved.
- Tips (done): check cue (in check, red pieces with a legal move get a green ring); off-track warning; piece
  lost; wrong tap; "1 move left!"; loss reason plus the first right move. Danger tips hold about 6 s with a
  pulsing red glow.
- **In progress** (`fix/face-free`): one "why can't this move" tip, in every level and mode, shown when the
  player taps a square the selected piece cannot reach. It names the first reason: facing Generals, leaves
  own General in check, Horse leg, Elephant eye, Elephant river, palace, Soldier sideways or back, Cannon
  screen, own piece. The tip appears on the tap, not when the position appears. A warning before the tap
  (a mark on a pinned piece) is an open option; the chat advised waiting until the user plays.
- Free danger squares L1–30. Idle hint up to L40 (`IDLE_HINT_UNTIL`). After 2 fails the first move is shown;
  after 3 the game guides each move.
- Pieces: a disc with an illustration and a Hán character, red pieces with red art. One look per level by
  levels since the latest teach level: 70/30, 50/50, 30/70, then character only. Endless is character only.
  A hold button "Show icons" shows 70/30 while held.
- Every level shows its guidance again on each replay, for every player ("mọi màn đều có thể test đi test
  lại dễ dàng"). A free trial booster use does not stack on replays.
- Restart key in the HUD, drawn to match the kit's Home and Settings keys.

## 6. Onboarding

- Level 0 is its own map node (a rolled paper scroll, not the number 0). It holds the opening scene and the
  basics: two colours, the player is red, turns, the goal, both Generals (帥 is yours, 將 is the opponent's).
  The player can replay it at any time. It gives no stars.
- Piece intros: every piece kind gets a card the first time it appears on any board. Two kinds of card: name
  only (e.g. "傌 / 馬 = Mã") when the piece only appears, a full guide in its own chapter.
- Opening scene: **planned**, remove the grey circle at the Generals' clash and make it more impressive.

## 7. Boosters

- Hint (arrow to the right move), Undo (one move back, no move cost), Scan (pieces under attack and checking).
- Unlocks with a forced lesson and one free trial use: Hint L5, Undo L8 (a bait capture loses the Chariot),
  Scan L31 (a hidden Horse or Cannon attack). A locked booster is not drawn. No booster row on L1–3.
- Each booster shows its name and has an info view.

## 8. Endless (L101+)

- A pregenerated, verified bank shipped in the build.
- Background: a random chapter scene per level, never the same as the level before; stable for a given level
  (done).
- **In progress** (`feat/endgames`): every other endless level is a "Tàn cuộc" endgame against the bot. Red
  starts with a winning edge; goal = checkmate within a move limit; lose = mated or out of moves; difficulty
  1–5 rotates and shows on the goal card; stars by moves used; Hint = the bot's best move for red. A side with
  no legal move loses, and the game says so.
- **Planned, after the endgames:** a "Play the bot" button on the map: a full game, the player picks 1 of 5
  levels, open from L100. The user asked for both: "ok làm hướng B", "sau đó làm A". A full game after L200
  was rejected: rounds too long for a casual portal, and few players reach it.

## 9. Saga map (done)

- Living scene: falling petals, drifting mist with parallax, birds, glints on the river, swaying lanterns.
- Node states: cleared = 1–3 gold stars and a red seal; current = glow and a pulsing halo; locked = mist.
- Each chapter has its own region (its scene painting) and a paper-scroll title. Each boss node is a city
  gate with a waving flag.
- A top progress scroll: chapter and place, total stars, levels left to the Boss.
- After a win the marker walks to the next node; after each boss a short cutscene plays.
- After Next on a replayed older level, the map opens on the level about to start (fix 3a0d487).
- **In progress** (`feat/rulebook`): a Rulebook ("Sổ tay luật") button. It lists every rule learned with a mini
  diagram and one line; locked rules show their chapter; a tap replays the rule's learn level. The rule
  registry lives in `src/game/config/rules.ts`; v3 fills each rule's learn level.

## 10. Effects, scenes and sound

- Capture: ink splash, the captured piece flies off and fades, light shake.
- Win: a red 勝 seal stamps down with ink and paper confetti (`scripts/seal-art.py`). No lanterns.
- Each chapter has an animated board background (`src/game/config/chapter-scenes.ts`).
- Music and SFX from ZPS AI.

## 11. Result screen

- Replaying an older level, the result offers two buttons: Next level, and "Màn cao nhất: {level}".

## 12. Out of scope

- Cờ úp (hidden pieces), online 1v1, local 2-player.
- Shop, daily rewards, lobby, skins. Resume of an unfinished round.

## 13. Open items

- CJK glyphs inside i18n text (帥, 將, piece names) may have no font on Nibi. Not checked.
- The kit HUD shows "SCORE 0" on level 0.
- Not yet played in the browser: the boss cutscenes after v2, the booster lessons on replay, the check and
  capture-all goal cards. Not run: the headless sim (`nibble nibi-login` needed).
- `IDLE_HINT_UNTIL = 40` may need to become 66. The loading tip "From level 21, hold Show icons" in
  `nibble.yml` is stale.
- Confirm the `packageId` before the first deploy.

## 14. How we work on this repo

- One branch per worktree under `.worktrees/<name>`; rebase onto `main`, `pnpm check`, take
  `.git/merge.lock`, merge fast-forward only.
- Every translation goes to a Sonnet subagent. Browser checks use `agent-browser` only, never Playwright, and
  end with `agent-browser close`.
- The machine is weak: at most 2 Node jobs at once, no idle dev server.
- Ask the user before heavy ZPS AI jobs, a new dependency, or a change to `nibi.yml` permissions.
- Commits carry no AI credit.
