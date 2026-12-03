# Xiangqi Quest

A Phaser 4 game for Nibi, in Framework mode on the `@zp/nibble` kit, with the presets, Vite plugins and `pnpm check` of `@zp/nibble-build`. packageId `zps.nguyenpqp.xiangqi-quest`, slug `xiangqiquest`, design frame 720x1280.

Play it: `pnpm install && pnpm dev`, then open http://127.0.0.1:5173. Agents start with `AGENTS.md`.

## Layout

```
src/game.ts               the entry: `export default defineGame({...})`, which `nibbleEntry` in vite.config.ts boots
src/game/config/          constants and data (name, slug, mode, design frame, storage keys)
src/game/logic/           the rules: plain TypeScript with no Phaser, DOM or nibi import, a test beside each file
src/game/persistence/     the game's own data: `save` of `defineGame`, with its `parse`; best, progress and seen are the kit's
src/game/scenes/          thin Phaser scenes: the game scene reports `ctx.menu()` / `ctx.begin(...)`; Boot is the kit's (`phaserUi({ boot })`)
src/game/view/            drawing, images and sounds for `boot` (the kit draws the HUD, Settings and result)
art/                      source images, packed into the atlas in src/game/atlas/ by `pnpm pack-assets` (pack.config.ts)
res/                      files shipped as they are: icon.png, cover.png, full-screen images, fonts, sounds
test/setup.ts             in-memory localStorage for Vitest
```

How each wiring line works (`nibi.yml` runtime, `vite.config.ts`, the entry): [project.md](node_modules/@zp/nibble-build/docs/project.md).
