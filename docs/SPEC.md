# Xiangqi Quest: spec

## Problem

User: "Now I want to make a Xiangqi game ... saga PvE style". "Xiangqi is quite hard for someone who does not know how to play. Is there a way for people who do not know how to play to still play?" Nibble Idea `co-tuong-co-up`, Project #342, Game `zps.nguyenpqp.xiangqi-quest`.

## Outcome

- A saga of 60 Xiangqi puzzle levels plus an endless tail, playable by a person who does not know Xiangqi.
- Every shipped level has a solver-verified solution within its move limit.
- The game passes `pnpm check`, plays a win and a loss in `pnpm dev`, and plays a full round in the headless sim.
- A Version is submitted after the self-review (separate go-ahead).

## Constraints

- Nibble rules: no ads, no real-money sales, no energy timers, no network, no backend. Kit HUD and Settings stay.
- Hermes on phone: no JIT, no Worker. Any search in play stays under a per-frame budget.
- Levels are the team's own: generated and verified by our solver, not copied from the reference game.
- Art and sound come from ZPS AI. No asset from the reference game.
- Modular code with linear, one-way dependencies ("organize the code as modules, with linear dependencies, so it is easy to maintain"). Layers, low to high: 0 `logic/xiangqi`; 1 `config`, `i18n`; 2 `logic/goal`, `logic/bot`; 3 `logic/round-state`, `logic/assist`; 4 `persistence`; 5 `view`; 6 `scenes`; 7 `game.ts`. A module imports only from lower layers, never sideways across a layer's sibling folders except where listed, never in a cycle. Each module folder exposes an `index.ts`; other modules import only that. `src/architecture.test.ts` enforces it.

## Decisions

User:
- Lose: a level fails when its move limit runs out. One free revive adds 2 moves.
- Level types: puzzles, plus a Boss level every 10 levels (an endgame played to a finish against the bot).
- Pieces: illustrated pieces with a small Hán character.
- Content: 100 levels in 10 chapters, each closed by a boss, then endless.
- Boosters: Hint (arrow to the right move), Undo (one move back, no move cost), Scan (marks pieces under attack and checking pieces).
- Extras: none.
- Sound: music and SFX from ZPS AI.
- Shake gate reward: one free Hint.
- Art: ZPS AI.
- Name: Xiangqi Quest (`xiangqi-quest`).
- Languages: English and Vietnamese only ("support English and Vietnamese"). Drop the template's pt, th and id strings.

- Priority: the friendliest possible game for people who do not know Xiangqi. Players who know it may find the early levels dull; they get the late levels and the endless tail.

Mine (amended after the priority above):
- Teaching order, one chapter per row (`src/game/config/chapters.ts`): Chariot 1–10 (L1–3 on a small lit corner, one move to capture), Cannon 11–22, Horse 23–34, Soldier 35–42, Elephant 43–50, Advisor 51–58, General 59–66 (flying-general rule), Check 67–76, Mate in 1 77–88, Mate in 2–3 89–100. Endless tail from 101: mate in 2–4.
- The last level of each chapter is its boss: 10, 22, 34, 42, 50, 58, 66 capture every black piece in N moves against a bot that only flees; 76, 88, 100 are a real endgame against a bot that fights back.
- Goal types: capture the marked piece, reach the marked square, give check, checkmate in N.
- Tapping a piece shows its legal targets. Only legal moves are possible.
- First level of each new piece: a kit tutorial with a hand (tap this piece, then this square). The Intro card holds one short line.
- L1–30: danger squares always shown for free. Move limit = shortest solution + 2.
- Idle hint after 8 s in L1–40. After 2 fails in a row the first move is shown; after 3, the game guides each move to the end.
- Defender replies in puzzles come from a solution tree stored with the level; off-tree moves get a shallow bounded search.
- Boss bot: iterative deepening alpha-beta, resumable across frames, with a time budget.
- Stars: 3 = solved in the minimum moves with no Hint, 2 = solved with no Hint, 1 = solved.
- Boosters unlock at L5 (Hint), L8 (Undo), L31 (Scan), each granted 3 on unlock, +1 Hint for each new 3-star level.
- Endless tail: a pregenerated, verified bank shipped in the build, played in order and then cycled.
- Execution playbook: Spec build.

## Out of scope

- Cờ úp (hidden-piece Xiangqi) in v1.
- Online 1v1, local 2-player, full-game mode against a bot outside the saga.
- Shop, daily rewards, lobby, skins.
- Resume of an unfinished round (levels are short).
