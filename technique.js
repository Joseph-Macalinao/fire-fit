// How-to cards: a side-view stick-figure drawing (start -> finish) plus coaching cues.
// Poses are joint points in a 120-wide frame, ground at y=112: h head, s shoulder, p hip,
// k/f knee/foot, e/w elbow/wrist; k2/f2/e2/w2 are the far limbs, drawn faded.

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

const GENERIC = { do: ['Move the weight with control both up and down', 'Use your full range of motion', 'Stop each set with 2\u20133 reps left in the tank'],
  avoid: ['Swinging or using momentum', 'Going heavier than you can control'], breathe: 'Breathe out on the hard part, in on the easy part.' };

// order matters: first match wins
const MAP = [
  [/assisted pull/i, 'pull', 'assisted'], [/bike or rower/i, 'bikeorrow'], [/rower|rowing/i, 'rower'], [/bike/i, 'bike'],
  [/^(seated cable )?row$/i, 'row'], [/barbell row|db row/i, 'bentrow'], [/kettlebell (deadlift|swing)/i, 'kbdl'],
  [/lunge|split squat|step-up/i, 'lunge'], [/squat|leg press|wall sit/i, 'squat'],
  [/deadlift|rdl|good morning|power clean/i, 'hinge'], [/bench press|incline/i, 'bench'],
  [/overhead press|shoulder press|push press|landmine/i, 'ohp'], [/push-up/i, 'pushup'], [/pull-up|chin-up/i, 'pull'],
  [/dead hang/i, 'hang'], [/^plank$/i, 'plank'], [/farmer|suitcase/i, 'carry'], [/sled push/i, 'sled'], [/face pull/i, 'facepull'],
  [/^(bicep|hammer) curl/i, 'curl'], [/walk|jog|run|stair/i, 'run'],
];

export function howTo(name) {
  const m = MAP.find(([re]) => re.test(name));
  return { fig: m ? FIGS[m[1]] : null, tips: m ? TIPS[m[2] ?? m[1]] : GENERIC };
}

const seg = (a, b, cls = '') => a && b ? `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"${cls ? ` class="${cls}"` : ''}/>` : '';
function body(j) {
  return `<g class="far">${seg(j.p, j.k2)}${seg(j.k2, j.f2)}${seg(j.s, j.e2)}${seg(j.e2, j.w2)}</g>`
    + `<g class="fig">${seg(j.s, j.p, 'torso')}${seg(j.p, j.k)}${seg(j.k, j.f)}${seg(j.s, j.h)}<circle cx="${j.h[0]}" cy="${j.h[1]}" r="7"/></g>`
    // near arm last, with a dark outline so it reads in front of the body
    + `<g class="arm">${seg(j.s, j.e)}${seg(j.e, j.w)}</g><g class="fig">${seg(j.s, j.e)}${seg(j.e, j.w)}</g>`;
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
