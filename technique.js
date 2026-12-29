import { GROUPS, groupOf } from './logic.js?v=18';

// How-to cards: a side-view stick-figure drawing (start -> finish) plus coaching cues.
// Poses are joint points in a 120-wide frame, ground at y=112: h head, s shoulder, p hip,
// k/f knee/foot, t toe, e/w elbow/wrist; k2/f2/e2/w2 are the far limbs, drawn faded.
// Front-view figures add sl/sr (shoulders) and full: true to draw both sides solid.

const P = {
  stand: { h: [61, 24], s: [60, 34], p: [60, 62], k: [60, 87], f: [60, 112] },
};
const arms = (e, w) => ({ e, w });
const plate = ([x, y], r = 10) => `<circle cx="${x}" cy="${y}" r="${r}" class="eq"/><circle cx="${x}" cy="${y}" r="2" class="eqd"/>`;
const db = ([x, y]) => `<rect x="${x - 8}" y="${y - 3}" width="16" height="7" rx="2" class="eqf"/>`;
const kb = ([x, y]) => `<path d="M${x - 4} ${y - 5} a4 4 0 0 1 8 0" class="eq"/><circle cx="${x}" cy="${y + 4}" r="7" class="eqf"/>`;
const cable = (w, to) => `<line x1="${w[0]}" y1="${w[1]}" x2="${to[0]}" y2="${to[1]}" class="cb"/><circle cx="${to[0]}" cy="${to[1]}" r="4" class="eqf"/>`;
const bench = '<rect x="20" y="84" width="62" height="5" rx="2" class="eqf"/><line x1="28" y1="89" x2="28" y2="112" class="eq"/><line x1="74" y1="89" x2="74" y2="112" class="eq"/>';
const bar = '<line x1="24" y1="0" x2="96" y2="0" class="eq" stroke-width="4"/>';

const hang = { h: [67, 22], s: [60, 28], e: [60, 14], w: [60, 0], p: [60, 56], k: [62, 80], f: [58, 102] };
const rowerRail = '<line x1="6" y1="106" x2="110" y2="106" class="eq"/><circle cx="102" cy="90" r="12" class="eq"/><line x1="88" y1="92" x2="88" y2="106" class="eq"/>';
const rowCatch = { p: [50, 100], s: [58, 72], h: [63, 63], k: [68, 82], f: [86, 100], e: [72, 78], w: [86, 82] };
const bike = { p: [54, 66], s: [72, 44], h: [79, 36], e: [80, 54], w: [88, 60], k: [72, 80], f: [64, 100], k2: [64, 86], f2: [58, 96] };
const bikeFrame = '<circle cx="30" cy="98" r="14" class="eq"/><circle cx="96" cy="98" r="14" class="eq"/><path d="M30 98 L56 70 L60 98 Z M56 70 L88 62 L96 98 M60 98 L88 62" class="eq"/>';

const FIGS = {
  squat: [['Start', { ...P.stand, ...arms([50, 44], [58, 34]) }, plate([57, 33])],
    ['Bottom', { h: [78, 63], s: [72, 71], p: [54, 92], k: [78, 95], f: [60, 112], e: [60, 76], w: [68, 70] }, plate([69, 70])]],
  hinge: [['Start', { ...P.stand, ...arms([61, 49], [62, 64]) }, plate([62, 66])],
    ['Bottom', { h: [77, 48], s: [68, 54], p: [44, 68], k: [63, 88], f: [60, 112], e: [68, 69], w: [68, 84] }, plate([68, 86])]],
  kbdl: [['Bottom', { h: [79, 58], s: [70, 64], p: [46, 80], k: [68, 94], f: [60, 112], e: [70, 80], w: [70, 95] }, kb([70, 99])],
    ['Top', { ...P.stand, ...arms([61, 49], [62, 64]) }, kb([62, 68])]],
  bench: [['Start', { h: [25, 75], s: [36, 79], p: [74, 79], k: [94, 88], f: [98, 112], e: [37, 64], w: [38, 49] }, bench + plate([38, 47])],
    ['Bottom', { h: [25, 75], s: [36, 79], p: [74, 79], k: [94, 88], f: [98, 112], e: [48, 84], w: [40, 72] }, bench + plate([40, 69])]],
  ohp: [['Start', { ...P.stand, ...arms([66, 46], [64, 33]) }, plate([63, 31])],
    ['Finish', { ...P.stand, ...arms([60, 19], [60, 4]) }, plate([60, 2])]],
  row: [['Start', { p: [40, 98], s: [48, 72], h: [53, 63], k: [62, 86], f: [84, 96], e: [60, 77], w: [74, 82] }, '<rect x="28" y="100" width="24" height="12" class="eqf"/><line x1="88" y1="84" x2="88" y2="106" class="eq"/>' + cable([74, 82], [112, 84])],
    ['Finish', { p: [40, 98], s: [40, 70], h: [41, 60], k: [62, 86], f: [84, 96], e: [28, 78], w: [42, 84] }, '<rect x="28" y="100" width="24" height="12" class="eqf"/><line x1="88" y1="84" x2="88" y2="106" class="eq"/>' + cable([42, 84], [112, 84])]],
  bentrow: [['Start', { h: [77, 48], s: [68, 54], p: [44, 68], k: [63, 88], f: [60, 112], e: [68, 69], w: [68, 84] }, plate([68, 86])],
    ['Finish', { h: [77, 48], s: [68, 54], p: [44, 68], k: [63, 88], f: [60, 112], e: [52, 58], w: [58, 70] }, plate([58, 72])]],
  pull: [['Start', hang, bar],
    ['Finish', { h: [65, -3], s: [58, 6], e: [68, 14], w: [60, 0], p: [56, 34], k: [60, 58], f: [56, 80] }, bar]],
  hang: [['Hold', hang, bar]],
  plank: [['Hold', { h: [20, 86], s: [30, 90], e: [30, 111], w: [46, 111], p: [66, 100], k: [84, 105], f: [102, 110] }, '']],
  pushup: [['Top', { h: [22, 79], s: [32, 83], e: [32, 97], w: [32, 111], p: [68, 96], k: [86, 103], f: [104, 110] }, ''],
    ['Bottom', { h: [24, 98], s: [34, 100], e: [46, 103], w: [32, 111], p: [70, 104], k: [87, 107], f: [104, 110] }, '']],
  carry: [['Walk tall', { h: [61, 24], s: [60, 34], p: [60, 62], k: [67, 86], f: [72, 111], k2: [54, 87], f2: [48, 111], e: [60, 49], w: [60, 64] }, db([60, 66]) + '<path d="M90 60 h18 m-6 -6 l6 6 l-6 6" class="cb"/>']],
  sled: [['Drive', { h: [80, 46], s: [72, 54], p: [46, 68], e: [82, 60], w: [92, 58], k: [60, 86], f: [64, 111], k2: [36, 90], f2: [22, 110] },
    '<line x1="94" y1="40" x2="94" y2="100" class="eq" stroke-width="4"/><rect x="88" y="100" width="30" height="8" rx="2" class="eqf"/>' + plate([106, 92], 8)]],
  facepull: [['Start', { ...P.stand, ...arms([74, 32], [88, 30]) }, cable([88, 30], [116, 26])],
    ['Finish', { ...P.stand, ...arms([49, 25], [67, 19]) }, cable([69, 21], [116, 26])]],
  rower: [['Catch', rowCatch, rowerRail + `<line x1="86" y1="82" x2="94" y2="88" class="cb"/>`],
    ['Finish', { p: [34, 100], s: [24, 73], h: [20, 63], k: [59, 100], f: [84, 100], e: [16, 84], w: [30, 86] }, rowerRail + `<line x1="30" y1="86" x2="94" y2="88" class="cb"/>`]],
  bike: [['Ride', bike, bikeFrame]],
  bikeorrow: [['Bike', bike, bikeFrame], ['Or rower', rowCatch, rowerRail + `<line x1="86" y1="82" x2="94" y2="88" class="cb"/>`]],
  run: [['Stride', { h: [65, 26], s: [62, 36], p: [58, 63], k: [72, 82], f: [70, 106], k2: [50, 86], f2: [34, 96], e: [68, 50], w: [78, 44], e2: [52, 48], w2: [46, 58] }, '']],
  lunge: [['Bottom', { h: [56, 42], s: [55, 52], p: [54, 80], k: [76, 86], f: [78, 111], k2: [40, 104], f2: [18, 108], e: [55, 67], w: [55, 82] }, db([55, 84])]],
  curl: [['Start', { ...P.stand, ...arms([60, 49], [60, 64]) }, db([60, 66])],
    ['Finish', { ...P.stand, ...arms([60, 49], [72, 38]) }, db([73, 37])]],
};

const TIPS = {
  squat: {
    do: ['Feet shoulder-width, toes turned out a little', 'Big breath in, brace your abs like you\u2019re about to get punched',
      'Sit your hips back and down, knees pushing out over your toes', 'Go to thighs about parallel, or as deep as your back stays flat',
      'Drive up through your whole foot; chest and hips rise together'],
    avoid: ['Knees caving in', 'Heels coming off the floor', 'Lower back rounding at the bottom'],
    breathe: 'Breathe in and brace at the top, hold it on the way down, breathe out past the hardest part.' },
  hinge: {
    do: ['Bar stays touching your legs the whole time', 'Soften your knees, then push your hips straight back',
      'Lower until you feel a stretch in your hamstrings, usually around mid-shin', 'Keep your back flat and your neck in line with it',
      'Squeeze your glutes to stand tall at the top'],
    avoid: ['Rounding your back to reach lower', 'Turning it into a squat by bending the knees a lot', 'Leaning back at the top'],
    breathe: 'Breathe in and brace before you lower, breathe out as you stand up.' },
  kbdl: {
    do: ['Bell between your feet, right under your hips', 'Push your hips back, flat back, grab the handle with both hands',
      'Pull your shoulders down and tighten your back before lifting', 'Push the floor away and squeeze your glutes at the top',
      'Hips go back first to lower it'],
    avoid: ['Squatting straight down to it', 'Rounding your back', 'Jerking it off the floor'],
    breathe: 'Breathe in and brace at the bottom, breathe out at the top.' },
  bench: {
    do: ['Eyes under the bar, feet flat on the floor', 'Squeeze your shoulder blades together and down into the bench',
      'Grip a bit wider than your shoulders, wrists straight over elbows', 'Lower to your lower chest with elbows about 45\u00b0 from your sides',
      'Press up and slightly back toward your face', 'Use the safety bars or a spotter when it gets heavy'],
    avoid: ['Elbows flared straight out to the sides', 'Bouncing the bar off your chest', 'Butt lifting off the bench'],
    breathe: 'Breathe in as you lower, hold briefly at the chest, breathe out as you press.' },
  ohp: {
    do: ['Grip just outside your shoulders, bar resting on the front of your shoulders', 'Squeeze your glutes and abs so your body is one solid piece',
      'Pull your chin back and press straight up past your face', 'Once the bar clears your head, push your head forward \u201cthrough the window\u201d',
      'Finish with the bar over the middle of your foot, arms locked'],
    avoid: ['Leaning back and arching your lower back', 'Pressing the bar out in front of you'],
    breathe: 'Breathe in and brace at the shoulders, breathe out at the top.' },
  row: {
    do: ['Sit tall with a slight bend in the knees', 'Start the pull by squeezing your shoulder blades back',
      'Drive your elbows back until the handle touches your belly', 'Pause and squeeze for a second', 'Let your arms straighten with control'],
    avoid: ['Rocking your body back and forth', 'Shrugging your shoulders up to your ears'],
    breathe: 'Breathe out as you pull, in as you let it go.',
    note: 'Cable machine shown. A dumbbell row, one hand on a bench, works the same muscles.' },
  bentrow: {
    do: ['Hinge to about 45\u00b0 with a flat back', 'Let the weight hang under your shoulders', 'Pull toward your belly button, elbows back',
      'Pause, then lower with control'],
    avoid: ['Jerking it up with your hips', 'Rounding your back'],
    breathe: 'Breathe out as you pull, in as you lower.' },
  pull: {
    do: ['Hands a bit wider than shoulders, palms facing away', 'Start from straight arms; pull your shoulders down away from your ears first',
      'Drive your elbows down toward your ribs until your chin clears the bar', 'Lower all the way down slowly, 2\u20133 seconds'],
    avoid: ['Swinging or kicking', 'Half reps that stop short of straight arms'],
    breathe: 'Breathe out as you pull up, in as you lower.' },
  hang: {
    do: ['Overhand grip, hands about shoulder-width', 'Arms straight, let your body hang still', 'Keep a little tension in your shoulders, don\u2019t fully sag',
      'Step down before your grip gives out'],
    avoid: ['Dropping off without control', 'Swinging'],
    breathe: 'Breathe normally the whole time.',
    note: 'Builds the grip and shoulders you need for your first pull-up and for carries.' },
  plank: {
    do: ['Elbows right under your shoulders, forearms flat', 'Squeeze your glutes and thighs', 'Tuck your hips slightly so your lower back is flat',
      'Straight line from head to heels; push the floor away'],
    avoid: ['Hips sagging toward the floor', 'Butt piked up in the air', 'Holding your breath'],
    breathe: 'Slow, steady breaths through your nose.' },
  pushup: {
    do: ['Hands a bit wider than shoulders, under your chest', 'Body in a straight plank, glutes squeezed',
      'Lower until your chest is about a fist from the floor, elbows about 45\u00b0', 'Push the floor away until your arms are straight',
      'If your form breaks, put your hands on a bench and finish the set'],
    avoid: ['Hips sagging', 'Elbows flared straight out', 'Half reps'],
    breathe: 'Breathe in on the way down, out as you push up.' },
  carry: {
    do: ['Pick the weights up like a deadlift: hips back, flat back', 'Stand tall, shoulders back and down, abs tight',
      'Short, quick steps; look straight ahead', 'Grip as hard as you can', 'Set them down with control when your grip starts to go'],
    avoid: ['Leaning to one side', 'Letting the weights swing', 'Shrugging your shoulders up'],
    breathe: 'Short, steady breaths; don\u2019t hold your breath for the whole trip.' },
  sled: {
    do: ['Hands high on the posts, arms almost straight', 'Lean forward about 45\u00b0 in a straight line from head to heel',
      'Drive with short, powerful steps on the balls of your feet', 'Keep your head neutral, eyes a few feet ahead'],
    avoid: ['Standing too upright', 'Long, reaching steps'],
    breathe: 'Breathe hard and steady; this one is supposed to be tough.',
    note: 'No sled, or shins hurting? The app swaps this for rower intervals.' },
  facepull: {
    do: ['Rope at about face height, thumbs pointing toward you', 'Pull the rope toward your face, splitting the ends apart',
      'Keep your elbows high, as high as your hands', 'Finish with your hands by your ears and squeeze the back of your shoulders'],
    avoid: ['Leaning back to move the weight', 'Going too heavy', 'Elbows dropping'],
    breathe: 'Breathe out as you pull, in as you return.',
    note: 'Keep it light. This keeps your shoulders healthy for all the pressing.' },
  rower: {
    do: ['Order on the way back: legs, then lean back, then arms', 'Order on the way forward: arms, then lean forward, then legs',
      'Most of the power comes from pushing with your legs', 'Pull the handle to your lower ribs, elbows close',
      'Set the damper to 3\u20135; higher is not better'],
    avoid: ['Pulling with your arms first', 'Hunching your back'],
    breathe: 'Breathe out on the drive, in on the way forward.' },
  bike: {
    do: ['Set the seat so your knee is slightly bent at the bottom of the pedal', 'Easy days: you can still talk in full sentences',
      'Hard intervals: 1 min hard (too hard to talk), 2 min easy', 'Low impact, so it\u2019s safe for your shins'],
    avoid: ['Seat so low your knees come up high', 'Bouncing in the saddle'],
    breathe: 'Easy days: breathe through your nose if you can. Hard rounds: breathe however you need.' },
  run: {
    do: ['Short, quick steps that land under your hips', 'Stand tall with relaxed shoulders and arms', 'Go at a pace you can talk at',
      'Walk breaks are part of the plan, not cheating'],
    avoid: ['Long strides landing on your heel out in front', 'Pushing through shin pain'],
    breathe: 'Relaxed, rhythmic breathing. If you can\u2019t talk, slow down.',
    note: 'Shin rule: stop if shin pain rises. The app locks running until you have 7 pain-free days.' },
  lunge: {
    do: ['Take a long enough step that your front shin stays close to vertical', 'Lower your back knee toward the floor, torso tall',
      'Push through your front heel to stand back up'],
    avoid: ['Front knee caving in', 'Leaning far forward'],
    breathe: 'Breathe in on the way down, out as you stand.' },
  curl: {
    do: ['Elbows pinned to your sides', 'Curl up without swinging', 'Squeeze at the top, lower slowly for 2\u20133 seconds'],
    avoid: ['Swinging your body', 'Elbows drifting forward'],
    breathe: 'Breathe out as you curl, in as you lower.' },
};
TIPS.bikeorrow = { do: [...TIPS.bike.do.slice(0, 3), 'Rower: legs, then body, then arms; reverse on the way back'], avoid: TIPS.bike.avoid, breathe: TIPS.bike.breathe };
TIPS.assisted = { ...TIPS.pull, note: 'Kneel or stand on the machine pad, or put a foot in a band. More assistance makes it easier. Once you hit every rep, the app suggests 5 lb less assistance.' };

// ---- the rest of the library ----
const W = { h: [61, 24], s: [60, 34], p: [60, 62], k: [67, 86], f: [72, 111], k2: [54, 87], f2: [48, 111] }; // walking
const go = '<path d="M90 60 h18 m-6 -6 l6 6 l-6 6" class="cb"/>', back = '<path d="M34 4 h-20 m6 -6 l-6 6 l6 6" class="cb"/>';
const pad = ([x, y]) => `<circle cx="${x}" cy="${y}" r="4" class="eqf"/>`;
const lying = { h: [14, 104], s: [24, 106], p: [52, 108] };
const FV = (e, w, e2, w2, o = {}) => ({ h: [60, 22], s: [60, 34], p: [60, 62], sl: [49, 36], sr: [71, 36], e, w, e2, w2, k: [54, 87], f: [52, 112], k2: [66, 87], f2: [68, 112], full: true, ...o });
const bent = { h: [60, 42], s: [60, 48], sl: [49, 49], sr: [71, 49], k: [54, 86], k2: [66, 86] };
const lowBench = (x, w) => `<rect x="${x}" y="82" width="${w}" height="5" rx="2" class="eqf"/><line x1="${x + 6}" y1="87" x2="${x + 6}" y2="112" class="eq"/><line x1="${x + w - 6}" y1="87" x2="${x + w - 6}" y2="112" class="eq"/>`;
const lieBench = { h: [25, 75], s: [36, 79], p: [74, 79], k: [94, 88], f: [98, 112] };
const dlStart = { h: [77, 55], s: [68, 62], p: [44, 80], k: [70, 92], f: [60, 112], e: [68, 78], w: [68, 93] };
const legPress = '<path d="M10 60 L40 100 L60 100 M44 100 V112" class="eq"/>';
const lpPlate = ([x, y]) => `<line x1="${x - 6}" y1="${y - 11}" x2="${x + 6}" y2="${y + 11}" class="eq" stroke-width="4"/>`;
const tire = '<rect x="84" y="98" width="34" height="14" rx="6" class="eq" stroke-width="4"/>';
const stance = { h: [68, 49], s: [62, 58], p: [50, 82], k: [66, 94], f: [56, 112], k2: [40, 96], f2: [34, 112] };
const dummy = '<g stroke="#8a8a94" stroke-width="6" stroke-linecap="round" fill="#8a8a94"><circle cx="72" cy="78" r="6"/><line x1="68" y1="88" x2="80" y2="106"/><line x1="80" y1="106" x2="114" y2="110"/></g>';

Object.assign(FIGS, {
  frontsquat: [['Start', { ...P.stand, ...arms([72, 42], [64, 34]) }, plate([66, 32])],
    ['Bottom', { h: [66, 57], s: [64, 67], p: [56, 94], k: [80, 96], f: [60, 112], e: [78, 62], w: [70, 58] }, plate([72, 56])]],
  goblet: [['Start', { ...P.stand, ...arms([70, 46], [66, 38]) }, kb([67, 38])],
    ['Bottom', { h: [66, 57], s: [64, 67], p: [56, 94], k: [80, 96], f: [60, 112], e: [76, 70], w: [72, 60] }, kb([73, 60])]],
  legpress: [['Bottom', { h: [18, 62], s: [24, 70], p: [42, 92], k: [52, 68], f: [74, 80], e: [34, 86], w: [46, 94] }, legPress + lpPlate([76, 80])],
    ['Push', { h: [18, 62], s: [24, 70], p: [42, 92], k: [64, 80], f: [86, 68], e: [34, 86], w: [46, 94] }, legPress + lpPlate([88, 68])]],
  wallsit: [['Hold', { h: [37, 46], s: [36, 56], p: [36, 84], k: [61, 84], f: [61, 112], e: [44, 68], w: [56, 74] }, '<line x1="30" y1="10" x2="30" y2="112" class="eq" stroke-width="4"/>']],
  stepup: [['Start', { h: [58, 28], s: [56, 38], p: [52, 66], k: [74, 64], f: [74, 86], k2: [50, 90], f2: [48, 112], e: [56, 53], w: [56, 68] }, '<rect x="62" y="86" width="42" height="26" class="eq"/>' + db([56, 70])],
    ['Top', { h: [75, 0], s: [74, 10], p: [74, 38], k: [74, 62], f: [74, 86], k2: [70, 62], f2: [60, 80], e: [74, 25], w: [74, 40] }, '<rect x="62" y="86" width="42" height="26" class="eq"/>' + db([74, 42])]],
  split: [['Bottom', { h: [58, 44], s: [57, 54], p: [56, 82], k: [78, 86], f: [80, 111], k2: [40, 100], f2: [22, 84], e: [57, 69], w: [57, 84] }, lowBench(2, 28) + db([57, 86])]],
  boxjump: [['Load', { h: [66, 58], s: [60, 66], p: [44, 88], k: [64, 96], f: [50, 112], e: [50, 74], w: [38, 82] }, '<rect x="72" y="80" width="34" height="32" class="eq"/>'],
    ['Land soft', { h: [95, 26], s: [90, 34], p: [80, 58], k: [100, 62], f: [86, 80], e: [100, 44], w: [112, 46] }, '<rect x="72" y="80" width="34" height="32" class="eq"/>']],
  legext: [['Start', { h: [42, 42], s: [40, 52], p: [46, 80], k: [70, 80], f: [72, 105], e: [44, 66], w: [52, 80] }, '<rect x="30" y="82" width="28" height="6" rx="2" class="eqf"/><path d="M32 48 L34 82 M44 88 V112" class="eq"/>' + pad([74, 105])],
    ['Finish', { h: [42, 42], s: [40, 52], p: [46, 80], k: [70, 80], f: [95, 78], e: [44, 66], w: [52, 80] }, '<rect x="30" y="82" width="28" height="6" rx="2" class="eqf"/><path d="M32 48 L34 82 M44 88 V112" class="eq"/>' + pad([95, 82])]],
  calf: [['Heels down', { h: [57, 14], s: [56, 24], p: [56, 52], k: [56, 77], f: [57, 103], t: [68, 98], e: [56, 39], w: [56, 54] }, '<rect x="62" y="98" width="40" height="14" class="eq"/>'],
    ['Up on toes', { h: [61, 0], s: [60, 10], p: [60, 38], k: [61, 63], f: [62, 88], t: [68, 98], e: [60, 25], w: [60, 40] }, '<rect x="62" y="98" width="40" height="14" class="eq"/>']],
  deadlift: [['Start', dlStart, plate([68, 100])], ['Top', { ...P.stand, ...arms([61, 49], [62, 64]) }, plate([62, 66])]],
  swing: [['Hike', { h: [79, 52], s: [70, 58], p: [46, 70], k: [62, 90], f: [60, 112], e: [62, 72], w: [54, 84] }, kb([52, 88])],
    ['Snap hips', { ...P.stand, ...arms([74, 36], [88, 38]) }, kb([94, 40])]],
  hipthrust: [['Bottom', { h: [28, 70], s: [34, 80], p: [46, 100], k: [72, 92], f: [88, 112], e: [40, 92], w: [48, 94] }, lowBench(6, 30) + plate([48, 92], 9)],
    ['Top', { h: [26, 72], s: [34, 80], p: [62, 80], k: [86, 86], f: [88, 112], e: [46, 78], w: [60, 74] }, lowBench(6, 30) + plate([62, 72], 9)]],
  bridge: [['Bottom', { ...lying, k: [72, 90], f: [80, 111], e: [38, 110], w: [52, 111] }, ''],
    ['Top', { ...lying, p: [50, 92], k: [74, 86], f: [80, 111], e: [38, 110], w: [52, 111] }, '']],
  backext: [['Bottom', { h: [54, 106], s: [56, 97], p: [60, 70], k: [78, 89], f: [96, 108], e: [64, 88], w: [58, 84] }, '<path d="M54 80 L74 112 M88 112 L98 102" class="eq"/><circle cx="58" cy="74" r="5" class="eqf"/>'],
    ['Top', { h: [33, 44], s: [40, 51], p: [60, 70], k: [78, 89], f: [96, 108], e: [50, 60], w: [42, 60] }, '<path d="M54 80 L74 112 M88 112 L98 102" class="eq"/><circle cx="58" cy="74" r="5" class="eqf"/>']],
  hamcurl: [['Start', { h: [14, 78], s: [26, 82], p: [56, 82], k: [80, 82], f: [104, 82], e: [30, 96], w: [22, 102] }, lowBench(14, 74).replace(/82/, '86') + pad([104, 77])],
    ['Finish', { h: [14, 78], s: [26, 82], p: [56, 82], k: [80, 82], f: [86, 58], e: [30, 96], w: [22, 102] }, lowBench(14, 74).replace(/82/, '86') + pad([91, 58])]],
  clean: [['Start', dlStart, plate([68, 100])],
    ['Catch', { h: [58, 46], s: [56, 56], p: [50, 84], k: [70, 90], f: [60, 112], e: [70, 52], w: [62, 46] }, plate([64, 44])]],
  goodmorning: [['Start', { ...P.stand, ...arms([50, 44], [58, 34]) }, plate([57, 33])],
    ['Bottom', { h: [82, 53], s: [72, 56], p: [46, 64], k: [63, 88], f: [60, 112], e: [62, 62], w: [69, 54] }, plate([70, 53])]],
  slrdl: [['Start', { ...P.stand, k2: [58, 87], f2: [54, 104], ...arms([61, 49], [62, 64]) }, db([62, 66])],
    ['Bottom', { h: [90, 58], s: [80, 60], p: [54, 64], k: [62, 88], f: [60, 112], k2: [30, 62], f2: [6, 60], e: [80, 75], w: [80, 90] }, db([80, 92])]],
  tire: [['Get under', { h: [64, 70], s: [56, 76], p: [34, 90], k: [56, 96], f: [40, 112], e: [62, 90], w: [68, 104] }, '<rect x="64" y="94" width="54" height="18" rx="7" class="eq" stroke-width="4"/>'],
    ['Drive & push', { h: [61, 31], s: [56, 40], p: [42, 64], k: [46, 88], f: [40, 112], k2: [30, 86], f2: [18, 110], e: [74, 46], w: [90, 44] }, '<rect x="84" y="30" width="18" height="82" rx="7" class="eq" stroke-width="4" transform="rotate(6 93 112)"/>']],
  dips: [['Top', { h: [63, 12], s: [60, 22], e: [60, 36], w: [60, 50], p: [58, 50], k: [60, 76], f: [44, 88] }, '<line x1="40" y1="52" x2="82" y2="52" class="eq" stroke-width="4"/><line x1="76" y1="52" x2="76" y2="112" class="eq"/>'],
    ['Bottom', { h: [70, 32], s: [64, 42], e: [50, 40], w: [60, 50], p: [56, 68], k: [58, 92], f: [42, 102] }, '<line x1="40" y1="52" x2="82" y2="52" class="eq" stroke-width="4"/><line x1="76" y1="52" x2="76" y2="112" class="eq"/>']],
  lateral: [['Start (front view)', FV([46, 50], [46, 64], [74, 50], [74, 64]), db([46, 66]) + db([74, 66])],
    ['Top', FV([35, 38], [21, 40], [85, 38], [99, 40]), db([21, 40]) + db([99, 40])]],
  pushdown: [['Start', { ...P.stand, ...arms([62, 49], [74, 40]) }, '<line x1="104" y1="-10" x2="104" y2="112" class="eq"/>' + cable([74, 40], [100, -6])],
    ['Finish', { ...P.stand, ...arms([62, 49], [66, 64]) }, '<line x1="104" y1="-10" x2="104" y2="112" class="eq"/>' + cable([66, 64], [100, -6])]],
  skull: [['Start', { ...lieBench, e: [37, 64], w: [38, 49] }, bench + plate([38, 47], 6)],
    ['Bottom', { ...lieBench, e: [38, 62], w: [24, 68] }, bench + plate([23, 66], 6)]],
  pulldown: [['Start', { h: [48, 54], s: [46, 64], p: [50, 92], k: [74, 90], f: [76, 112], e: [50, 50], w: [52, 36] },
    '<rect x="40" y="94" width="22" height="6" rx="2" class="eqf"/><line x1="50" y1="100" x2="50" y2="112" class="eq"/>' + pad([74, 82]) + '<line x1="30" y1="36" x2="74" y2="36" class="eq" stroke-width="4"/><line x1="52" y1="36" x2="52" y2="-14" class="cb"/>'],
    ['Finish', { h: [46, 54], s: [44, 64], p: [50, 92], k: [74, 90], f: [76, 112], e: [34, 74], w: [50, 62] },
    '<rect x="40" y="94" width="22" height="6" rx="2" class="eqf"/><line x1="50" y1="100" x2="50" y2="112" class="eq"/>' + pad([74, 82]) + '<line x1="28" y1="62" x2="72" y2="62" class="eq" stroke-width="4"/><line x1="50" y1="62" x2="52" y2="-14" class="cb"/>']],
  invrow: [['Start', { h: [52, 100], s: [60, 96], p: [88, 102], k: [100, 106], f: [112, 110], e: [60, 83], w: [60, 70] }, '<line x1="64" y1="70" x2="64" y2="112" class="eq"/><circle cx="60" cy="70" r="3" class="eqf"/>'],
    ['Finish', { h: [54, 74], s: [62, 78], p: [86, 92], k: [99, 101], f: [112, 110], e: [72, 66], w: [62, 70] }, '<line x1="64" y1="70" x2="64" y2="112" class="eq"/><circle cx="60" cy="70" r="3" class="eqf"/>']],
  rope: [['Climb', { h: [66, 30], s: [62, 40], e: [66, 26], w: [61, 12], e2: [56, 50], w2: [60, 40], p: [58, 68], k: [70, 84], f: [62, 100], k2: [66, 90], f2: [58, 104] }, '<line x1="60" y1="-14" x2="60" y2="112" class="eq"/>']],
  reardelt: [['Start (bent, front view)', FV([47, 63], [47, 77], [73, 63], [73, 77], bent), db([47, 79]) + db([73, 79])],
    ['Top', FV([35, 52], [21, 54], [85, 52], [99, 54], bent), db([21, 54]) + db([99, 54])]],
  legraise: [['Start', hang, bar], ['Top', { ...hang, k: [85, 58], f: [110, 60] }, bar]],
  kneeraise: [['Start', hang, bar], ['Top', { ...hang, k: [78, 44], f: [82, 68] }, bar]],
  pallof: [['Start', { ...P.stand, ...arms([64, 48], [70, 40]) }, '<line x1="6" y1="-10" x2="6" y2="112" class="eq"/>' + cable([70, 40], [6, 40])],
    ['Press & hold', { ...P.stand, ...arms([74, 38], [88, 38]) }, '<line x1="6" y1="-10" x2="6" y2="112" class="eq"/>' + cable([88, 38], [6, 40])]],
  abwheel: [['Start', { h: [80, 70], s: [70, 74], p: [46, 86], k: [40, 110], f: [20, 110], e: [72, 89], w: [74, 104] }, '<circle cx="74" cy="106" r="6" class="eq"/>'],
    ['Roll out', { h: [96, 98], s: [84, 100], p: [58, 98], k: [40, 110], f: [20, 110], e: [98, 102], w: [110, 104] }, '<circle cx="110" cy="106" r="6" class="eq"/>']],
  deadbug: [['Start', { ...lying, e: [25, 92], w: [26, 77], k: [54, 83], f: [78, 84] }, ''],
    ['Reach', { ...lying, e: [14, 94], w: [2, 86], k: [76, 104], f: [100, 106], e2: [25, 92], w2: [26, 77], k2: [54, 83], f2: [78, 84] }, '']],
  sideplank: [['Hold', { h: [22, 82], s: [30, 90], e: [30, 111], w: [46, 111], p: [66, 100], k: [84, 105], f: [102, 110], e2: [32, 75], w2: [34, 60], full: true }, '']],
  tgu: [['Lying', { ...lying, k: [70, 90], f: [80, 111], e: [24, 91], w: [24, 76] }, kb([24, 70])],
    ['Half kneel', { h: [57, 50], s: [56, 60], p: [54, 88], k: [78, 88], f: [80, 112], k2: [44, 111], f2: [24, 110], e: [57, 45], w: [58, 30] }, kb([58, 24])],
    ['Stand', { ...P.stand, ...arms([60, 19], [60, 4]) }, kb([60, -2])]],
  hollow: [['Hold', { h: [30, 94], s: [40, 100], p: [64, 108], k: [86, 102], f: [108, 96], e: [26, 96], w: [12, 92] }, '']],
  twist: [['Twist side to side', { h: [36, 74], s: [40, 84], p: [56, 108], k: [78, 90], f: [100, 96], e: [54, 92], w: [64, 86] }, plate([66, 86], 6) + '<path d="M54 64 q12 -10 24 0 m-5 -4 l5 4 l-6 2" class="cb"/>']],
  cablecrunch: [['Start', { h: [64, 48], s: [60, 58], p: [52, 86], k: [52, 110], f: [30, 110], e: [70, 62], w: [66, 48] }, cable([66, 48], [100, -6])],
    ['Crunch', { h: [84, 82], s: [76, 74], p: [52, 86], k: [52, 110], f: [30, 110], e: [82, 90], w: [88, 76] }, cable([88, 76], [100, -6])]],
  birddog: [['Start', { h: [22, 79], s: [30, 82], e: [30, 97], w: [30, 111], p: [66, 82], k: [66, 107], f: [90, 110] }, ''],
    ['Reach', { h: [22, 79], s: [30, 82], e: [16, 80], w: [2, 78], p: [66, 82], k: [90, 80], f: [114, 78], e2: [30, 97], w2: [30, 111], k2: [66, 107], f2: [90, 110] }, '']],
  situp: [['Start', { ...lying, k: [70, 88], f: [84, 111], e: [34, 98], w: [28, 102] }, ''],
    ['Top', { h: [44, 71], s: [42, 81], p: [52, 108], k: [70, 88], f: [84, 111], e: [52, 90], w: [46, 86] }, '']],
  sandbag: [['Hug & walk', { ...W, e: [74, 56], w: [78, 44] }, '<ellipse cx="70" cy="50" rx="12" ry="11" class="eqf"/>' + go]],
  rackcarry: [['Walk tall', { ...W, e: [72, 44], w: [64, 34] }, kb([66, 36]) + go]],
  ohcarry: [['Walk tall', { ...W, e: [60, 19], w: [60, 4] }, kb([60, -2]) + go]],
  pinch: [['Pinch & hold', { ...W, e: [60, 49], w: [60, 64] }, plate([60, 70], 8) + go]],
  wristroller: [['Roll it up', { ...P.stand, ...arms([74, 36], [88, 38]) }, '<line x1="82" y1="38" x2="96" y2="38" class="eq" stroke-width="4"/><line x1="89" y1="38" x2="89" y2="92" class="cb"/>' + plate([89, 98], 6)]],
  sleddrag: [['Walk backward', { h: [34, 38], s: [36, 48], p: [46, 74], k: [62, 90], f: [64, 112], k2: [34, 92], f2: [24, 112], e: [48, 60], w: [62, 64] },
    '<line x1="62" y1="64" x2="92" y2="102" class="cb"/><rect x="88" y="100" width="28" height="8" rx="2" class="eqf"/>' + plate([102, 92], 8) + back]],
  hose: [['Over the shoulder', { h: [74, 32], s: [68, 40], p: [56, 64], k: [70, 86], f: [74, 112], k2: [48, 88], f2: [36, 112], e: [74, 54], w: [72, 40] },
    '<path d="M72 40 Q 54 28 44 52 T 4 108" class="eq" stroke-width="5"/>' + go]],
  dummy: [['Walk backward', { h: [66, 52], s: [58, 58], p: [36, 70], k: [50, 90], f: [44, 112], k2: [30, 92], f2: [22, 112], e: [64, 72], w: [68, 84] }, dummy + back]],
  ropes: [['Arms up', { ...stance, e: [74, 62], w: [84, 56] }, '<path d="M84 56 q6 20 12 18 t10 20 t10 6" class="eq"/>'],
    ['Slam down', { ...stance, e: [72, 72], w: [82, 80] }, '<path d="M82 80 q6 -14 12 -6 t12 14 t10 -4" class="eq"/>']],
  sledge: [['Lift', { ...P.stand, f: [56, 112], ...arms([58, 18], [54, 6]) }, tire + '<line x1="54" y1="6" x2="36" y2="-4" class="eq" stroke-width="3"/><rect x="26" y="-10" width="12" height="10" rx="2" class="eqf"/>'],
    ['Strike', { h: [78, 48], s: [70, 54], p: [46, 68], k: [63, 88], f: [60, 112], e: [78, 68], w: [84, 82] }, tire + '<line x1="84" y1="82" x2="98" y2="94" class="eq" stroke-width="3"/><rect x="94" y="90" width="12" height="10" rx="2" class="eqf" transform="rotate(40 100 95)"/>']],
  burpee: [['Hands down', { h: [38, 66], s: [46, 72], p: [66, 92], k: [44, 96], f: [60, 112], e: [40, 92], w: [36, 111] }, ''],
    ['Plank', FIGS.pushup[0][1], ''],
    ['Jump', { h: [61, 14], s: [60, 24], p: [60, 52], k: [60, 77], f: [60, 100], e: [56, 10], w: [54, -4] }, '']],
  jumprope: [['Small hops', { h: [61, 22], s: [60, 32], p: [60, 60], k: [61, 84], f: [60, 106], e: [62, 47], w: [72, 58] }, '<path d="M72 58 C 96 70, 92 116, 60 114 C 28 112, 30 76, 50 62" class="cb"/>']],
  stairs: [['Step up', { h: [62, 14], s: [60, 24], p: [56, 52], k: [76, 56], f: [72, 80], k2: [56, 76], f2: [50, 96], e: [62, 39], w: [66, 52] },
    '<path d="M6 112 H40 V96 H62 V80 H84 V64 H116" class="eq"/><rect x="53" y="26" width="14" height="22" rx="3" class="eqf"/>']],
});

const T = (d, a, b, note) => ({ do: d, avoid: a, breathe: b, ...(note ? { note } : {}) });
const OUT = 'Breathe out on the hard part, in on the easy part.';
Object.assign(TIPS, {
  frontsquat: T(['Bar rests on the front of your shoulders, elbows up high', 'Fingertips under the bar are enough; you don\u2019t need a full grip',
    'Sit straight down, staying more upright than a back squat', 'Keep your elbows up the whole way so the bar doesn\u2019t roll forward'],
    ['Elbows dropping', 'Rounding your upper back'], TIPS.squat.breathe),
  goblet: T(['Hold the weight at your chest, elbows pointing down', 'Sit down between your knees, chest tall', 'Elbows brush the inside of your knees at the bottom',
    'Drive up through your whole foot'], ['Heels lifting', 'Letting the weight pull you forward'], TIPS.squat.breathe, 'A great squat to learn with, and easy on the back.'),
  legpress: T(['Feet shoulder-width in the middle of the platform', 'Lower until your knees are around 90\u00b0, lower back stays on the pad',
    'Push through your whole foot', 'Stop just short of locking your knees'], ['Lower back peeling off the seat', 'Snapping your knees straight'], OUT),
  wallsit: T(['Back flat on the wall, slide down until thighs are about parallel', 'Knees over ankles, not past your toes', 'Hands off your thighs'],
    ['Resting your hands on your legs', 'Knees caving in'], 'Steady breathing; don\u2019t hold it.'),
  stepup: T(['Whole front foot on the box', 'Drive up through the front heel; the back leg barely helps', 'Stand fully tall on top', 'Step down slowly with the same leg'],
    ['Pushing off the back foot', 'Front knee caving in'], OUT, 'Very close to what the stair climb in the test asks of your legs.'),
  split: T(['Top of your back foot on a bench behind you', 'Front foot far enough out that your front shin stays fairly upright', 'Lower straight down until your back knee nearly touches',
    'Push through your front heel'], ['Front knee caving in', 'Bouncing off the bottom'], TIPS.lunge.breathe),
  boxjump: T(['Start with a low box; height comes later', 'Swing your arms back, then up as you jump', 'Land softly on the whole foot in a quarter squat',
    'Step down, don\u2019t jump down'], ['Landing with straight, stiff legs', 'Jumping back down off the box'], 'Breathe out as you jump.',
    'Hard on shins: skip until your shins are pain-free.'),
  legext: T(['Line your knee up with the machine\u2019s pivot', 'Pad sits just above your ankle', 'Straighten your legs, squeeze your thighs for a second', 'Lower slowly'],
    ['Swinging the weight up', 'Dropping it fast'], OUT),
  calf: T(['Balls of your feet on the edge of a step', 'Let your heels drop for a full stretch', 'Rise as high as you can and pause', 'Lower slowly, 2\u20133 seconds'],
    ['Bouncing', 'Half reps'], OUT, 'Strong calves help protect your shins. Go easy while they hurt.'),
  deadlift: T(['Bar over the middle of your foot, about an inch from your shins', 'Hips back, grab the bar, shins touch it', 'Flat back, chest up, pull the slack out of the bar',
    'Push the floor away; the bar slides up your legs', 'Stand tall, then lower it the same way'],
    ['Rounding your back', 'Hips shooting up first', 'Bar drifting away from your legs'], TIPS.hinge.breathe),
  swing: T(['Hike the bell back between your legs like a football snap', 'Snap your hips forward hard; your arms just guide it',
    'Bell floats to chest height, body straight like a plank', 'Let it fall back and hinge again'],
    ['Squatting instead of hinging', 'Lifting it with your arms', 'Leaning back at the top'], 'Breathe out sharply at the top of each swing.'),
  hipthrust: T(['Upper back on a bench, bar or weight across your hips (use a pad)', 'Feet flat, about shoulder-width', 'Drive your hips up until your body is flat from knees to shoulders',
    'Chin tucked, squeeze your glutes hard at the top'], ['Arching your lower back at the top', 'Pushing through your toes'], OUT),
  bridge: T(['Lie on your back, knees bent, feet flat', 'Push through your heels and lift your hips', 'Squeeze your glutes at the top, straight line knees to shoulders', 'Lower slowly'],
    ['Arching your lower back', 'Feet too far away'], OUT),
  backext: T(['Pad just below your hip bones', 'Lower with a flat back', 'Squeeze your glutes to lift until your body is in a straight line', 'Arms crossed on your chest'],
    ['Swinging up past straight', 'Rounding hard at the bottom'], OUT),
  hamcurl: T(['Knees just off the end of the pad', 'Pad on the back of your ankles', 'Curl your heels toward your butt and squeeze', 'Lower slowly'],
    ['Hips lifting off the bench', 'Dropping the weight fast'], OUT),
  clean: T(['Start like a deadlift', 'Bar slides up your legs; once it passes your knees, jump and shrug', 'Pull yourself under, elbows whip forward',
    'Catch it on the front of your shoulders in a quarter squat'], ['Pulling with your arms early', 'Catching with your elbows down'], 'Breathe in and brace before the pull.',
    'A technical lift: learn it light, ideally with a coach.'),
  goodmorning: T(['Bar on your upper back like a squat', 'Soft knees, push your hips straight back', 'Lower until you feel your hamstrings, back flat', 'Squeeze your glutes to stand up'],
    ['Rounding your back', 'Going too heavy'], TIPS.hinge.breathe),
  slrdl: T(['Stand on one leg, slight knee bend', 'Hinge forward as the free leg goes straight back', 'Keep your hips square to the floor',
    'Lower until you feel a stretch, then stand up'], ['Hips twisting open', 'Rounding your back'], OUT, 'Touch a wall or rack with the free hand if balance is tough.'),
  tire: T(['Squat low, chest against the tire, fingers under the edge', 'Drive up and forward with your legs, like a deadlift into a push', 'Bring a knee in to keep it moving',
    'Push it over with both hands'], ['Curling it with your arms', 'Rounding your back to lift'], 'Breathe in and brace before each flip.'),
  dips: T(['Arms straight, shoulders down away from your ears', 'Lean forward a little and lower until your upper arms are about level', 'Press back up to straight arms'],
    ['Going so deep your shoulders hurt', 'Shrugging up'], 'Breathe in on the way down, out as you push up.', 'Use the assisted machine or a band if you can\u2019t do full reps yet.'),
  lateral: T(['Light dumbbells, slight bend in your elbows', 'Raise your arms out to the sides up to shoulder height', 'Lead with your elbows, pinkies slightly up', 'Lower slowly'],
    ['Swinging or shrugging', 'Going above shoulder height'], OUT),
  pushdown: T(['Elbows pinned at your sides', 'Push the handle down until your arms are straight', 'Squeeze the back of your arms, then let it rise to about chest height'],
    ['Elbows drifting forward', 'Leaning your body weight into it'], OUT),
  skull: T(['Lie on a bench, arms straight up over your shoulders', 'Bend only at the elbows and lower the bar toward your forehead', 'Straighten your arms back up'],
    ['Elbows flaring out', 'Moving your upper arms'], OUT, 'Use a light bar and go slow; the weight is over your face.'),
  pulldown: T(['Thighs snug under the pad', 'Grip a bit wider than shoulders', 'Lean back slightly and pull the bar to your upper chest', 'Squeeze your shoulder blades down, then let it rise with control'],
    ['Pulling behind your neck', 'Leaning way back to swing it down'], OUT, 'Builds the same muscles as pull-ups.'),
  invrow: T(['Bar about waist height, hang underneath with straight arms', 'Body straight from heels to head, glutes tight', 'Pull your chest to the bar', 'Lower all the way'],
    ['Hips sagging', 'Craning your neck to the bar'], OUT, 'Easier with knees bent; harder with feet up on a box.'),
  rope: T(['Grab high, pull with your arms', 'Lock the rope between your feet', 'Stand up on your feet, then reach higher', 'Climb down hand under hand, never slide'],
    ['Climbing with arms only', 'Sliding down (rope burn)'], 'Steady breathing; don\u2019t hold it.', 'Only climb as high as you can safely come down.'),
  reardelt: T(['Hinge forward with a flat back, light dumbbells hanging', 'Slight bend in the elbows', 'Raise your arms out to the sides, squeezing the backs of your shoulders', 'Lower slowly'],
    ['Going heavy and swinging', 'Rounding your back'], OUT),
  legraise: T(['Hang from the bar, shoulders engaged', 'Keep your legs straight and lift them to hip height or higher', 'Lower slowly without swinging'],
    ['Swinging to get your legs up', 'Arching your back'], OUT),
  kneeraise: T(['Hang from the bar, shoulders engaged', 'Bring your knees up toward your chest, curling your hips', 'Lower slowly without swinging'], ['Swinging', 'Only lifting to waist height'], OUT),
  pallof: T(['Stand side-on to the cable, handle at your chest', 'Feet shoulder-width, abs tight', 'Press the handle straight out and hold 2 seconds',
    'Don\u2019t let the cable twist you; bring it back in'], ['Rotating toward the machine', 'Leaning away'], 'Breathe out as you press.'),
  abwheel: T(['Kneel with the wheel under your shoulders', 'Squeeze your glutes and abs, slight tuck of the hips', 'Roll forward only as far as you can keep your back flat', 'Pull back with your abs'],
    ['Lower back sagging', 'Going farther than you can control'], 'Breathe in rolling out, out pulling back.'),
  deadbug: T(['Lie on your back, arms up, knees bent at 90\u00b0 over your hips', 'Press your lower back into the floor', 'Slowly lower one arm and the opposite leg',
    'Come back and switch sides'], ['Lower back lifting off the floor', 'Moving fast'], 'Breathe out as you reach.'),
  sideplank: T(['Elbow under your shoulder, feet stacked', 'Lift your hips so your body is a straight line', 'Top arm up or on your hip', 'Hold, then switch sides'],
    ['Hips sagging', 'Rolling forward or back'], 'Slow, steady breaths.'),
  tgu: T(['Lie down holding the bell straight up, eyes on it the whole time', 'Roll to your elbow, then your hand', 'Lift your hips, sweep your leg under to a half kneel',
    'Stand up, then reverse every step to lie back down'], ['Bending the arm holding the bell', 'Rushing'], 'Breathe steadily; pause between steps.', 'Learn it with no weight or a shoe balanced on your fist.'),
  hollow: T(['Lie on your back, press your lower back into the floor', 'Lift your shoulders and legs a few inches', 'Arms overhead; bend knees to make it easier'],
    ['Lower back lifting', 'Lifting your legs too high'], 'Short, steady breaths.'),
  twist: T(['Sit with knees bent, lean back a little with a straight back', 'Hold the weight at your chest', 'Rotate side to side from your ribs, not just your arms',
    'Feet down is easier; feet up is harder'], ['Rounding your back', 'Only swinging your arms'], 'Breathe out with each twist.'),
  cablecrunch: T(['Kneel facing the cable, rope by your head', 'Keep your hips still', 'Curl your ribs toward your hips, rounding your back', 'Come up slowly'],
    ['Sitting your hips back to move it', 'Pulling with your arms'], 'Breathe out as you crunch.'),
  birddog: T(['Hands under shoulders, knees under hips', 'Reach one arm forward and the opposite leg back', 'Keep your back flat; don\u2019t let your hips tip', 'Pause, then switch sides'],
    ['Arching your back', 'Rushing'], 'Breathe out as you reach.'),
  situp: T(['Knees bent, feet flat (anchor them if needed)', 'Arms crossed on your chest', 'Curl up one vertebra at a time', 'Lower slowly'],
    ['Yanking on your neck', 'Flopping back down'], 'Breathe out as you sit up.'),
  sandbag: T(['Lift the bag with a hinge, not a rounded back', 'Hug it high against your chest', 'Stand tall and walk with short steps'],
    ['Leaning way back', 'Letting it slide down'], 'Short, steady breaths.', 'Good practice for carrying awkward loads like equipment.'),
  rackcarry: T(['Weights resting on the front of your shoulders', 'Elbows in, wrists straight', 'Stand tall, abs tight, short steps'], ['Leaning back', 'Shrugging'], 'Steady breathing.'),
  ohcarry: T(['Press the weight overhead, arm locked', 'Biceps by your ear, ribs down', 'Walk slowly and stay tall'], ['Arching your lower back', 'Arm drifting forward'], 'Steady breathing.',
    'Start light; set it down if your shoulder complains.'),
  pinch: T(['Pinch two plates together, smooth sides out', 'Arm straight by your side, stand tall', 'Hold for time or walk'], ['Letting them slide', 'Leaning'], 'Breathe normally.'),
  wristroller: T(['Arms straight out in front', 'Roll the weight all the way up with your wrists', 'Roll it back down slowly'], ['Dropping your arms', 'Letting it unroll fast'], 'Breathe normally.'),
  sleddrag: T(['Hold the straps, lean back, arms straight', 'Walk backward with short steps, low hips', 'Keep tension on the straps the whole way'],
    ['Standing up tall', 'Jerking the straps'], 'Breathe hard and steady.', 'Matches the hose drag and rescue drag events.'),
  hose: T(['Hose over your shoulder, hand holding it at your chest', 'Lean forward and drive with your legs', 'Short, powerful steps', 'Look where you\u2019re going'],
    ['Standing too tall', 'Pulling with your arm'], 'Breathe hard and steady.', 'Like the hose drag event in the test.'),
  dummy: T(['Get behind the dummy, arms under its armpits, grab one wrist', 'Sit low with a flat back', 'Walk backward with short steps, legs doing the work'],
    ['Rounding your back', 'Pulling with your arms only'], 'Breathe hard and steady.', 'Like the rescue event in the test.'),
  ropes: T(['Athletic stance: knees bent, chest up', 'Move the ropes with your arms in fast waves', 'Stay low the whole round'], ['Standing up straight', 'Holding your breath'], 'Breathe hard and steady.'),
  sledge: T(['Feet wide, slide your top hand down the handle as you swing', 'Hinge at the hips as you strike', 'Switch sides each round', 'Check the area is clear'],
    ['Swinging with your back rounded', 'Missing the tire (bounces back)'], 'Breathe out on each strike.', 'Like the forcible entry event in the test.'),
  burpee: T(['Squat down and put your hands on the floor', 'Jump or step back to a plank', 'Jump or step your feet back in', 'Stand and jump with your arms up'],
    ['Sagging hips in the plank', 'Landing hard'], 'Breathe out as you jump.', 'Step instead of jump while your shins hurt.'),
  jumprope: T(['Small hops on the balls of your feet', 'Turn the rope with your wrists, elbows close', 'Stay relaxed'], ['Jumping high', 'Big arm circles'], 'Steady breathing.',
    'Hard on shins: skip until your shins are pain-free.'),
  stairs: T(['Stand tall; don\u2019t lean on the rails', 'Whole foot on each step', 'Steady pace: the test is 60 steps a minute', 'Start without the vest, add weight later'],
    ['Hunching over the rails', 'Going on tiptoe'], 'Steady breathing; slow down if you can\u2019t talk.', 'Stairs stay locked until your shins are pain-free.'),
});

const GENERIC = { do: ['Move the weight with control both up and down', 'Use your full range of motion', 'Stop each set with 1\u20132 reps left in the tank'],
  avoid: ['Swinging or using momentum', 'Going heavier than you can control'], breathe: 'Breathe out on the hard part, in on the easy part.' };

// order matters: first match wins
const MAP = [
  [/assisted pull/i, 'pull', 'assisted'], [/bike or rower/i, 'bikeorrow'], [/rower|rowing/i, 'rower'], [/bike/i, 'bike'],
  [/^(seated cable )?row$/i, 'row'], [/inverted row/i, 'invrow'], [/barbell row|db row/i, 'bentrow'],
  [/kettlebell deadlift/i, 'kbdl'], [/kettlebell swing/i, 'swing'], [/single-leg rdl/i, 'slrdl'], [/romanian|rdl/i, 'hinge'],
  [/split squat/i, 'split'], [/lunge/i, 'lunge'], [/step-up/i, 'stepup'], [/front squat/i, 'frontsquat'], [/goblet/i, 'goblet'],
  [/leg press/i, 'legpress'], [/wall sit/i, 'wallsit'], [/squat/i, 'squat'], [/box jump/i, 'boxjump'], [/leg extension/i, 'legext'], [/calf/i, 'calf'],
  [/deadlift/i, 'deadlift'], [/hip thrust/i, 'hipthrust'], [/power clean/i, 'clean'], [/good morning/i, 'goodmorning'], [/glute bridge/i, 'bridge'],
  [/back extension/i, 'backext'], [/hamstring curl/i, 'hamcurl'], [/tire flip/i, 'tire'],
  [/bench press|incline/i, 'bench'], [/overhead press|shoulder press|push press|landmine/i, 'ohp'], [/push-up/i, 'pushup'], [/^dips?$/i, 'dips'],
  [/lateral raise/i, 'lateral'], [/pushdown/i, 'pushdown'], [/skull/i, 'skull'],
  [/pull-up|chin-up/i, 'pull'], [/pulldown/i, 'pulldown'], [/rope climb/i, 'rope'], [/rear delt/i, 'reardelt'], [/face pull/i, 'facepull'], [/curl/i, 'curl'],
  [/hanging leg/i, 'legraise'], [/hanging knee/i, 'kneeraise'], [/pallof/i, 'pallof'], [/ab wheel/i, 'abwheel'], [/dead bug/i, 'deadbug'], [/side plank/i, 'sideplank'],
  [/^plank$/i, 'plank'], [/get-up/i, 'tgu'], [/hollow/i, 'hollow'], [/russian twist/i, 'twist'], [/cable crunch/i, 'cablecrunch'], [/bird dog/i, 'birddog'], [/sit-up/i, 'situp'],
  [/dead hang/i, 'hang'], [/farmer|suitcase/i, 'carry'], [/sandbag/i, 'sandbag'], [/front rack/i, 'rackcarry'], [/overhead carry/i, 'ohcarry'], [/plate pinch/i, 'pinch'],
  [/wrist roller/i, 'wristroller'], [/sled push/i, 'sled'], [/sled drag/i, 'sleddrag'], [/hose/i, 'hose'], [/dummy/i, 'dummy'],
  [/battle rope/i, 'ropes'], [/sledgehammer/i, 'sledge'], [/burpee/i, 'burpee'], [/jump rope/i, 'jumprope'], [/stair/i, 'stairs'], [/walk|jog|run/i, 'run'],
];
const patternOf = name => MAP.find(([re]) => re.test(name))?.[1] ?? null;

// Swap choices: same body area, same movement first.
export function alternatives(name, group = groupOf(name)) {
  const pat = patternOf(name), list = GROUPS.find(g => g.id === group)?.exercises ?? [];
  return list.filter(n => n.toLowerCase() !== String(name).trim().toLowerCase()).sort((a, b) => (patternOf(b) === pat) - (patternOf(a) === pat));
}

export function howTo(name) {
  const m = MAP.find(([re]) => re.test(name));
  return { fig: m ? FIGS[m[1]] : null, tips: m ? TIPS[m[2] ?? m[1]] : GENERIC };
}

const seg = (a, b, cls = '') => a && b ? `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"${cls ? ` class="${cls}"` : ''}/>` : '';
function body(j) {
  const sl = j.sl ?? j.s, sr = j.sr ?? j.s;
  return `<g class="${j.full ? 'fig' : 'far'}">${seg(j.p, j.k2)}${seg(j.k2, j.f2)}${seg(sr, j.e2)}${seg(j.e2, j.w2)}</g>`
    + `<g class="fig">${seg(j.s, j.p, 'torso')}${j.sl ? seg(sl, sr) : ''}${seg(j.p, j.k)}${seg(j.k, j.f)}${seg(j.f, j.t)}${seg(j.s, j.h)}<circle cx="${j.h[0]}" cy="${j.h[1]}" r="7"/></g>`
    // near arm last, with a dark outline so it reads in front of the body
    + `<g class="arm">${seg(sl, j.e)}${seg(j.e, j.w)}</g><g class="fig">${seg(sl, j.e)}${seg(j.e, j.w)}</g>`;
}

// Frames side by side, arrows between, a caption under each.
export function figureSVG(fig) {
  const W = 120, gap = 22, n = fig.length, width = n * W + (n - 1) * gap;
  const frames = fig.map(([label, j, props], i) => {
    const x = i * (W + gap);
    return `<g transform="translate(${x} 0)"><line x1="4" y1="112" x2="116" y2="112" class="gr"/>${props}${body(j)}<text x="60" y="130" text-anchor="middle">${label}</text></g>`
      + (i < n - 1 ? `<path d="M${x + W + 5} 60 h12 m-5 -5 l5 5 l-5 5" class="cb"/>` : '');
  }).join('');
  return `<svg viewBox="0 -14 ${width} 150" role="img" aria-hidden="true">${frames}</svg>`;
}

// Front and back figures in the Vitruvian pose; each muscle takes the colour class of its status.
export function vitruvianSVG(status) {
  const m = (id, shape) => shape.replace('/>', ` class="m-${status[id].status}" data-m="${id}"/>`);
  const el = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const both = half => half + `<g transform="translate(200 0) scale(-1 1)">${half}</g>`;
  const figure = (back, label, x) => {
    const path = (id, d) => m(id, `<path d="${d}"/>`);
    const arm = `<path d="M116 52H172V63H116Z" class="skin"/>${el(180, 57.5, 7, 4)}` + m(back ? 'triceps' : 'biceps', el(143, 57.5, 10.5, 6.5)) + m('forearms', el(164.5, 57.5, 9.5, 5));
    const leg = `<path d="M101 112H119L114 184H106Z" class="skin"/>${el(112, 187, 7, 3.5)}` + m('calves', el(110, 168, 6, 14))
      + (back ? m('hamstrings', el(110, 138, 8, 15)) : m('quads', el(113.4, 134, 5.6, 18)) + path('adductors', 'M101.2 116L107 119Q106 134 108.4 148L103.4 153Z'));
    const limbs = both(`<g opacity=".4"><g transform="rotate(-24 118 57)">${arm}</g><g transform="rotate(-24 108 114)">${leg}</g></g>${arm}${leg}`);
    const torso = both(path('uppertraps', 'M100 41H104L117 50.5L112 52H100Z') + path('sidedelt', 'M114 57Q115 49 123 49Q131 49.5 132.5 57Z') + path(back ? 'reardelt' : 'frontdelt', 'M114 58.2H132.5Q130 66.5 122 66.5Q115 65.5 114 58.2Z') + (back
      ? path('midback', 'M100.7 53.5H112.5L107 66L100.7 82Z') + path('lats', 'M113 56L116 67L117.5 69L109 94L101.2 84L108 67Z') + path('lowerback', 'M100.7 86L108.5 95.5L109.5 104L100.7 106Z')
        + m('glutes', el(108, 115, 7.2, 7.5)) + path('sideglutes', 'M107 106L111 103.5Q118.5 105 119 116L116.5 118Q116 108.5 107 106Z')
      : path('upperchest', 'M100.7 53.5H112.7L113.2 60L100.7 62Z') + path('chest', 'M100.7 63.3L113.4 61.3Q116.5 67 113 73Q106 77 100.7 72Z') + path('abs', 'M100.7 77.5H107.3L106.8 96L107.5 111L100.7 116Z') + path('obliques', 'M108.6 77.3L115.3 74L111.8 93L114.5 110L108.8 111.5L108.1 96Z')));
    return `<g transform="translate(${x} 0)"><rect x="13" y="18" width="174" height="174" class="frame"/><circle cx="100" cy="103" r="91" class="frame"/>
      <g class="skin"><circle cx="100" cy="29" r="11"/><path d="M95 38H105V46H95ZM82 52H118L112 92L118 118H82L88 92Z"/>${limbs}${torso}</g><text x="100" y="208" text-anchor="middle">${label}</text></g>`;
  };
  return `<svg viewBox="0 8 404 204" aria-hidden="true">${figure(false, 'Front', 0)}${figure(true, 'Back', 204)}</svg>`;
}
