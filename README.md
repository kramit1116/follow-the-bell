# घुंघरू के पीछे · Follow the Bell

A game with no picture. A monsoon night, the power is out, and your little sister has run after a goat. Put on
headphones, stand still, and find her by the bells on her ankle.

**Play it: https://follow-the-bell.vercel.app**

For blind and sighted players on the same terms: nothing on the screen tells more than the ears get.

Six short chapters, about a quarter of an hour, one night: the power goes out; you walk your sister home by a tap, by the ground under your feet,
by claps off a wall; you lose her by the river and find her; she leads you over the bridge; you get home.
Hindi and English. A web page: no account, no tracking, nothing sent anywhere, works with no network after one visit.

For those who cannot hear it there is a second way in, **Play by seeing sound as light**:

![A black screen with her bell as bright brass rings on the right, the river as one green ribbon on the left and two frogs](docs/pictures/light.png)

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

**Stand still and the rain thins.** That is how you listen. After your own clap, a wall sends back a sharp *tak* and an opening a low,
empty *hoom*. Whoever is getting nowhere is told which way, after about 40 seconds. Once you have been home, any part can be opened by itself.

## How it works

`src/core/` is the night with no sound and no screen: where everything is, and one pure step forward in time.
`src/sound/` makes every sound in code, with the browser's model of a head. `src/light/` draws the same list of sounds
as light. There are no recordings and no pictures of the village.

`npm run check` runs lint, types, the rules of every chapter and the real page in a headless browser. `npm run bot`,
`npm run light-bot`, `npm run loudness` and `npm run build && node tools/measure.mjs` write `results/`.

## Measured

| What | Value | From |
|---|---|---|
| A bot that hears only the two ear signals finishes all six chapters, without her having to come back for it | 24 of 24 nights each | `npm run bot`, `results/bot.json` |
| Chapters 1 and 5 with the deeper bell, and with one ear | 24 of 24 each | the same |
| The same with the anklet silenced, chapters 1, 5 and 6 | 0 of 24 each | the same |
| Brick, mud, grass and gravel named from the sound of a step in rain | 100 of 100 | the same |
| Anklet above the rain, standing still and facing her at 14 to 24 m | 7.2 to 11.8 dB | the same |
| A bot that sees only the light finishes all six chapters | 24 of 24 nights each | `npm run light-bot`, `results/light.json` |
| The same shown a black screen | 0 of 6 in every chapter | the same |
| Loudness, every chapter with both bells | −26.6 to −22.6 LUFS, never above −20.1 over 0.4 s (the cheering at the end: −20.4), peaks at most −6.6 dBFS (limit −6) | `npm run loudness`, `results/loudness.json` |
| Sharpest rise in a tenth of a second to anything louder than −24 dBFS | at most 9.4 dB (a soft first sound out of the thinned rain can be a larger step) | the same |
| The whole game, everything included | 136 KB (budget 400) | `results/weight.json` |
| Rendering 10 s of sound | about 0.7 to 1.1 s on the build machine | `results/cost.json` |

## Limits

- **Nobody has heard or played this yet.** A bot is not a person: it may pick out what an ear cannot, and the other way
  round. Whether it *feels* like a monsoon night is unknown.
- Not tried on a phone, nor with TalkBack or VoiceOver. How loud your phone is set cannot be known.
- The design's seventh chapter (roofs, and the four kinds of rain) was left out.
- The story's hero is blind and was not written by a blind person. Blind players' word on it matters more than ours.
