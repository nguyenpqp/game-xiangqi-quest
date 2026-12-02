<!-- BEGIN:nibble -->
## Nibble game

`pnpm exec nibble-build sync` writes this section from the installed `@zp/nibble-build` and rewrites it on each update: edit outside the `nibble` markers, where everything is yours. The docs it links ship inside `node_modules/` and match the installed versions, which may differ from what you remember of the kit: read the matching page before writing code against it.

### The framework

This repo is one game for Nibble Verse, ZPS's no-ads casual games portal. It runs in the browser while it is made (`pnpm dev`) and in the Nibi Launcher on phones (`nibi build`). Nibi is not a browser: its `document` has no page of elements, so all UI, buttons, text and menus included, draws in the canvas, and code that works in Chrome can fail silently there.

`src/game.ts` default-exports `defineGame({...})` of the `@zp/nibble` kit (Framework mode). The game reports where the player is: `ctx.menu()` outside a round, `ctx.begin()` when a round starts, then `score`, `win`, `fail` or `end` on the handle `begin` returns. The kit derives and draws the rest: loading, HUD, Settings, Exit, Feedback, the result with the rank, the reward gate and telemetry. It also keeps the player's Save, Progress, Seen, Boosters and Intro cards on the device. The game draws its play in Phaser 4 scenes, keeps its rules in plain TypeScript under `src/game/logic/` and `src/game/config/` with a test beside each file, and gives every text it shows to `t()` in `en` and `vi`.

### Where to look

| For | Read |
| --- | --- |
| How the kit thinks, every page of its docs, and the page each kit error names | the kit's [index.md](node_modules/@zp/nibble/docs/index.md); the source in `node_modules/@zp/nibble/src/` is the final word |
| `src/game.ts`, `defineGame` and `ctx`; the title, rounds, win, fail and revive, Home and Back | [define-game.md](node_modules/@zp/nibble/docs/reference/define-game.md), then [rounds.md](node_modules/@zp/nibble/docs/reference/rounds.md) |
| Moving a Phaser game onto the kit | [port-to-framework-mode.md](node_modules/@zp/nibble/docs/guides/port-to-framework-mode.md) |
| The player's coins and other data, Progress, the best, importing what an older version stored | [save.md](node_modules/@zp/nibble/docs/reference/save.md) |
| Boosters; a Tutorial on the board or an Intro card | [boosters.md](node_modules/@zp/nibble/docs/reference/boosters.md), [tutorial.md](node_modules/@zp/nibble/docs/reference/tutorial.md) |
| Texts in every Lang, art with words in it | [strings.md](node_modules/@zp/nibble/docs/reference/strings.md) |
| `phaserUi`: boot files, the design frame, the HUD row, booster buttons, replacing a Kit part, effects | [phaser.md](node_modules/@zp/nibble/docs/reference/phaser.md); a result screen of the game's own: [draw-your-own-result.md](node_modules/@zp/nibble/docs/guides/draw-your-own-result.md) |
| Ad moments: a revive, a booster or hint that shakes, a milestone, ×2 on a gift, and their Ads tuning | [wire-ad-moments.md](node_modules/@zp/nibble/docs/guides/wire-ad-moments.md) |
| Level art downloaded as the player gets close | [lazy-assets.md](node_modules/@zp/nibble/docs/reference/lazy-assets.md) |
| Tests of the round flow, the Save and the kit's dialogs in Node | [testing.md](node_modules/@zp/nibble/docs/reference/testing.md) |
| Phaser 4, where Phaser 3 habits fail typecheck or draw wrong | "Phaser 4" in [project.md](node_modules/@zp/nibble-build/docs/project.md), then `node_modules/phaser/skills/` |
| The Nibi runtime: input, audio, storage, lifecycle, WebGL, network, performance | [index.md](node_modules/nibi/docs/index.md) of `nibi` |
| Images, sounds, fonts, level data | [assets.md](node_modules/@zp/nibble-build/docs/assets.md) |
| `vite.config.ts`, `nibi.yml`, the slug, storage keys, what `pnpm check` enforces | [project.md](node_modules/@zp/nibble-build/docs/project.md) |
| Updating the Nibble packages | [update.md](node_modules/@zp/nibble-build/docs/update.md) |
| Making the game with the user, submitting a Version, a Reject | `author/make-a-game.md` in the docs folder `nibble --version` names; without `nibble`, `npx -y --@zp:registry=https://npm.zingplay.dev/ @zp/nibble-cli@latest setup` |
| A game with `src/main.ts` and no `src/game.ts` (Library mode, being phased out) | "Library mode" in the build docs' [README.md](node_modules/@zp/nibble-build/docs/README.md), before any change: it replaces "The framework" above |

### Verify

- `pnpm dev`: the game at http://127.0.0.1:5173, where the user plays it. `?nibbleInspect` lists what each Kit part did; `gkDev` and `nibbleDev` in the browser console fake the rank, the Lang, an ad and Back. Tests against the real kit in Node: [testing.md](node_modules/@zp/nibble/docs/reference/testing.md).
- `pnpm check`: typecheck, tests, lint and the Auto check nibblenow runs on every submission; each finding names its fix. `pnpm build` adds `nibi build`.
- The headless sim, `pnpm exec nibi sim . --headless`, played through `gameDebug.describe()` and `gameDebug.interactives()` ([test-loop.md](node_modules/@zp/nibble-build/docs/test-loop.md)). Agents find what to tap by name: give each tappable object a `setName`, and keep `describe()` current.
- Done for code: `pnpm check` passes, and every flow the change touches plays in `pnpm dev`.

### Rules

- A Kit part changes how it looks only through the kit's extension points ("Replacing a part" in [phaser.md](node_modules/@zp/nibble/docs/reference/phaser.md#replacing-a-part), [draw-your-own-result.md](node_modules/@zp/nibble/docs/guides/draw-your-own-result.md)), with `node_modules/` as installed; a result screen of the game's own only when the user asks for one.
- 720x1280 is the design frame, not the screen: backgrounds cover all the camera shows, and edge-pinned UI clears the notch.
- Ads of the game's own, real-money sales and energy or lives timers never go in (`nibble criteria`). Every other extra around the core loop (a shop, daily rewards, a lobby) goes in only once the user chose it.
- Saves stay on the device, through the kit: no backend, account or cloud save.
- `packageId` in `nibi.yml` is the game's identity: renamed after the first deploy, it makes a new game.
- Ask the user before adding a dependency, changing `permissions` in `nibi.yml` or turning telemetry on. Deploy only on their go-ahead, with `nibble deploy -m "<what changed>"`: it makes the game public.

Packages come from `npm.zingplay.dev` (`.npmrc`): `nibi` on npmjs.org is an unrelated package.
<!-- END:nibble -->

## This game

Read [docs/SPEC.md](docs/SPEC.md) before any change: it holds every design decision the user settled and how we work on this repo. [docs/STATUS.md](docs/STATUS.md) says what is built, in progress and open. Update SPEC.md in the commit that changes a decision, and STATUS.md in the commit that merges a branch.
