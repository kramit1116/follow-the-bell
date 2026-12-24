# घुंघरू के पीछे · Follow the Bell

A game with no picture. A monsoon night, the power is out, and your little sister has run after a goat. Put on
headphones, stand still, and find her by the bells on her ankle.

For blind and sighted players on the same terms: nothing on the screen tells more than the ears get.

**Unfinished.** One of the planned seven chapters is playable: the river, where you lose her and find her.

```
npm install && npm start      # http://localhost:4173, headphones on; needs Node 22
```

Four large places to press: turn left, turn right, walk or stop, clap. Keys: ← → ↑ ↓. Standing still thins the rain.

## Measured

| What | Value | From |
|---|---|---|
| A bot that hears only the two ear signals finds her | 24 of 24 | `npm run bot`, `results/bot.json` |
| The same with the deeper bell, and with one ear | 24 of 24 each | the same |
| With the anklet silenced | 0 of 24 | the same |
| Anklet above the rain, standing still and facing her at 14 to 24 m | 7.1 to 11.4 dB | the same |
| Loudness of a whole night | −24.7 LUFS, never above −18.9 over 0.4 s, peak −6.6 dBFS | `node tools/loudness.mjs` (needs ffmpeg), `results/loudness.json` |

A bot is not a person: **nobody has heard this game yet.** The phone's own loudness setting cannot be known.
