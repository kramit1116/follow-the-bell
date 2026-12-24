# घुंघरू के पीछे · Follow the Bell

A game with no picture. A monsoon night, the power is out, and your little sister has run after a goat. Put on
headphones, stand still, and find her by the bells on her ankle.

For blind and sighted players on the same terms: nothing on the screen tells more than the ears get.

**Unfinished.** Three of the planned seven chapters are playable: the light goes, underfoot (find the brick path by
the sound of your own feet) and the river, where you lose her and find her.

```
npm install && npm start      # http://localhost:4173, headphones on; needs Node 22
```

Four large places to press: turn left, turn right, walk or stop, clap. Keys: ← → ↑ ↓. Standing still thins the rain.

## Measured

| What | Value | From |
|---|---|---|
| A bot that hears only the two ear signals finishes chapters 1 and 5 | 24 of 24 nights each | `npm run bot`, `results/bot.json` |
| The same with the deeper bell, and with one ear | 24 of 24 each | the same |
| With the anklet silenced | 0 of 24 | the same |
| Brick, mud, grass and gravel named from the sound of a step in rain | 100 of 100 | the same |
| Chapter 2 walked by the feet alone | 24 of 24 | the same |
| Anklet above the rain, standing still and facing her at 14 to 24 m | 7.1 to 11.2 dB | the same |
| Loudness of chapter 5 | −24.5 LUFS, never above −18.7 over 0.4 s, peak −6.9 dBFS | `node tools/loudness.mjs` (needs ffmpeg), `results/loudness.json` |

A bot is not a person: **nobody has heard this game yet.** The phone's own loudness setting cannot be known.
