# घुंघरू के पीछे · Follow the Bell

A game with no picture. A monsoon night, the power is out, and your little sister has run after a goat. Put on
headphones, stand still, and find her by the bells on her ankle.

For blind and sighted players on the same terms: nothing on the screen tells more than the ears get.

Six short chapters, one night: the power goes out; you walk your sister home by a tap, by the ground under your feet,
by claps off a wall; you lose her by the river and find her; she leads you over the bridge; you get home.
Hindi and English. A web page: no account, no tracking, nothing sent anywhere, works with no network after one visit.

For those who cannot hear it there is a second way in, **Play by seeing sound as light**:

![Black screen: her bell as brass rings on the right, the river as green arcs on the left](docs/pictures/light.png)

## Run it

```
npm install && npm start
```

Then open http://localhost:4173. Needs Node 22. Put on headphones and start with the volume low.

The whole screen is four large places to press. Nothing is held, swiped or timed.

| | Place | Key |
|---|---|---|
| Turn | upper left, upper right | ← → |
| Walk, or stop | middle | ↑ or Space |
| Clap | bottom | ↓ or C |

**Stand still and the rain thins.** That is how you listen.

## How it works

`src/core/` is the night with no sound and no screen: where everything is, and one pure step forward in time.
`src/sound/` makes every sound in code, with the browser's model of a head. `src/light/` draws the same list of sounds
as light. There are no recordings and no pictures of the village.

`npm run check` runs lint, types, the rules of every chapter and the real page in a headless browser. `npm run bot`,
`npm run light-bot`, `node tools/loudness.mjs` and `npm run build && node tools/measure.mjs` write `results/`.

## Measured

| What | Value | From |
|---|---|---|
| A bot that hears only the two ear signals finishes all six chapters | 24 of 24 nights each | `npm run bot`, `results/bot.json` |
| Chapters 1 and 5 with the deeper bell, and with one ear | 24 of 24 each | the same |
| The same with the anklet silenced, chapters 1, 5 and 6 | 1, 0 and 0 of 24 | the same |
| Brick, mud, grass and gravel named from the sound of a step in rain | 100 of 100 | the same |
| Anklet above the rain, standing still and facing her at 14 to 24 m | 8.5 to 11.8 dB | the same |
| A bot that sees only the light finishes all six chapters | 24 of 24 nights each | `npm run light-bot`, `results/light.json` |
| The same shown a black screen | 0 of 6, except 2 of 6 by wandering in chapter 5 | the same |
| Loudness of chapter 5 | −24.6 LUFS, never above −18.7 over 0.4 s, peak −6.9 dBFS | `results/loudness.json` |
| The whole game, everything included | 123 KB (budget 400) | `results/weight.json` |
| Rendering 10 s of sound | under 1 s on the build machine | `results/cost.json` |

## Limits

- **Nobody has heard or played this yet.** A bot is not a person: it may pick out what an ear cannot, and the other way
  round. Whether it *feels* like a monsoon night is unknown.
- Not tried on a phone, nor with TalkBack or VoiceOver. How loud your phone is set cannot be known.
- The design's seventh chapter (roofs, and the four kinds of rain) was left out.
- The story's hero is blind and was not written by a blind person. Blind players' word on it matters more than ours.
