# Icon set (#111)

The interface used system emoji, which look different on every phone and match nothing in the new art. Forty icons in the Blender art style replace them.

## How it works
- `scripts/icons/build_font.py` draws each icon as flat shapes, one shade and an ink outline, and writes one 16 KB colour font, `src/ui/icons.woff2`.
- Each icon sits on the emoji it replaces, and the font comes right after the text face in both font stacks. The game's text keeps its emoji, so buttons and canvas text change with no code of their own, and a device that cannot load the font shows the emoji.
- Tower and enemy icons follow their Blender models. Icons are 1.2x the text size, like Apple's emoji, so layouts hold.
- Sniper and Airstrike both used the target emoji. Sniper is now a rifle (🔭) and Airstrike a rocket (🚀); Vex keeps the target.
- The wave counter shows an enemy war flag instead of a sea wave.
- Plain signs (★ ✕ ✓ ▶ ⛶ ⏻) stay text because their button tints them.

`icons.test.js` fails if the game uses an emoji the font lacks. To add one: draw it in `build_font.py`, then rebuild.

## Approaches considered
- An image per icon: touches about 25 places in the code and needs its own fallback.
- Small pictures cut from the rendered sprites: too much detail at 14-20 px, and no answer for hearts, coins or abilities.
- **One colour font (picked)**.

## Browser support
Checked on the page in Chromium and WebKit, and in canvas text with a prototype font. Firefox supports this font format but was not tested.
