# Prototype: one faint bell in the rain

- `python3 -m http.server` in this folder, then open the page with headphones on. Turn left, turn right, walk.
- `NODE_PATH=$(npm root -g) node bot.mjs`: the bot that hears only the rendered stereo; about 100 seconds; writes `results/bot.json`.
- `... node bot.mjs moment out.wav`: 34 seconds of the moment as a sound file.

What it showed is in `docs/design.md`. It is not the start of the real code.
