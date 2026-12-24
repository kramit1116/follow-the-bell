# Design: Follow the Bell

Hindi name **घुंघरू के पीछे**.

## Who it is for

**A student of nineteen in Patna who is blind.** Friends pass a phone round and laugh at a game; when it reaches this hand it is a sheet of glass. This game should be the one *they* hand over, and the friends should be the slower ones for once.

**And someone who sees**, in bed, light off, headphones on, eyes tired of screens. They play the same game with the same information, and nobody has told them it is "for the blind".

Equal terms is a rule, not a kindness: **nothing on the screen may tell more than the ears get**, and no control may need sight, two hands, speed or a held finger.

## As built

Six chapters, not seven: chapter 4, the roofs and the kinds of rain, was cut (see Risks). There is no "drag to turn" or
turning with the phone, no lightning, frogs, generator or thunder, and no settings page: the check by ear and the first
screen hold the choices. The sections below are the design as first written. Changed after review:

- **Length** is about 15 minutes, not 40 (the bot's own times come to under 12; a person will be slower).
- **The check by ear** asks three times, on both sides, and says whether each press was taken.
- **Help** is one rule in every chapter: after about 40 seconds without coming nearer, she says which way, as you are
  facing. In the lane she also giggles her bells from the right opening, and a wrong yard answers back.
- **Walls** are far stronger than nature: a sharp answer 70 to 160 ms after the clap from a wall, a low, long, hollow one
  from an opening.
- **After the second review:** your own clap has a body, so that it is clearly the first of the two sounds. She says in the first minutes who you are ("You never need the light"). The openings move from night to night, and she names the ground only the first time. The first stop is met with "Shh. Listen." and an extra thinning of the rain. Turning stays at 30 degrees: instead she steps onto the line of someone walking nearly at her. The village has a tin gutter, frogs that fall silent, a far wedding. The night ends with rain on your own roof, a breath, one bell, and ten seconds of nothing to press.
- **After the final review:** no two footfalls are the same recording (left and right differ, each a shade higher or lower, softer or firmer). By light the last minute is drawn too: the fan and the radio's notes and the lane's voices in the lamplight, the dark after the click, rain on the roof, a breath, and her bell. The cheer is as loud as the walk that leads to it. The picture is as sharp as the screen, up to twice.
- **The rise limit** (12 dB in a tenth of a second) holds for anything that ends louder than −24 dBFS. Out of the thinned
  rain even a soft bell is a larger step than that, and it cannot startle.
- **The bridge** has planks underfoot and a rail that stops the feet.

## The moment

Rain. A river on your left, a dog far behind. You have lost your sister. You walk, and hear only rain and your own feet. You stop. The rain seems to thin, and there, very faint, on the right: her anklet. You turn. Now it is in the middle.

## What the prototype showed

A prototype (in the history at `a0d10b3`): a page to try, and a bot that was given nothing but the two ear signals. No person has heard it; I have only measured it and looked at it.

| 16 random starts, the bell 14 to 24 m away | Found |
|---|---|
| two ears, standing still to listen | 16 |
| the same, with our own simple head instead of the browser's | 16 |
| two ears, never standing still | 15 |
| **control:** the bell is silent | 1, by wandering into it |
| one ear or a phone's speaker, nothing done for it | 8 |
| one ear, and facing a thing makes it louder | 13 |

- **What fails is hearing, not direction.** In the first version the bot was lost in 8 of 20 runs. In every one I looked at, the bell was under the rain; once it could be heard at all, the way was right. So the game's first rule is a sound rule:
  **stand still and the world opens.** The rain thins to 0.4 over three seconds and your own steps stop. Walk, and it closes again. In the picture below the bell is plain for the first 13 seconds and drowned as soon as the feet move. That is the brief's "stand still and
  listen", as something you discover with your body.

  ![Spectrum of 34 seconds: three strokes of the bell stand clear of the thinned rain in the ear on her side; from 14 seconds on, walking, they are covered, until the last steps bring them out again](the-moment.jpg)

- **Front and back** sound alike with any head that was not measured on you (this is well known; one [study of audio games](https://repository.tudelft.nl/file/File_9ccc1677-d20b-4eba-873b-1ddeeba6a01f), read only through a search result, found that turning the head resolves it).
  Two cures, both in the prototype: things behind you are duller by up to 9 dB above 3 kHz, and one turn always settles it. The bot does just that. Chapter 1 must teach it.
- Turns of 30° are right for the thumb but coarse for walking: from 22 m, walking on the nearest of twelve headings passes her 3.6 m away. So **she comes to meet you from 4 m**, and a dragged finger or the turned phone turns smoothly.
- A clap gives back the side and the order of distance of a wall (2, 3, 6 m; six of six right). The bot reads it from the *difference* between the ears. If a human cannot, make the echo stronger than nature; the levels are ours to choose.
- Making noise and bells afresh each time was the dearest thing. Make each once and share it.
- The last bell reaches −1.2 dBFS. Too loud: see the limits below.

## The story

Your little sister **बिन्नी** (Binni, seven) danced at school tonight and will not take off her ghungroo. You are walking her home. The rain comes, and the power goes in the whole village.

> बिन्नी: "कुछ नहीं दिख रहा!" · "I can't see a thing!"
> You are blind, and she knows it: "तुम्हें तो रास्ता याद है।" · "You know the way."

It is said in the first minute, simply, and never made a surprise or a lesson. Tonight everyone is in the dark and you are the one who is good at it. She calls you **कानू** (from कान, ear), so that no line has to know whether the player is a brother or a sister. No Hindi line may give the player a gender.

Nobody is in danger, there is no enemy, and no one drowns. The river is heard, never fallen into: at its edge the ground goes soft and splashes, and your feet stop by themselves.

| # | Chapter | You learn | Then it asks | Minutes |
|---|---|---|---|---|
| 1 | **बत्ती गई** The light goes | left, right, ahead, behind; a turn tells which | from the school verandah to the gate, by a dripping tap and Binni's bell | 4 |
| 2 | **पैरों तले** Underfoot | the ground: brick, mud, wet grass, gravel | keep to the brick path; she walks behind you, so listen that she is still there | 5 |
| 3 | **दीवारें** Walls | clap, and walls answer; a gap does not | the lane: find the third opening | 6 |
| 4 | **छतें** Under things | rain on tin, on leaves, on water, on earth | cross the bazaar from roof to roof, by the sound of each | 6 |
| 5 | **नदी** The river | the river is a line: keep it on one side | a goat bolts, she runs after it, and you have lost her. **The moment** | 7 |
| 6 | **पुल** The bridge | being led | the water roars and your ears are no use here. She has the lightning and sees in flashes. She goes ahead, ringing; you follow | 7 |
| 7 | **घर** Home | nothing new | everything together, then home | 5 |

**The end.** You reach the door. The power comes back: a fan starts, a radio wakes in the middle of its tune, the whole lane cheers. Binni, half asleep: "बत्ती बंद कर दो न।" · "Turn the light off, please." A click. Rain on the roof, and her bell once, as she turns over. The screen stays black.

Chapter 6 is the heart of the story: leading and being led are the same love. It must come after the player has been the strong one for half an hour.

**Getting lost** costs nothing. After about 40 seconds without coming nearer, the rain takes a breath and she rings twice. After two minutes she comes part of the way, grumbling. There is no failure, no score and no clock.

## Playing

Everything is a real button, so a screen reader, a keyboard and a thumb all do the same thing. The whole screen is four areas; you find them by the corners, without looking.

| Area | Does | Keys |
|---|---|---|
| upper left, upper right | turn 30° | ← → |
| middle, full width | walk; press again to stop | ↑ or Space |
| lower, full width | **clap**: walls answer, and so does Binni if she is in hearing | ↓ or C |
| a narrow strip at the top | say it again, pause, settings | Esc |

- **Presses only.** With a screen reader on, a page gets no raw touches, only clicks ([W3C notes](https://www.w3.org/2016/03/17-mobile-a11y-minutes.html)). So nothing is held, swiped or timed. Dragging and **turning with the phone in your hand** are extras, offered later in Settings.
- Each turn makes a small shuffle of the feet. A walk that meets a wall stops with a hand on it: brick, tin, wood, hedge.
- Nothing depends on speed, so Bluetooth delay does not matter.

**The first screen** is ordinary large text and two buttons: "Begin" and "Begin, I use a screen reader". With the second, lines go to a live region only; with the first, the device's voice speaks them. Never both. Then a short check by ear: "On which side is the bell?" It finds swapped
headphones, a speaker, and one-sided hearing without asking a private question. Wrong twice: "Turn your headphones round, or play with one ear", which switches on *facing makes it louder*.

**Older ears.** The anklet lives between 3 and 7 kHz, just where hearing goes first. The same check offers a **deeper bell** (about 900 to 2000 Hz). The bot must finish the game with it too.

**Words** are few: at most 12 in a line and about 80 lines in all, one strings file, Hindi and English. While someone speaks, the world drops by 10 dB, and *no sound that matters is played under speech*. No voice on the phone? Then the first screen says so, and lines appear as large text.

## Sound as light

For people who are deaf or hard of hearing, and off unless asked. You are a small still point in the lower middle of a black screen; each sound is light at its bearing around you, as strong as it would be *at the ear*, after rain, distance and walls.

- **Bell:** three small rings that open and close, brass. **River:** a long slow ribbon, deep green. **Dog:** two short wedges. **Clap:** a circle runs outwards and shows a bright stroke where a wall sends it back. **Rain:** fine grain over everything, and it is the same grain that hides the bell; it thins when you stand still.
- **Steps:** a mark under you, a different texture for each ground, with a different short vibration.
- Shape tells what a thing is and colour only helps. Behind you is dimmer and blurred, as it is duller for the ear.
- It is drawn from the same list of "what reaches the head" as the sound, and may never show a thing that is masked. A test compares the two.
- No flashing: lightning is a slow glow, at most one in two seconds.

## Look and sound

Almost nothing to look at, so what there is must be right. Black `#000`; words in warm lamp colour `#e9d8b0`; one line of brass `#d99a3c` for focus; the areas are divided by hairlines you can barely see. Type: **Baloo 2** (OFL, Devanagari and Latin), large. No logo, no pictures, no title art.

The sound of the place: a hand pump, a tin gutter, frogs that stop when you come near, a generator far off behind a wedding tent, bangles, wet slippers. Everything made in code. One tune only, on the radio at the end, and it is ours.

**So that nothing can hurt**, measured on the rendered game: each chapter near −24 LUFS; never above −16 LUFS over 0.4 s; true peak −6 dBFS; nothing rises more than 12 dB in a tenth of a second; thunder rolls in over at least 0.4 s and is never a surprise. We cannot know how loud a phone is set, so the first screen says: start low.

## How it is built

- TypeScript, Vite, no framework, no library for sound. An installable web app that works offline. An Android package is optional, at the end, in CI.
- `src/core/` has no sound and no screen: the map of each chapter as data (grounds, roofs, walls, things, triggers), one pure `step(state, action, dt)`, and **`reaches(state)`**: the list of what gets to the head, with bearing, distance, dullness and level. Sound, light and tests all read this one list.
- `src/sound/` turns the list into Web Audio: the browser's HRTF panner for at most 8 things at once, our dulling behind, beds for rain and river, first reflections for claps and steps. It must run in an `OfflineAudioContext` too: that is how the bot hears. If 8 panners are too much for an old
  phone, the simple head in the prototype costs much less and did as well.
- `src/light/`: canvas. `src/strings.ts`. The place in the story is kept on the device after each checkpoint.
- The screen is kept awake (it is black). When the page is hidden everything falls silent and pauses.

## Where I leave the brief

"Rain that is louder under trees than under a tin roof": tin really does drum. So we keep what is true and use it: under tin the roof rings close above you and the open rain draws back like a curtain; under a tree few, heavy drops fall near you and go on after the rain has stopped.

## Choices not taken

- **A twist that the hero was blind all along**: it turns a person into a surprise. **Monsters**, the habit of audio games: fear is cheap in the dark. **A compass or a beep that points the way**: then you follow the beep and stop listening.
- **Recorded sound**, even CC0: a mixture of rooms and microphones; made sound can answer every step. **Recorded voices**: no new languages, and much larger.
- **Swipes to turn, hold to walk**: both fail under a screen reader.
- **Godot**: its web build is large, and screen reader support in a page is free only with real HTML.

## Risks

| Risk | What we do |
|---|---|
| It measures well and sounds bad | the weakest point here. First question in `for-people.md`; every level and colour of sound in one file, so an evening with headphones can retune it |
| Bots hear what people do not | the bell must be at least 6 dB clear of the rain in its band when you stand still and face it, not the 2 dB a bot can use |
| A screen reader talks over the world | few words, labels that never change, nothing important under speech; to be tried with real TalkBack by a person |
| Children go out at night to a river | the way home is an ordinary walked path with a wide bridge; nobody is praised for risk |
| The blind hero is written by someone who is not blind | say so in the README, and ask blind players first: words, controls, story |
| 40 minutes of thin content | the seven chapters teach seven different things. If one is not finished with care, cut chapter 4, not the polish |

## Milestones

1. **The moment.** Chapter 5 from the core, with its sounds, the four areas, both languages, screen reader path. *Check:* the bot finds her from 24 random starts, at least 23, by the rendered stereo only; with the bell silent, at most 3; clearness of the bell as in Risks; the loudness limits; the whole chapter by keyboard, and by
   clicks alone; pictures at 390, 820 and 1440 px.
2. **Ears first.** Chapters 1 and 2, the check by ear, one ear, the deeper bell. *Check:* the bot tells the four grounds apart from sound alone, 95 of 100; finishes both chapters in each hearing mode, in the one-ear mode from a mono mix.
3. **Walls and roofs.** Chapters 3 and 4. *Check:* from claps alone the bot names side and opening, 19 of 20; the four kinds of rain, 95 of 100.
4. **Being led, and home.** Chapters 6 and 7 and the ending. *Check:* the bot plays all seven chapters from start to end; simulated time 30 to 50 minutes at the pace of a slow listener; nobody can be shut in: a random walker for an hour in each chapter, and every place has a way on.
5. **Sound as light.** *Check:* a second bot that sees only the canvas finishes every chapter; nothing masked is ever drawn; no flash above three in a second; reduced motion.
6. **Finished.** Offline, size (aim under 400 KB), cost of the sound on a processor slowed four times, axe, 200% text, then "Done means" in RULES.md. Remove `prototype/`.

`docs/for-people.md` should ask, of blind players first: where was she, when you first heard her? Did you ever feel lost *and annoyed*? Did your screen reader get in the way? Was anything too loud? Is Binni a child, or a voice in a machine? Is any line about blindness wrong?
