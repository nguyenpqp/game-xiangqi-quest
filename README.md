# Xiangqi Quest

A Phaser 4 game for Nibi, in Framework mode on the `@zp/nibble` kit, with the presets, Vite plugins and `pnpm check` of `@zp/nibble-build`. packageId `dev.nibi.xiangqi-quest`, slug `xiangqiquest`, design frame 720x1280.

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

## Title art by language

The title wordmark is art with words in it, `res/i18n/<code>/title/wordmark.png` (`en` "Xiangqi Quest", `vi` "Game Mẫu", `pt` "Jogo Modelo", `th` "เกมตัวอย่าง", `id` "Game Contoh"), at the same path in every Lang. Each Lang other than `en` is the lazy group `lang-<code>` in `nibi.yml`, loaded through `boot.langArt` ("Text art by language" in [assets.md](node_modules/@zp/nibble-build/docs/assets.md)). When the game's name (`GAME_TITLE`) changes, render every one again with the new name. [`scripts/render-wordmark.swift`](scripts/render-wordmark.swift) renders them on macOS (CoreText) in the kit's fonts: Baloo, which has the Vietnamese marks, and KitThai for Thai; it fails on a missing glyph. From the game folder:

```sh
fonts=node_modules/@zp/nibble/assets/fonts
mkdir -p res/i18n/{en,vi,pt,th,id}/title
swift scripts/render-wordmark.swift $fonts/Baloo-Regular.ttf 'Xiangqi Quest' res/i18n/en/title/wordmark.png
swift scripts/render-wordmark.swift $fonts/Baloo-Regular.ttf 'Game Mẫu' res/i18n/vi/title/wordmark.png
swift scripts/render-wordmark.swift $fonts/Baloo-Regular.ttf 'Jogo Modelo' res/i18n/pt/title/wordmark.png
swift scripts/render-wordmark.swift $fonts/KitThai-Medium.ttf 'เกมตัวอย่าง' res/i18n/th/title/wordmark.png
swift scripts/render-wordmark.swift $fonts/Baloo-Regular.ttf 'Game Contoh' res/i18n/id/title/wordmark.png
```
