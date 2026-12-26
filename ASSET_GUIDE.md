# Asset guide

How to add or replace anything visual. The full list of files is in [docs/ASSET_INVENTORY.md](docs/ASSET_INVENTORY.md).

## The short version

1. Find the ID in the inventory, such as `cards/flood`.
2. Save the picture as `public/art/<ID>.webp` or `.png`: here, `public/art/cards/flood.webp`.
3. Look at it in the playground: `npm install` once, then `npm run dev`, then open http://localhost:5190/art.html.
4. Run `npm test` and `npm run art`. The first catches wrong names and settings, the second refreshes the inventory and warns about size and transparency.

No code changes are needed. Missing pictures get a stand-in, so files can arrive one at a time and in any order. A running game reloads when a file changes.

## Rules for every file

- **Names**: lower case, words joined with hyphens, exactly as in the inventory. Do not rename IDs: the game's code uses them.
- **Formats**: WebP for solid pictures, WebP or PNG for transparent ones, SVG for icons. Never keep the same ID in two formats.
- **Transparency** must be real. No white, green or checkered background, and no pale fringe around the edges.
- **No text, numbers, watermark or signature** in any picture except `ui/logo`.
- **Sizes** in the table are targets. If your tool cannot reach them, keep the shape and use the largest it offers. The inventory then lists the file as a prototype.
- **Weight**: aim for under 400 KB for a card, 700 KB for a character pose and 900 KB for a background. Every picture is also packed into the single-file build.

| Kind | Size | Transparent | Notes |
|---|---|---|---|
| Cards | 1024×1536 | No | One clear subject. `classic` shows a wide strip from the middle, `illustrated` shows nearly all of it. Keep the subject in the middle half, and the bottom fifth calm |
| Characters | 1024×1024 | Yes | Bosses are 1536×1024. Wide attack poses can use 1536×1024 for anyone |
| Scene layers | 2560×1600 | All but `background` | 16:10. The edges may be cropped by a few percent |
| Relics | 256×256 | Yes | One object, readable at 40 pixels |
| Icons | SVG, 24×24 view | Yes | See below |
| `ui/card-frame-*` | 1024×1412 | Yes | Drawn over the whole card, open in the middle |
| `ui/panel` | 1024×1024 | No | Tiles in every direction. Text sits on it, so keep it quiet |
| `ui/logo` | 1600×480 | Yes | Replaces the title text |
| Effect sheets | 512×512 per frame | Yes | See Effects |
| Overlays | 2560×1600 | Yes | Drawn over the whole battle for under a second |

## Characters

Files are `fighters/<id>/<pose>`. Poses are `idle`, `attack`, `hit`, `defence` and `death`. Only `idle` is a must. A missing pose uses the closest one: `hit` and `defence` stand in for each other, `death` uses `hit`, and everything ends at `idle`. The game adds the lunge, the recoil and the fade itself.

A playable hero has nine more, all optional:

| File | Shown | Without it |
|---|---|---|
| `attack-water`, `-fire`, `-ice`, `-lightning`, `-wind`, `-earth` | A card of that element that hits | `attack` |
| `attack-spend` | A card that spends the hero's meter, such as Haymaker with broken links | `attack` |
| `windup` | The build-up of the finisher, a bit more than half a second | `idle` |
| `attack-finisher` | The finisher's blow | `attack` |

`defence` is worth painting only for enemies that ever defend. In act 1 those are `barnacle-knight`, `shield-squire`, `drowned-page`, `drowned-duelist` and `glass-saint`.

**Drawing them**
- Full body with nothing cut off, and some room on every side.
- The soles of the feet are 4% above the bottom edge (about 40 of 1024 pixels), and the body's weight is centred left to right.
- Keep the same character size in every pose. The game scales each image by its height above the feet, so poses of the same height line up.
- Ren looks right, enemies look left. If one is drawn the other way, change `faces` and the game mirrors it.
- No shadow on the ground. The game draws one.

**Settings** are in `src/art/settings/fighters.json`. `default` applies to everyone, and each character lists only what differs. The playground changes and saves all of it.

| Setting | Meaning |
|---|---|
| `scale`, `x`, `y` | Size, and position in % of the battlefield (right and up) |
| `anchor` | The point in the picture that stands on the ground, as fractions from the top left |
| `faces` | Which way the picture looks |
| `shadow` | Width of the shadow, 0 for none |
| `points` | Where effects appear: `chest`, `head`, `weapon`, `feet`. Counted from the feet, where 1 is the height of the figure and `x` points at the opponent |
| `idle` | Breathing and swaying of a still picture |
| `poses` | Makes one pose larger or smaller, when its body was drawn at another size than in `idle` |
| `sheets` | Poses that are sprite sheets |
| `layers` | Parts that move on their own |

**Three ways to move**, cheapest first. They can be mixed.
1. *Still pictures.* The game adds breathing, swaying and the change of pose.
2. *Layers.* `fighters/ren/idle-hair` is a picture of only the hair, on exactly the same canvas as `idle`, with `idle` drawn without it. List it under `layers` with a pivot and a swing. Layers belong to one pose: `attack-hair` would be used in the attack.
3. *Sprite sheets.* Put equal frames in one image, and describe them: `"sheets": { "death": { "cols": 4, "rows": 2, "frames": 8, "fps": 12 } }`. `idle` repeats, the others stop on their last frame. The picture is then one cell size times columns and rows.

The prototype pictures of Ren and the Ash Heron have their own hand-made idle movement, tied to those exact images. It switches off by itself when they are replaced.

## Hero portraits

`public/art/portraits/<hero>.webp`, 1024×1536, painted to all four edges. The hero screen shows it twice: large on the left, fading into the dark on the right and at the bottom, and only the face in the small arch below. Without it, the fighting figure stands there.

- The middle of the face is 512 pixels from the left and 490 from the top, and the head about 430 tall. It is the same for every hero: `face` in `interface.json`.
- Keep the top left corner and the bottom quarter dark and calm. The heading, the buttons and the row of heroes lie on top.

## Event pictures

`public/art/events/<id>.webp`, 1024×1536, painted to all four edges. The picture fills the left side of the screen, the text stands on the right, and the scene behind goes dark. Without a picture, the event keeps the shared scene with its text in the middle.

- The game fades the right edge (from about 760 pixels) and the bottom (from about 1080) into the dark, and darkens the top 250 pixels a little for the health and gold.
- Keep the subject between 200 and 1200 pixels from the top. Never paint a hero in it: the player is the one looking.
- To see one, start a run with `npm run dev`, enter the first stop, then type this in the browser console: `app.go({ ...app.run, screen: { k: 'event', id: 'pier', done: null, gained: null } })`

## Lighthouse objects

`public/art/lighthouse/<id>.webp`, 512×512, transparent, one object without ground or shadow. The game shows it 80 to 115 pixels wide, grey and dark until the upgrade is bought, then in full colour with a warm glow. Until there is a picture, a simple symbol stands in (`icons/light-<id>`).

## Scenes

Files are `scenes/<id>/<layer>`. From back to front:

| Layer | Use |
|---|---|
| `background` | The full picture. The only must |
| `midground` | Nearer shapes, still behind the fighters |
| `atmosphere` | Mist, rain or light. Scrolls sideways forever by default, so its left and right edges must join |
| `foreground` | Shapes in front of the fighters and behind the health bars. Keep the middle clear |

`src/art/settings/scenes.json` holds the depth (movement with the pointer), drift, fading, blending and floating particles of each layer. A scene without a background borrows the Drowned Shore, with a colour wash in acts 2 and 3. The wash disappears when the scene has its own.

Where fighters stand is in `battlefield.json` and never depends on the picture. The ground line is 22.7% above the bottom of the battle area, which is the top 70% of the screen. In a 2560×1600 picture, feet stand about 870 pixels from the top, so draw floors with that in mind.

## Cards

A card is built from separate parts: picture, frame, element, cost, name, numbers, and rules. The illustrated layout prints only the rules its icons leave out, in at most three short lines. A layout puts them together.

- Layouts are in `src/ui/cardLayouts.ts`. Each is one short function.
- Their styles are in `src/ui/styles/cards.css`, one block per layout.
- `src/art/settings/interface.json` says which one the game uses.

To make a new layout, copy one, change both files, and compare it in the playground. A layout only receives ready-made values, so it cannot affect the rules. Keep the outer size (`--card-w`, `--card-h`), because hands, shops and rewards rely on it. Anything shown on hover must also appear for `.focus`, `.nav-on` and `.show-info`, or keyboard and controller players will never see it.

## Interface

| To change | Look in |
|---|---|
| Colours, typefaces, type sizes, spacing, speeds | `src/ui/styles/theme.css` |
| Cards | `src/ui/styles/cards.css` |
| Health bars, intents, reactions, hand, buttons | `src/ui/styles/battle.css`, markup in `src/ui/hud.ts` |
| Windows | `src/ui/styles/windows.css` |
| Title, map, merchant, rewards, Lighthouse | `src/ui/styles/screens.css`, markup in `src/ui/screens.ts` |

- Sizes are in `cqw`: 1cqw is 1% of the game's width. The game keeps a 16:10 shape and scales as a whole.
- **Icons** are in `public/art/icons/`. Use one `viewBox`, no scripts, links or outside files, and avoid `id`s. `currentColor` follows the text colour, so one icon can work everywhere. Add `data-final="true"` to the `<svg>` when an icon is finished, so the inventory counts it as done.
- **Pictures in styles**: any file in `public/art/ui/` is available as a variable. `ui/panel` is `var(--art-panel)`. A new one also needs a line in `src/art/manifest.ts`.
- **Fonts**: put the `.woff2` in `src/ui/fonts/`, declare it at the top of `theme.css` with `@font-face`, and name it in `--font-title` or `--font-plain`.
- Keep the `data-nav` attributes and the `.nav-on` style. They are how keyboard and controller players move.

## Effects

The battle announces what happens (a cue), and `src/art/settings/effects.json` says what it looks like. Rules never wait for an effect or read one.

Cues: `cast`, `impact` (an enemy is hit), `spent` (the blow of a card that spent the hero's meter, stronger the more it spent), `finisher`, `wound` (the hero is hit), `blocked` (Block takes a whole hit), `gainBlock`, `empower` (a card that neither hits nor blocks), `burn`, `reaction`, `freeze`, `heal`, `fall`, `rebirth`, `enrage`, `saved`. An element landing on the hero has no sheet of its own: the game shows a tint.

Each can have a `sheet`, `particles`, an `overlay`, `shake`, `stop` (hitstop), a `flash` with knockback, a `delay`, and a point to happen `at`. Pairs such as `[35, 80]` are for the weakest and strongest hit. Add `impact.fire` or `impact.flood` to change one element or one card.

- **Sheets** are `fx/<name>`, 6 frames of 512 pixels in 3 columns and 2 rows, so 1536×1024. Another layout works if `effects.json` says so. Draw them moving left to right, with the point of contact in the middle of each frame.
- **The high tide** is one picture, `fx/high-tide`, 1536×1024 and transparent, as wide as the screen. It rises until its top edge is 22% from the top of the battle area, stays a moment and sinks, all in about a second, behind the cards. Paint the crest between 100 and 250 pixels from the top, let it run off both sides, and keep the water below about half see-through so the fighters stay visible. Without it the game shows a wash of light. The playground has a button for it.
- A mixed reaction uses the cue `reaction.<name>`. In a sheet's name, `{element}` stands for the card's element: `hit-{element}`, `resonance-{element}`.
- `sparks`, `embers` and `motes` are sample particles. Nothing uses them yet.
- **Timing** is in `timing.json`, in milliseconds. A card is decided and saved before anything moves, so timings only change the feel. Keep `hit` (from playing a card to the impact) short: players wait for it hundreds of times.
- Players can turn on "Less motion". Sheets, particles, shake and overlays are then skipped, so never put information only in an effect.

## The playground

Development only, at http://localhost:5190/art.html. It is never part of the built game, and it does not touch saved runs.

| Tab | For |
|---|---|
| Characters | Poses, size, feet, facing, effect points (drag them), layers, sprite sheets |
| Environments | Depth, drift, fading, blending and particles per layer |
| Cards | Every card in every layout, at rest, pointed at, too expensive and selected |
| Effects | Any card or enemy attack, single cues, sheets, particles, timing |
| Battle | A real fight with the hero, enemies, scene, hand and card layout you choose |
| Inventory | Every asset with its picture, size and status |

The green buttons save to `src/art/settings/`. The other settings only last until the page reloads.
