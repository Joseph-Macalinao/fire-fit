import LIST from './exercise-list.js?v=1';

export const EXERCISES = LIST.split('\n').map((line, order) => {
  const [name, group = '', main = '', help = '', flags = ''] = line.split('|');
  return { name, group, main, help, flags, order };
});

const COMMON = 87; // the plan's own exercises come first on the list

// ---------- matching what was typed ----------
// Other names for exercises on the list.
const ALIASES = { squat: 'Back squat', 'barbell full squat': 'Back squat', 'bench': 'Bench press', 'flat bench': 'Bench press', 'flat bench press': 'Bench press', 'incline bench': 'Incline bench press', 'decline bench': 'Decline bench press',
  'military press': 'Overhead press', 'standing overhead press': 'Overhead press', 'strict press': 'Overhead press', 'incline db bench press': 'Incline DB press', 'incline db bench': 'Incline DB press', 'db bench': 'DB bench press', 'db press': 'DB bench press',
  'hex bar deadlift': 'Trap bar deadlift', 'bss': 'Bulgarian split squat', 'leg curl': 'Hamstring curl', 'hamstring curl machine': 'Hamstring curl', 'lat pull': 'Lat pulldown', 'pulldown': 'Lat pulldown', 'cable row': 'Seated cable row', 'seated row': 'Seated cable row',
  'bent over row': 'Barbell row', 'bent over barbell row': 'Barbell row', 'one arm db row': 'DB row', 'bent over db row': 'DB row', 'curl': 'Bicep curls', 'db curl': 'Bicep curls', 'db bicep curl': 'Bicep curls', 'db hammer curl': 'Hammer curls', 'db lateral raise': 'Lateral raises', 'side raise': 'Lateral raises', 'front raise': 'DB front raise', 'side lateral raise': 'Lateral raises',
  'tricep press down': 'Tricep pushdown', 'cable tricep pushdown': 'Tricep pushdown', 'lying tricep extension': 'Skull crushers', 'hyperextension': 'Back extension', 'farmer walk': 'Farmer carry', 'suitcase walk': 'Suitcase carry', 'skip rope': 'Jump rope', 'skipping rope': 'Jump rope',
  'tgu': 'Turkish get-up', 't2b': 'Toes to bar', 'k2e': 'Knees to elbows', 'ab roller': 'Ab wheel', 'ab wheel rollout': 'Ab wheel', 'abs wheel': 'Ab wheel', 'crunch': 'Crunches', 'standing calf raise': 'Calf raises', 'ez bar skull crusher': 'Skull crushers',
  'assault bike': 'Assault bike sprints', 'air bike sprint': 'Assault bike sprints', 'sledgehammer': 'Sledgehammer strikes', 'sledgehammer swing': 'Sledgehammer strikes', 'battling rope': 'Battle ropes', 'du': 'Double-unders', 'bodyweight lunge': 'Lunges', 'lunge': 'Lunges',
  'ghr': 'Glute ham raise', 'cgbp': 'Close-grip bench press', 'peck deck': 'Pec deck', 'weighted step up': 'Weighted step-ups', 'sldl': 'Stiff-legged barbell deadlift', 'bodyweight walking lunge': 'Walking lunges', 'barbell walking lunge': 'Walking lunges', 'db rear lunge': 'DB reverse lunge' };
const SHORT = [[/\bdbs?\b/g, 'dumbbell'], [/\bbb\b/g, 'barbell'], [/\bkbs?\b/g, 'kettlebell'], [/\bbw\b/g, 'bodyweight'], [/\bohp\b/g, 'overhead press'], [/\brdls?\b/g, 'romanian deadlift'], [/\bmed ball/g, 'medicine ball'],
  [/\b(pull|push|chin|sit|step|get|muscle|butt)[ -]?ups?\b/g, '$1up'], [/\b(pull|push|step)[ -]?downs?\b/g, '$1down'], [/\bdead[ -]lift/g, 'deadlift'], [/\bskull ?crush/g, 'skull crush'], [/\bsingle\b/g, 'one'], [/\blegged\b/g, 'leg'], [/\bfl(y|ye)?s\b|\bflies\b|\bflye\b/g, 'fly']];
const FILLER = new Set(['the', 'a', 'an', 'with', 'on', 'of', 'and', 'to', 'for']);
const single = w => w.length < 4 || /ss$/.test(w) ? w : /(ch|sh|ss|x)es$/.test(w) ? w.slice(0, -2) : w.replace(/lves$/, 'lf').replace(/s$/, '');
let vocab = null;
const words = text => SHORT.reduce((s, [re, to]) => s.replace(re, to), String(text).toLowerCase().replace(/['’]/g, '')).split(/[^a-z0-9]+/).filter(w => w && !FILLER.has(w)).map(w => vocab && !vocab.has(single(w)) ? w : single(w));
const keyOf = ws => [...ws].sort().join(' ');

// Typing slips: letters added, dropped, changed or swapped with their neighbour.
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const slips = len => len < 4 ? 0 : len < 7 ? 1 : 2;

const byName = new Map(), byKey = new Map(), byJoined = new Map(), known = new Set();
const learn = (text, e) => {
  const ws = words(text);
  if (!byKey.has(keyOf(ws))) byKey.set(keyOf(ws), e);
  if (!byJoined.has(ws.join(''))) byJoined.set(ws.join(''), e);
  ws.forEach(w => known.add(w));
  return ws;
};
for (const e of EXERCISES) { byName.set(e.name.toLowerCase(), e); e.words = learn(e.name, e); }
for (const [alias, name] of Object.entries(ALIASES)) learn(alias, byName.get(name.toLowerCase()));
vocab = known; // from here on, a trailing s is only dropped when that gives a word on the list ("pres" is a typo, not a plural)

// The list entry for a name, spelling differences like "pushups" / "Push-ups" included. No typo fixing.
const same = text => {
  const ws = words(text);
  if (!ws.length) return null;
  const plain = keyOf(ws.filter(w => w !== 'barbell')); // "barbell bench press" is the bench press
  return byKey.get(keyOf(ws)) ?? byJoined.get(ws.join('')) ?? (ws.includes('barbell') && byKey.get(plain)) ?? null;
};
const cache = new Map();
export const findExercise = name => {
  if (!cache.has(name)) cache.set(name, byName.get(String(name).trim().toLowerCase()) ?? (same(name) || null));
  return cache.get(name);
};

// The exercise a typed name was clearly meant to be, or null. Only words that aren't gym words get corrected,
// so a real but unlisted exercise ("front leg raise") is never turned into a different one.
export function closestExercise(text) {
  const hit = findExercise(text), ws = words(text);
  if (hit || !ws.length || ws.every(w => vocab.has(w))) return hit;
  const best = [];
  const offer = (e, cost) => { if (e && !best.some(b => b.e === e && b.cost <= cost)) best.push({ e, cost }); };
  // fix each unknown word
  let tries = [{ ws: [], cost: 0 }];
  for (const w of ws) {
    const near = vocab.has(w) ? [[w, 0]] : [...vocab].map(v => [v, Math.abs(v.length - w.length) > 2 ? 9 : editDistance(w, v)]).filter(([, d]) => d <= slips(w.length));
    tries = tries.flatMap(t => near.map(([v, d]) => ({ ws: [...t.ws, v], cost: t.cost + d }))).sort((a, b) => a.cost - b.cost).slice(0, 200);
  }
  for (const t of tries) offer(byKey.get(keyOf(t.ws)), t.cost);
  // words run together or split in odd places: "benchpres", "dea dlift"
  const joined = ws.join('');
  if (joined.length > 5) for (const [j, e] of byJoined) if (Math.abs(j.length - joined.length) <= 2) { const d = editDistance(joined, j); if (d <= slips(joined.length)) offer(e, d); }
  best.sort((a, b) => a.cost - b.cost || a.e.order - b.e.order);
  const [first, tied] = [best[0], best.find(b => b.e !== best[0].e && b.cost === best[0].cost)];
  return first && (!tied || (first.e.order < COMMON && tied.e.order >= COMMON)) ? first.e : null; // two equally likely exercises: leave it as typed
}

// Names to offer while typing. `mine` = names already logged, newest first; they come first.
export function suggestExercises(text, mine = [], limit = 7) {
  const ws = words(text), names = new Map();
  const add = (name, ws2, bonus) => { const k = name.toLowerCase(); if (!names.has(k)) names.set(k, { name, words: ws2, bonus }); };
  mine.forEach((n, i) => add(n, words(n), 0.5 - Math.min(i, 20) * 0.01));
  if (!ws.length) return [...names.values()].slice(0, limit).map(x => x.name);
  EXERCISES.forEach(e => add(e.name, e.words, e.order < COMMON ? 0.3 : e.order < 380 ? 0.15 : 0));
  const exact = same(text), score = (x, fuzzy) => {
    let s = 0;
    for (const w of ws) {
      const hit = Math.max(...x.words.map(v => v === w ? 1 : v.startsWith(w) ? 0.8 : fuzzy && w.length > 3 && Math.min(editDistance(w, v), editDistance(w, v.slice(0, w.length))) <= slips(w.length) ? 0.5 : 0));
      if (!hit) return 0;
      s += hit;
    }
    return s / ws.length + x.bonus - (x.words.length - ws.length) * 0.05 + (x.words[0]?.startsWith(ws[0]) ? 0.25 : 0) + (exact?.name === x.name ? 2 : 0);
  };
  const rank = fuzzy => [...names.values()].map(x => ({ name: x.name, s: score(x, fuzzy) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map(x => x.name);
  const found = rank(false), all = found.length ? found : rank(true);
  return exact && !all.includes(exact.name) ? [exact.name, ...all].slice(0, limit) : all;
}
