# Apps

## Macro Kitchen (`macro-kitchen/`)
A free iPhone/iPad web app for ingredients (macros per gram), recipes with nested sub-recipes, meal planning against macro goals, grocery lists, unit conversion and nutrition-label scanning. Data stays on the device; it works offline once installed.

Install: open the GitHub Pages link in Safari → Share → **Add to Home Screen**.

Editing: change `macro-kitchen/source/src/app.html`, then run `python3 macro-kitchen/source/build.py` to rebuild `macro-kitchen/index.html` (the label reader, tesseract.js, Apache-2.0, is embedded so scanning works offline).

## Nutrigotchi (`nutrigotchi/`)
A Tamagotchi-style take on macro tracking. Log ingredients, recipes, outings and quick adds against daily goals, and a pixel creature (eight original species) grows, gets sick or dies based on each day's score. Adults pick a career from your eating habits and lay three eggs: choose one for the next generation and set new goals. Choose a color scheme and shell pattern in Settings. It can import ingredients, recipes and outings from a Macro Kitchen backup without changing Macro Kitchen. Works offline once installed.

Install: open the GitHub Pages link in Safari → Share → **Add to Home Screen**.

Editing: change the files in `nutrigotchi/source/src/`, then run `python3 nutrigotchi/source/build.py` to rebuild `nutrigotchi/index.html`. The build also writes `nutrigotchi/sw.js` with a cache name taken from a hash of the page, so every release reaches installed phones. `make_icons.py` redraws the icons.

## Game Night (`game-night/`)
Thirty-seven picture, board, card, dice, word and puzzle games on one device: play solo, pass the phone or iPad around the table, or play against the computer. On an iPad the boards, cards and buttons grow to fill the screen, upright or sideways. Four looks to choose from in Settings, a rules button in every game, and search by common names. Switch between English, Spanish and Brazilian Portuguese in Settings. Works offline once installed.

Install: open the GitHub Pages link in Safari → Share → **Add to Home Screen**.

Editing: the app is built from separate source files into `game-night/index.html`. `words.txt`, `words-es.txt` and `words-pt.txt` are the English, Spanish and Portuguese word lists used by the word games (the Portuguese list comes from the VERO dictionary, MPL); `sw.js` caches everything for offline play (its cache name changes with each build, so phones pick up updates the next time they open the app online).

## Trace (`trace/`)
Shows the rear camera full screen with a chosen image on top (50% opacity by default) so you can trace it onto paper. Drag, pinch and twist to place the image, Lock to hold it still, plus mirror, black-and-white, flashlight and keep-screen-awake. The chosen image stays on the device.

Install: open the GitHub Pages link in Safari → Share → **Add to Home Screen**.

Editing: everything is in `trace/index.html`; bump the cache name in `trace/sw.js` when you change it.
