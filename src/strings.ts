// Every word, Hindi and English side by side. A missing language is a type error.
// Binni calls you Kaanu (from kaan, ear), so that no line has to know whether you are a brother or a sister.
export type Lang = 'hi' | 'en';
type Pair = { readonly hi: string; readonly en: string };
const t = (hi: string, en: string): Pair => ({ hi, en });

export const S = {
  title: t('घुंघरू के पीछे', 'Follow the Bell'),
  intro: t('इस खेल में देखने को कुछ नहीं। हेडफ़ोन लगाइए। आवाज़ धीमी से शुरू कीजिए।', 'There is nothing to look at. Put on headphones. Start with the volume low.'),
  begin: t('शुरू करें', 'Begin'),
  beginReader: t('शुरू करें, मैं स्क्रीन रीडर चलाता/चलाती हूँ', 'Begin, I use a screen reader'),
  otherLang: t('English', 'हिंदी'),
  which: t('घुंघरू किस तरफ़ बज रहा है?', 'On which side is the bell?'),
  left: t('बाईं ओर', 'Left'),
  right: t('दाईं ओर', 'Right'),
  again: t('फिर सुनाइए', 'Play it again'),
  deeper: t('भारी आवाज़ वाला घुंघरू', 'A deeper bell'),
  oneEar: t('हेडफ़ोन उलटकर देखिए, या एक कान से खेलिए।', 'Turn your headphones round, or play with one ear.'),
  oneEarPlay: t('एक कान से खेलें', 'Play with one ear'),
  turnLeft: t('बाईं ओर मुड़ें', 'Turn left'),
  turnRight: t('दाईं ओर मुड़ें', 'Turn right'),
  walk: t('चलें या रुकें', 'Walk or stop'),
  clap: t('ताली', 'Clap'),
  sayAgain: t('फिर बोलिए', 'Say it again'),
  pause: t('रोकें', 'Pause'),
  goOn: t('आगे चलें', 'Go on'),
  restart: t('इस रात को फिर से', 'This night again'),
  paused: t('खेल रुका है।', 'The night is waiting.'),
  c1: t('बत्ती गई', 'The light goes'),
  c2: t('पैरों तले', 'Underfoot'),
  c5: t('नदी', 'The river'),
  cont: t('आगे खेलें', 'Carry on'),
  nextPart: t('अगला हिस्सा', 'The next part'),
  fromStart: t('शुरू से', 'From the beginning'),
  endForNow: t('रात अभी बाक़ी है। बाक़ी हिस्से अभी बन रहे हैं।', 'The night goes on. The rest is still being made.'),
  lightStart: t('बिन्नी: कुछ नहीं दिख रहा! मैं नल के पास हूँ।', 'Binni: I cannot see a thing! I am by the tap.'),
  turnHint: t('बिन्नी: मुड़कर सुनो। सामने होऊँ तो बीच में बजूँगी।', 'Binni: Turn and listen. Ahead, I ring in the middle.'),
  toGate: t('बिन्नी: पकड़ लिया! अब फाटक तक, घुंघरू के पीछे!', 'Binni: You got me! Now to the gate, follow my bells!'),
  atGate: t('बिन्नी: तुम्हें तो रास्ता याद है!', 'Binni: You know the way!'),
  pathStart: t('बिन्नी: ईंट पर चलना, कानू। मैं पीछे हूँ।', 'Binni: Stay on the bricks, Kaanu. I am behind you.'),
  onGrass: t('बिन्नी: वह घास है! ईंट पर आओ।', 'Binni: That is grass! Come back to the bricks.'),
  onMud: t('बिन्नी: छप! कीचड़ है। ईंट पर आओ।', 'Binni: Squelch! That is mud. Back to the bricks.'),
  onGravel: t('बिन्नी: कंकड़! रास्ता बगल में है।', 'Binni: Gravel! The path is beside you.'),
  pathEnd: t('बिन्नी: गली आ गई। एक भी पैर नहीं भीगा!', 'Binni: There is the lane. You did it!'),
  riverStart: t('बिन्नी: कानू, नदी बाईं ओर रखना। चलो।', 'Binni: Kaanu, keep the river on your left. Walk.'),
  goat: t('बिन्नी: अरे, बकरी! रुक जा, बकरी!', 'Binni: Oh, the goat! Stop, goat!'),
  lost: t('बिन्नी? रुककर सुनो।', 'Binni? Stand still and listen.'),
  comingBack: t('बिन्नी: कानू? मैं इधर आ रही हूँ!', 'Binni: Kaanu? I am coming your way!'),
  heard: t('बिन्नी: कानू! मैं यहाँ हूँ!', 'Binni: Kaanu! Here I am!'),
  found: t('एक छोटा, भीगा हाथ आपका हाथ थाम लेता है।', 'A small wet hand takes yours.'),
  done1: t('फाटक पर पहुँच गए।', 'You reached the gate.'),
  done2: t('गली आ गई।', 'You reached the lane.'),
  done5: t('मिल गई।', 'You found her.'),
} as const;

export type Key = keyof typeof S;
export const say = (key: Key, lang: Lang): string => S[key][lang];
