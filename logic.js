import { EXERCISES, findExercise } from './exercises.js?v=1';
import { fitReps } from './calories.js?v=11';

// "12:30" -> 750 seconds, "1:02:03" -> 3723, "185" -> 185. NaN if not a number.
export function parseValue(text, isTime) {
  const s = String(text).trim();
  if (!s) return NaN;
  if (!isTime || !s.includes(':')) return Number(s);
  const parts = s.split(':');
  if (parts.some(p => !/^\d+(\.\d+)?$/.test(p))) return NaN;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}

export function formatValue(v, isTime) {
  if (v == null || Number.isNaN(v)) return '—';
  if (!isTime) return String(Math.round(v * 10) / 10);
  const t = Math.round(v), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

// Progress from first entry toward goal, 0..1. Direction comes from start vs goal,
// so "lower is better" (run times, body weight cut) works without a setting.
export function progress(entries, goal) {
  if (goal == null || !entries.length) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0].value, latest = sorted.at(-1).value;
  if (start === goal) return latest === goal ? 1 : 0;
  return Math.min(1, Math.max(0, (latest - start) / (goal - start)));
}

// Change since the previous entry; better is null when there's no goal to judge by.
export function trend(entries, goal) {
  if (entries.length < 2) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const diff = sorted.at(-1).value - sorted.at(-2).value;
  const better = goal == null || diff === 0 ? null : (diff > 0) === (goal > sorted[0].value);
  return { diff, better };
}

// Merge two copies of the data (this device + cloud). Entries union by id, deletions
// are tombstoned so they don't come back, and the newer edit of a metric wins.
// A "pristine" copy (fresh device, nothing logged yet) yields to the other side,
// so a new phone doesn't add duplicate default metrics.
export function merge(a, b) {
  const clean = ({ pristine, ...d }) => d;
  if (b.pristine) return clean(a);
  if (a.pristine) return clean(b);
  const deleted = [...new Set([...(a.deleted || []), ...(b.deleted || [])])];
  const gone = new Set(deleted);
  const metrics = new Map();
  for (const m of [...a.metrics, ...b.metrics]) {
    const cur = metrics.get(m.id);
    if (!cur || (m.updated || 0) > (cur.updated || 0)) metrics.set(m.id, m);
  }
  const live = [...metrics.values()].filter(m => !gone.has(m.id));
  const ids = new Set(live.map(m => m.id));
  const union = key => {
    const byId = new Map();
    for (const x of [...(a[key] || []), ...(b[key] || [])]) {
      const cur = byId.get(x.id);
      if (!gone.has(x.id) && (!cur || (x.updated || 0) > (cur.updated || 0))) byId.set(x.id, x);
    }
    return [...byId.values()];
  };
  return { metrics: live, entries: union('entries').filter(e => ids.has(e.metricId)), workouts: union('workouts'), cardio: union('cardio'), liftGoals: union('liftGoals'), shin: union('shin'), daily: union('daily'), food: union('food'), myFoods: union('myFoods'),
    settings: (b.settings?.updated || 0) > (a.settings?.updated || 0) ? b.settings : a.settings ?? b.settings, deleted };
}

// ---------- workouts ----------
// Weekly targets in workouts that hit each area, for a 3x/week full-body plan.
export const GROUPS = [
  { id: 'legs', label: 'Legs', target: 3, exercises: ['Back squat', 'Front squat', 'Goblet squat', 'Walking lunges', 'Weighted step-ups', 'Bulgarian split squat', 'Box squat',
    'Reverse lunges', 'Leg press', 'Box jumps', 'Wall sit', 'Leg extension', 'Calf raises'] },
  { id: 'hinge', label: 'Posterior chain', target: 2, exercises: ['Deadlift', 'Trap bar deadlift', 'Romanian deadlift', 'Kettlebell swing', 'Hip thrust', 'Single-leg RDL',
    'Power clean', 'Good morning', 'Glute bridge', 'Back extension', 'Hamstring curl', 'Tire flip', 'Kettlebell deadlift'] },
  { id: 'push', label: 'Push', target: 3, exercises: ['Bench press', 'Overhead press', 'Push-ups', 'Incline DB press', 'Dips', 'Push press', 'DB bench press',
    'Incline bench press', 'DB shoulder press', 'Landmine press', 'Weighted push-ups', 'Lateral raises', 'Tricep pushdown', 'Skull crushers'] },
  { id: 'pull', label: 'Pull', target: 3, exercises: ['Pull-ups', 'Barbell row', 'DB row', 'Lat pulldown', 'Chin-ups', 'Seated cable row', 'Inverted row',
    'Weighted pull-ups', 'Face pulls', 'Rope climb', 'Rear delt fly', 'Bicep curls', 'Hammer curls', 'Row', 'Assisted pull-up'] },
  { id: 'core', label: 'Core', target: 2, exercises: ['Plank', 'Hanging leg raise', 'Pallof press', 'Ab wheel', 'Dead bug', 'Side plank', 'Turkish get-up',
    'Hanging knee raise', 'Hollow hold', 'Russian twist', 'Cable crunch', 'Bird dog', 'Sit-ups'] },
  { id: 'carry', label: 'Carries & grip', target: 2, exercises: ['Farmer carry', 'Sandbag carry', 'Sled drag', 'Dead hang', 'Suitcase carry', 'Front rack carry',
    'Hose drag', 'Dummy drag', 'Overhead carry', 'Plate pinch', 'Wrist roller'] },
  { id: 'cardio', label: 'Conditioning', target: 3, exercises: ['Sled push', 'Battle ropes', 'Sledgehammer strikes', 'Assault bike sprints', 'Burpees',
    'Rower intervals', 'Stair climber (vest)', 'Jump rope'] },
];
export const CARDIO_TYPES = ['Run', 'Stair climber', 'Stair climber (weighted vest)', 'Incline walk', 'Ruck', 'Rower', 'Bike', 'Assault bike', 'Swim', 'Elliptical', 'Jump rope', 'Sled work'];
const norm = s => String(s).trim().toLowerCase();
export const groupOf = name => GROUPS.find(g => g.exercises.some(e => norm(e) === norm(name)))?.id ?? (findExercise(name)?.group || null);

const shift = (dateStr, days) => { const d = new Date(dateStr + 'T12:00'); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); };
export const weekStart = dateStr => shift(dateStr, -((new Date(dateStr + 'T12:00').getDay() + 6) % 7)); // Monday

// Groups ranked by what needs work: lowest share of weekly target first,
// pushed back if trained today or yesterday so it can recover.
export function recommend(workouts, today, cardio = [], targets = {}) {
  workouts = workouts.concat(cardio.map(c => ({ date: c.date, exercises: [{ group: 'cardio', sets: 1 }] })));
  const start = weekStart(today), yesterday = shift(today, -1);
  const done = {}, recent = {};
  for (const w of workouts) for (const g of new Set(w.exercises.map(x => x.group).filter(Boolean))) {
    // a workout counts once per area it trains, however many exercises or sets
    if (w.date >= start && w.date < shift(start, 7)) done[g] = (done[g] || 0) + 1;
    if (w.date >= yesterday && w.date <= today) recent[g] = true;
  }
  return GROUPS.map(g => {
    const d = done[g.id] || 0, target = targets[g.id] ?? g.target, ratio = d / target;
    return { ...g, target, done: d, ratio, recent: !!recent[g.id], score: ratio + (recent[g.id] ? 0.5 : 0) };
  }).sort((a, b) => a.score - b.score);
}

// A starter session: one exercise for each of the n groups furthest behind, rotating
// to one not done yet this week, prefilled with the numbers from last time.
export function suggestSession(workouts, today, n = 4, cardio = []) {
  const start = weekStart(today);
  const rows = workouts.filter(w => w.date <= today).sort((a, b) => a.date.localeCompare(b.date)).flatMap(w => w.exercises.map(x => ({ ...x, date: w.date })));
  // Conditioning is left out: that's what the cardio log is for.
  return recommend(workouts, today, cardio).filter(r => r.ratio < 1 && r.id !== 'cardio').slice(0, n).map(g => {
    const usedThisWeek = new Set(rows.filter(x => x.date >= start).map(x => norm(x.name)));
    const name = g.exercises.find(e => !usedThisWeek.has(norm(e))) ?? g.exercises[0];
    return nextSets(workouts, name, g.id, today);
  });
}
// A workout row for an exercise, filled in from last time.
export function nextSets(workouts, name, group, today) {
  const next = advise(workouts.filter(w => w.date <= today), name)?.next;
  return { name, group, sets: next?.sets ?? 3, reps: next?.reps ?? '', weight: next?.weight ?? null, ...(next?.setList ? { setList: next.setList } : {}) };
}

// ---------- cardio ----------
// "30" = 30 minutes, "28:30" = 28 min 30 s, "1:05:00" = 1 h 5 min. Returns seconds.
export const parseDuration = text => String(text).includes(':') ? parseValue(text, true) : parseValue(text, false) * 60;
export const pace = c => c.distance > 0 && c.seconds > 0 ? c.seconds / c.distance : null; // seconds per mile

// Totals for the last n weeks (oldest first), Monday-start weeks.
export function cardioWeeks(cardio, today, n = 8) {
  const weeks = Array.from({ length: n }, (_, i) => ({ start: shift(weekStart(today), -7 * (n - 1 - i)), minutes: 0, miles: 0, sessions: 0 }));
  for (const c of cardio) {
    const w = weeks.find(w => c.date >= w.start && c.date < shift(w.start, 7));
    if (w) { w.minutes += (c.seconds || 0) / 60; w.miles += c.distance || 0; w.sessions++; }
  }
  return weeks;
}

// Totals for everything logged from one date through another, on the plan or not.
export function periodStats(workouts, cardio, from, to, workoutKcal, cardioKcal) {
  const inRange = x => x.date >= from && x.date <= to, sum = (xs, f) => xs.reduce((n, x) => n + f(x), 0);
  const ws = workouts.filter(inRange), cs = cardio.filter(inRange);
  return { workouts: ws.length, sets: sum(ws, w => sum(w.exercises, x => x.sets || 1)), sessions: cs.length,
    minutes: sum(cs, c => (c.seconds || 0) / 60), miles: sum(cs, c => c.distance || 0), kcal: sum(ws, workoutKcal) + sum(cs, cardioKcal) };
}

// ---------- muscle readiness ----------
export const MUSCLES = { upperchest: 'Upper chest', chest: 'Chest', frontdelt: 'Front delts', sidedelt: 'Side delts', reardelt: 'Rear delts', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  uppertraps: 'Upper traps', midback: 'Mid back', lats: 'Lats', lowerback: 'Lower back', abs: 'Abs', obliques: 'Obliques',
  glutes: 'Glutes', sideglutes: 'Side glutes', adductors: 'Inner thighs', quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves' };
// The exercise list and the patterns below name whole areas (chest, shoulders, lats, traps, abs, quads, glutes); SPLIT turns
// those into the parts above.
// [name pattern, muscles worked fully, muscles that help (count half)]. First match wins.
const WORKS = [
  [/leg raise|knee raise|plank|pallof|ab wheel|dead bug|hollow|twist|crunch|bird dog|sit-?up/i, 'abs', ''],
  [/calf/i, 'calves', ''], [/leg extension|wall sit/i, 'quads', ''], [/hamstring curl|leg curl/i, 'hamstrings', ''], [/back extension|good morning/i, 'lowerback hamstrings', 'glutes'],
  [/hip thrust|glute bridge/i, 'glutes', 'hamstrings'], [/wrist|pinch|dead hang/i, 'forearms', ''],
  [/tricep|skull/i, 'triceps', ''], [/bicep|hammer curl|\bcurls?\b/i, 'biceps', 'forearms'], [/face pull|rear delt/i, 'shoulders traps', ''], [/lateral raise/i, 'shoulders', ''],
  [/turkish|overhead carry/i, 'shoulders abs', 'forearms'], [/overhead|shoulder|push press|landmine/i, 'shoulders', 'triceps'],
  [/burpee/i, 'chest quads', 'shoulders triceps'], [/battle rope|sledgehammer/i, 'shoulders abs', 'forearms lats'],
  [/row|pull-?up|chin-?up|pulldown|rope climb/i, 'lats', 'biceps traps'], [/leg press/i, 'quads', 'glutes'],
  [/sled|stair|run|jog|jump rope|bike|cycl|elliptical|walk$|ruck|hike/i, 'quads', 'calves glutes'], [/swim/i, 'lats shoulders', 'triceps'],
];
const GROUP_WORKS = { legs: ['quads glutes', 'hamstrings'], hinge: ['hamstrings glutes', 'lowerback traps'], push: ['chest', 'triceps shoulders'], pull: ['lats', 'biceps traps'],
  core: ['abs', ''], carry: ['forearms traps', 'abs'] };
// Area: [name pattern, part worked, parts that help]. First match wins; the last one is the default.
const SPLIT = {
  shoulders: [[/upright/i, 'sidedelt', ''], [/rear|reverse|face pull|pull apart|back fl|bent.?over|\brow|\bY\b|rotation|cuban/i, 'reardelt', ''], [/lateral|side.*raise|power partial|scaption|iron cross|crucifix/i, 'sidedelt', ''], [/front.*raise/i, 'frontdelt', ''], [/./, 'frontdelt', 'sidedelt']],
  traps: [[/^(?!middle back).*(upright|shrug)/i, 'uppertraps', ''], [/\brow|middle back|pull-?(up|down)|\bchin|scap|face pull|rear|reverse|\bY\b|pull apart/i, 'midback', ''], [/./, 'uppertraps', '']],
  lats: [[/^(?!middle back).*(upright|shrug)/i, 'uppertraps', ''], [/\brow|middle back/i, 'lats midback', ''], [/./, 'lats', '']],
  chest: [[/incline (?!push)|low.to.high|low cable|landmine|reverse-grip|(decline|elevated|pike) push/i, 'upperchest', 'chest'], [/decline|dip|fly|pec deck|crossover|pullover/i, 'chest', ''], [/./, 'chest', 'upperchest']],
  abs: [[/bicycle|windshield|cross-body|elbow to knee/i, 'abs obliques', ''], [/copenhagen/i, 'obliques adductors', ''], [/oblique|twist|side (plank|bend|bridge|jack)|chop|rotation|pallof|suitcase|heel t|sledgehammer|judo|side to side/i, 'obliques', 'abs'], [/./, 'abs', '']],
  quads: [[/adduct|groin|copenhagen/i, 'adductors', ''], [/cossack|(lateral|side) lunge|sumo|wide|pli[eé]/i, 'quads', 'adductors'], [/./, 'quads', '']],
  glutes: [[/abduct|band walk|monster|clam|hydrant|side leg/i, 'sideglutes', ''], [/curtsy|lateral|skat|single-leg|one-leg/i, 'glutes', 'sideglutes'], [/./, 'glutes', '']],
};
const parts = (name, area) => SPLIT[area]?.find(([re]) => re.test(name)).slice(1).map(s => s.split(' ').filter(Boolean)) ?? [[area], []];
const worked = (name, group) => {
  const e = findExercise(name); // the list says which muscles for most exercises; the plan's own ones use the patterns above
  const [main, help] = (e?.main ? [e.main, e.help] : WORKS.find(([re]) => re.test(name))?.slice(1) ?? GROUP_WORKS[group] ?? ['', '']).map(s => s.split(' ').filter(Boolean));
  const pulling = main.some(a => a === 'lats' || a === 'biceps');
  const full = new Set(main.flatMap(a => parts(name, a)[0]));
  const half = new Set([...main.flatMap(a => parts(name, a)[1]), ...help.flatMap(a => a === 'shoulders' ? pulling ? 'reardelt' : 'frontdelt' : a === 'traps' && pulling ? 'midback' : parts(name, a).flat())].filter(m => !full.has(m)));
  return [[...full], [...half]];
};
// Muscle names for one exercise or a whole session, most sets first: { main, help }.
export function musclesWorked(exercises) {
  const full = new Map(), half = new Map();
  for (const x of exercises) worked(x.name, x.group).forEach((ms, i) => { for (const m of ms) { const to = i ? half : full; to.set(m, (to.get(m) ?? 0) + (x.sets || 1)); } });
  const names = map => [...map].sort((a, b) => b[1] - a[1]).map(([m]) => MUSCLES[m]);
  for (const m of full.keys()) half.delete(m);
  return { main: names(full), help: names(half) };
}
export const MUSCLE_GROUPS = { Push: 'chest upperchest frontdelt sidedelt triceps', Pull: 'lats midback uppertraps reardelt biceps', Shoulders: 'frontdelt sidedelt reardelt', Arms: 'biceps triceps forearms',
  Legs: 'quads hamstrings glutes sideglutes adductors calves', Core: 'abs obliques lowerback' };
// Lifts that mainly work any of the muscles, best known first, taking turns between the muscles so each gets its share.
export function exercisesFor(muscles, { avoid = [], shinPain = false } = {}) {
  const out = new Map(), no = new Set(avoid.map(norm));
  const all = EXERCISES.filter(e => e.group !== 'cardio' && !no.has(norm(e.name)) && !(shinPain && JARRING.test(e.name)))
    .map(e => { const [main, help] = worked(e.name, e.group); return { name: e.name, group: e.group, main, help }; });
  const lists = muscles.map(m => all.filter(e => e.main.includes(m)));
  for (let i = 0; lists.some(l => i < l.length); i++) for (const l of lists) if (l[i]) out.set(l[i].name, l[i]);
  return [...out.values()];
}
// Hard sets per muscle over the last 7 days, and whether it should be trained:
// fresh = little lately (under 4 sets, or none in 4 days), rest = 14+ sets this week or 6+ since yesterday, else ok.
export function muscleStatus(workouts, cardio, today) {
  const out = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, { sets: 0, recent: 0, last: null }]));
  const add = (date, [main, help], sets) => {
    if (date > today || date <= shift(today, -7)) return;
    for (const [list, share] of [[main, 1], [help, 0.5]]) for (const m of list) {
      const o = out[m];
      o.sets += sets * share;
      if (date >= shift(today, -1)) o.recent += sets * share;
      if (!o.last || date > o.last) o.last = date;
    }
  };
  for (const w of workouts) for (const x of w.exercises) add(w.date, worked(x.name, x.group), x.sets || 1);
  // shortcut: 15 min of cardio counts as one set; use effort or heart rate if that ever feels off
  for (const c of cardio) {
    if (c.moves?.length) for (const m of c.moves) add(c.date, worked(m.name, m.group), c.rounds || 1); // a circuit: one set of each exercise per round
    else add(c.date, worked(c.type), (c.seconds || 0) / 900);
  }
  for (const o of Object.values(out)) o.status = o.sets < 4 || o.last <= shift(today, -4) ? 'fresh' : o.sets >= 14 || o.recent >= 6 ? 'rest' : 'ok';
  return out;
}

// Heaviest weight per day for every exercise that has a weight logged, newest-trained exercise first.
export function exerciseSeries(workouts) {
  const byName = new Map();
  for (const w of [...workouts].sort((a, b) => a.date.localeCompare(b.date))) for (const x of w.exercises) {
    if (!(x.weight > 0)) continue;
    const key = norm(x.name), cur = byName.get(key) ?? { name: x.name, points: [] };
    cur.name = x.name;
    const last = cur.points.at(-1);
    if (last?.date === w.date) last.value = Math.max(last.value, x.weight); else cur.points.push({ date: w.date, value: x.weight });
    byName.set(key, cur);
  }
  return [...byName.values()].sort((a, b) => b.points.at(-1).date.localeCompare(a.points.at(-1).date));
}

// Start vs latest. better is null when there's no goal to tell which way is good.
export function sinceStart(entries, goal) {
  if (!entries.length) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0], latest = sorted.at(-1), diff = latest.value - start.value;
  const better = goal == null || diff === 0 || goal === start.value ? null : (diff > 0) === (goal > start.value);
  return { start, latest, diff, better, pct: start.value ? Math.abs(diff) / start.value : null };
}

// Next-session advice: a little more than what was logged last time, whatever the plan says.
// Sets that fell short of your best one catch up first. After that a bit more weight, or one more rep when the smallest
// jump in weight would be big for the load. Assisted exercises go the other way: less assistance.
const MORE = { '': 1, sec: 5, min: 1, ft: 10, feet: 10, yd: 5 }, PLENTY = { '': 15, sec: 60, min: 10, ft: 100, feet: 100, yd: 40 }; // PLENTY: enough to take the big jump
const SMALL = new Set(['sidedelt', 'reardelt', 'midback', 'biceps', 'triceps', 'forearms', 'calves']); // lifts for only these go up 2.5 lb
const amountOf = r => { const m = String(r ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*(sec|min|ft|feet|yd)?$/i); return m && { n: +m[1], unit: (m[2] ?? '').toLowerCase() }; };
export function advise(workouts, name) {
  const hist = [...workouts].sort((a, b) => a.date.localeCompare(b.date))
    .flatMap(w => w.exercises.filter(x => norm(x.name) === norm(name)).map(x => ({ ...x, date: w.date })));
  if (!hist.length) return null;
  const last = hist.at(-1), next = { sets: last.sets, reps: last.reps, weight: last.weight };
  const sets = (last.setList?.length ? last.setList : [{ reps: last.reps, weight: last.weight }]).map(s => ({ reps: s.reps, weight: s.weight }));
  const top = Math.max(0, ...sets.map(s => s.weight || 0)), work = sets.filter(s => (s.weight || 0) === top), done = work.map(s => amountOf(s.reps)); // lighter sets are warm-ups
  if (!done.every(Boolean)) return { last, next: last.setList?.length ? { ...next, setList: sets } : next, why: last.reps ? 'Match last time and try to beat it' : 'Log reps next time to get advice' };
  const best = Math.max(...done.map(d => d.n)), { unit } = done[0], more = MORE[unit], amount = n => unit ? `${n} ${unit}` : String(n);
  const main = worked(last.name, last.group)[0], step = main.length && main.every(m => SMALL.has(m)) ? 2.5 : 5, big = step / top > 0.1;
  let why, change = 0;
  if (done.some(d => d.n < best)) {
    work.forEach((s, i) => { s.reps = amount(Math.min(best, done[i].n + more)); });
    why = `Your best set was ${amount(best)}: bring the others up toward it`;
  } else if (/assist/i.test(name) && top) {
    change = -Math.min(5, top); why = `Same as last time with ${-change} lb less assistance`;
  } else if (top && (!big || best >= PLENTY[unit])) {
    change = step; why = `${step} lb more than last time`;
    // a big jump costs reps: how many the heavier weight should allow, from last time's set (Epley)
    if (big && !unit) { const n = Math.min(best, Math.max(5, Math.floor(30 * (top * (1 + best / 30) / (top + step) - 1)))); work.forEach(s => { s.reps = amount(n); }); why += ', fewer reps'; }
  } else {
    work.forEach(s => { s.reps = amount(best + more); });
    why = `${unit ? amount(more) : '1 rep'} more than last time${top ? `; ${step} lb more would be a big jump` : ''}`;
  }
  for (const s of sets) if (s.weight > 0) s.weight = Math.max(0, s.weight + change);
  Object.assign(next, last.setList?.length ? { setList: sets, ...summarizeSets(sets) } : sets[0]);
  return { last, next, why };
}

// How a goal is going: share of the way from start, weekly rate, and when you'd hit it at that rate.
export function outlook(points, goal) {
  if (goal == null || !points.length) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0], latest = sorted.at(-1), pct = progress(sorted, goal), met = pct >= 1;
  const days = (Date.parse(latest.date) - Date.parse(start.date)) / 864e5;
  const perDay = days > 0 ? (latest.value - start.value) / days : 0, remaining = goal - latest.value;
  let status = met ? 'met' : !perDay ? 'flat' : Math.sign(perDay) === Math.sign(remaining) ? 'onpace' : 'away';
  if (!met && days === 0) status = 'new';
  return { pct, met, status, perWeek: perDay * 7, eta: status === 'onpace' ? shift(latest.date, Math.ceil(remaining / perDay)) : null };
}

// ---------- per-set logging ----------
// Summary of individual sets, stored alongside them so charts/advice/volume work unchanged:
// set count, and the top set (heaviest; if no weights, most reps).
export function summarizeSets(setList) {
  const reps = s => parseInt(s.reps, 10) || 0;
  const top = setList.reduce((a, b) => ((b.weight ?? -1) > (a.weight ?? -1) || ((b.weight ?? -1) === (a.weight ?? -1) && reps(b) > reps(a)) ? b : a), setList[0]);
  return { sets: setList.length, reps: top?.reps ?? '', weight: top?.weight ?? null };
}
// "5×225, 5×235, 3×245" — or null for an exercise logged without per-set detail.
export const setsText = x => x.setList?.length
  ? x.setList.map(s => [s.reps || '?', s.weight != null ? s.weight : ''].filter(Boolean).join('×')).join(', ')
  : null;

// ---------- weekly plan (weeks 1-4) ----------
const L = (key, name, group, sets, reps, extra = {}) => ({ key, kind: 'lift', name, group, sets, reps, ...extra });
const C = (key, name, type, style, minutes, extra = {}) => ({ key, kind: 'cardio', name, type, style, minutes, ...extra });
export const WEEK_PLAN = {
  1: { title: 'Full Body A', items: [L('squat', 'Back squat', 'legs', 4, '8', { vary: ['Front squat', 'Leg press', 'Bulgarian split squat', 'Goblet squat'] }), L('bench', 'Bench press', 'push', 4, '8', { startWeight: 185, vary: ['Incline DB press', 'DB bench press', 'Incline bench press'] }),
    L('row', 'Row', 'pull', 4, '10', { vary: ['DB row', 'Barbell row', 'Seated cable row'] }), L('farmerA', 'Farmer carry', 'carry', 4, '60 ft', { label: '4 trips of about 60 ft', vary: ['Suitcase carry', 'Front rack carry', 'Sandbag carry'] }),
    C('finA', 'Bike or rower', 'Bike', 'Steady', 15, { label: 'After lifting: 15 min steady, breathing hard but in control' })] },
  2: { title: 'Easy cardio', fiveDayOnly: true, items: [C('easy', 'Bike or rower', 'Bike', 'Easy', 40, { label: '40 min, able to talk in full sentences' })] },
  3: { title: 'Full Body B', items: [L('rdl', 'Romanian deadlift', 'hinge', 4, '8', { vary: ['Trap bar deadlift', 'Hip thrust', 'Deadlift'] }), L('ohp', 'Overhead press', 'push', 4, '8', { vary: ['DB shoulder press', 'Landmine press', 'Push press'] }),
    L('apu', 'Assisted pull-up', 'pull', 4, '6', { vary: ['Lat pulldown', 'Inverted row'] }), L('hang', 'Dead hang', 'carry', 3, 'max hold', { label: '3 sets, hold as long as you can', vary: ['Plate pinch'] }),
    L('plank', 'Plank', 'core', 3, '60 sec', { vary: ['Side plank', 'Dead bug'] }),
    C('finB', 'Bike or rower intervals', 'Bike', 'Intervals', 12, { hard: true, label: 'After lifting: 1 min hard, 1 min easy × 6 rounds' })] },
  4: { title: 'Rest or walk', rest: true, items: [C('walk', 'Walk (optional)', 'Walk', 'Easy', 30, { optional: true })] },
  5: { title: 'Firefighter circuit', circuit: true, items: [L('sled', 'Sled push', 'cardio', 4, '60 ft', { label: 'Push or drag about 60 ft', alt: 'Rower intervals' }),
    L('farmerF', 'Farmer carry', 'carry', 4, '60 ft', { vary: ['Sandbag carry', 'Suitcase carry'] }), L('facepull', 'Face pulls', 'pull', 4, '12', { vary: ['Rear delt fly'] }),
    L('kbdl', 'Kettlebell deadlift', 'hinge', 4, '12', { vary: ['Kettlebell swing', 'Glute bridge', 'Hamstring curl'] }), L('pushup', 'Push-ups', 'push', 4, '15'),
    C('finF', 'Bike or rower', 'Bike', 'Steady', 10, { label: 'After the circuit: 10 min steady' })] },
  6: { title: 'Hard cardio', hard: true, items: [C('hard', 'Bike or rower intervals', 'Bike', 'Intervals', 24, { hard: true })] },
  0: { title: 'Rest', rest: true, items: [] },
};

// ---------- other splits ----------
// Same shape as WEEK_PLAN: 1-6 then 0, the plan's Monday to Sunday. `muscles` keeps the extra exercise on that day's area.
const V = (name, sets, reps, vary = [], extra = {}) => L('', name, groupOf(name), sets, reps, { vary, ...extra });
const AREAS = { push: 'chest upperchest frontdelt sidedelt triceps', pull: 'lats midback reardelt biceps', legs: 'quads hamstrings glutes calves abs obliques lowerback',
  front: 'quads chest upperchest frontdelt sidedelt biceps abs obliques', back: 'hamstrings glutes calves lats midback reardelt lowerback triceps',
  chest: 'chest upperchest', upperback: 'lats midback reardelt lowerback', shoulders: 'frontdelt sidedelt reardelt', arms: 'biceps triceps abs obliques', shouldersarms: 'frontdelt sidedelt reardelt biceps triceps' };
AREAS.upper = `${AREAS.push} ${AREAS.pull}`; AREAS.chestback = `${AREAS.chest} lats midback`;
const STEADY = C('', 'Bike or rower', 'Bike', 'Steady', 15, { label: 'After lifting: 15 min steady, breathing hard but in control' });
const HARD = C('', 'Bike or rower intervals', 'Bike', 'Intervals', 12, { hard: true, label: 'After lifting: 1 min hard, 1 min easy × 6 rounds' });
const lifting = (title, area, lifts, finish = STEADY) => ({ title, muscles: AREAS[area].split(' '), items: [...lifts, finish] });
const BENCH = V('Bench press', 4, '8', ['DB bench press', 'Incline bench press'], { startWeight: 185 }), CALVES = V('Calf raises', 3, '15'), LATERAL = V('Lateral raises', 3, '12');
const PUSH_A = [BENCH, V('Overhead press', 4, '8', ['DB shoulder press', 'Landmine press', 'Push press']), V('Incline DB press', 3, '10', ['Dips']), LATERAL, V('Tricep pushdown', 3, '12', ['Skull crushers'])];
const PUSH_B = [V('Overhead press', 4, '8', ['DB shoulder press', 'Landmine press', 'Push press']), V('Incline bench press', 4, '8', ['DB bench press', 'Incline DB press']), V('Dips', 3, '8', ['Push-ups', 'Weighted push-ups']), LATERAL, V('Skull crushers', 3, '10', ['Tricep pushdown'])];
const PULL_A = [V('Assisted pull-up', 4, '6', ['Lat pulldown', 'Chin-ups']), V('Barbell row', 4, '8', ['DB row', 'Seated cable row']), V('Face pulls', 3, '12', ['Rear delt fly']), V('Bicep curls', 3, '10', ['Hammer curls']), V('Farmer carry', 3, '60 ft', ['Front rack carry'])];
const PULL_B = [V('Row', 4, '10', ['Seated cable row', 'DB row']), V('Lat pulldown', 4, '10', ['Assisted pull-up', 'Inverted row']), V('Rear delt fly', 3, '12', ['Face pulls']), V('Hammer curls', 3, '10', ['Bicep curls']), V('Suitcase carry', 3, '60 ft', ['Sandbag carry'])];
const LEGS_A = [V('Back squat', 4, '8', ['Leg press', 'Goblet squat']), V('Romanian deadlift', 4, '8', ['Hip thrust', 'Single-leg RDL']), V('Walking lunges', 3, '10', ['Bulgarian split squat']), V('Hamstring curl', 3, '12', ['Glute bridge']), CALVES, V('Hanging knee raise', 3, '12', ['Cable crunch'])];
const LEGS_B = [V('Trap bar deadlift', 4, '6', ['Deadlift', 'Hip thrust']), V('Front squat', 4, '8', ['Leg press', 'Goblet squat']), V('Weighted step-ups', 3, '10', ['Reverse lunges']), V('Leg extension', 3, '12'), CALVES, V('Plank', 3, '60 sec', ['Side plank', 'Dead bug'])];
const UPPER_A = [BENCH, V('Barbell row', 4, '8', ['DB row', 'Seated cable row']), V('Overhead press', 3, '8', ['DB shoulder press', 'Landmine press']), V('Assisted pull-up', 3, '6', ['Lat pulldown', 'Chin-ups']), V('Bicep curls', 3, '10', ['Hammer curls']), V('Tricep pushdown', 3, '12', ['Skull crushers'])];
const UPPER_B = [V('Incline bench press', 4, '8', ['Incline DB press', 'DB bench press']), V('Lat pulldown', 4, '10', ['Assisted pull-up', 'Inverted row']), V('DB shoulder press', 3, '10', ['Landmine press', 'Push press']), V('Seated cable row', 3, '10', ['Row', 'DB row']), LATERAL, V('Farmer carry', 3, '60 ft', ['Suitcase carry'])];
const WALK = WEEK_PLAN[4], REST = WEEK_PLAN[0], CARDIO = { ...WEEK_PLAN[6], fiveDayOnly: true };
const weekOf = (id, days) => Object.fromEntries(days.map((d, i) => { // keys are per split and day, so a swap on one never lands on another
  const day = (i + 1) % 7;
  return [day, d.muscles ? { ...d, items: d.items.map((it, n) => ({ ...it, key: `${id}${day}-${n}` })) } : d];
}));
export const SPLITS = {
  full: { name: 'Full body', about: 'Everything, a few times a week, plus a firefighter circuit. The best fit for CPAT training.', week: WEEK_PLAN },
  ul: { name: 'Upper / lower', about: '4 lifting days: each half of the body twice a week.', week: weekOf('ul', [lifting('Upper A', 'upper', UPPER_A), lifting('Lower A', 'legs', LEGS_A), WALK, lifting('Upper B', 'upper', UPPER_B, HARD), lifting('Lower B', 'legs', LEGS_B), CARDIO, REST]) },
  ppl: { name: 'Push / pull / legs', about: '3 lifting days, then a firefighter circuit and hard cardio.', week: weekOf('ppl', [lifting('Push', 'push', PUSH_A), lifting('Pull', 'pull', PULL_A), lifting('Legs', 'legs', LEGS_A), WALK, WEEK_PLAN[5], CARDIO, REST]) },
  ppl6: { name: 'Push / pull / legs ×2', about: '6 lifting days, each area twice a week. A lot of training: best if you already lift often.', week: weekOf('ppl6', [lifting('Push A', 'push', PUSH_A), lifting('Pull A', 'pull', PULL_A, HARD), lifting('Legs A', 'legs', LEGS_A), lifting('Push B', 'push', PUSH_B), lifting('Pull B', 'pull', PULL_B, HARD), lifting('Legs B', 'legs', LEGS_B), REST]) },
  pplul: { name: 'PPL + upper / lower', about: '5 lifting days: push, pull, legs, then upper and lower.', week: weekOf('pplul', [lifting('Push', 'push', PUSH_A), lifting('Pull', 'pull', PULL_A, HARD), lifting('Legs', 'legs', LEGS_A), WALK, lifting('Upper', 'upper', UPPER_B, HARD), lifting('Lower', 'legs', LEGS_B), REST]) },
  fb: { name: 'Front / back', about: '4 lifting days: quads, chest, front shoulders and biceps, then hamstrings, glutes, back and triceps.', week: weekOf('fb', [
    lifting('Front A', 'front', [V('Back squat', 4, '8', ['Leg press', 'Goblet squat']), BENCH, V('DB shoulder press', 3, '10', ['Landmine press']), V('Leg extension', 3, '12'), V('Bicep curls', 3, '10'), V('Hanging knee raise', 3, '12', ['Cable crunch'])]),
    lifting('Back A', 'back', [V('Romanian deadlift', 4, '8', ['Hip thrust', 'Single-leg RDL']), V('Barbell row', 4, '8', ['DB row']), V('Assisted pull-up', 3, '6', ['Lat pulldown', 'Chin-ups']), V('Hamstring curl', 3, '12'), V('Tricep pushdown', 3, '12'), V('Farmer carry', 3, '60 ft', ['Suitcase carry'])]), WALK,
    lifting('Front B', 'front', [V('Front squat', 4, '8', ['Bulgarian split squat']), V('Incline DB press', 4, '10', ['Incline bench press']), V('Overhead press', 3, '8', ['Push press']), V('Reverse lunges', 3, '10', ['Weighted step-ups']), V('Hammer curls', 3, '10'), V('Plank', 3, '60 sec', ['Side plank', 'Dead bug'])], HARD),
    lifting('Back B', 'back', [V('Trap bar deadlift', 4, '6', ['Deadlift']), V('Lat pulldown', 4, '10', ['Inverted row']), V('Seated cable row', 3, '10', ['Row']), V('Rear delt fly', 3, '12', ['Face pulls']), V('Skull crushers', 3, '10'), CALVES]), CARDIO, REST]) },
  bro: { name: 'One area a day', about: '5 lifting days: chest, back, legs, shoulders, then arms and core. Also called a bro split.', week: weekOf('bro', [
    lifting('Chest', 'chest', [BENCH, V('Incline DB press', 4, '10'), V('Dips', 3, '8'), V('Push-ups', 3, '15', ['Weighted push-ups'])]),
    lifting('Back', 'upperback', [V('Deadlift', 3, '5', ['Trap bar deadlift']), V('Assisted pull-up', 4, '6', ['Lat pulldown', 'Chin-ups']), V('Barbell row', 4, '8', ['DB row', 'Seated cable row']), V('Back extension', 3, '12'), V('Farmer carry', 3, '60 ft', ['Front rack carry'])], HARD),
    lifting('Legs', 'legs', LEGS_A), lifting('Shoulders', 'shoulders', [V('Overhead press', 4, '8', ['Push press']), V('DB shoulder press', 3, '10', ['Landmine press']), LATERAL, V('Rear delt fly', 3, '12', ['Face pulls']), V('Suitcase carry', 3, '60 ft', ['Overhead carry'])], HARD),
    lifting('Arms and core', 'arms', [V('Bicep curls', 3, '10'), V('Skull crushers', 3, '10'), V('Hammer curls', 3, '10'), V('Tricep pushdown', 3, '12'), V('Cable crunch', 3, '12', ['Hanging knee raise']), V('Side plank', 3, '45 sec')]), WALK, REST]) },
  arnold: { name: 'Arnold split', about: '6 lifting days: chest and back, shoulders and arms, legs, twice a week. A lot of training.', week: weekOf('arnold', [1, 2].flatMap(n => [
    lifting(`Chest and back ${'AB'[n - 1]}`, 'chestback', [BENCH, V('Barbell row', 4, '8', ['DB row', 'Seated cable row']), V('Incline DB press', 3, '10', ['Dips']), V('Lat pulldown', 3, '10', ['Assisted pull-up', 'Chin-ups'])]),
    lifting(`Shoulders and arms ${'AB'[n - 1]}`, 'shouldersarms', [V('Overhead press', 4, '8', ['DB shoulder press', 'Push press']), LATERAL, V('Rear delt fly', 3, '12', ['Face pulls']), V('Bicep curls', 3, '10', ['Hammer curls']), V('Tricep pushdown', 3, '12', ['Skull crushers']), V('Farmer carry', 3, '60 ft', ['Suitcase carry'])], HARD),
    lifting(`Legs ${'AB'[n - 1]}`, 'legs', n === 1 ? LEGS_A : LEGS_B)]).concat(REST)) },
};
// settings.splits = [{ id, from }], oldest first. Each split starts on its first day at `from`; days before it keep the split they had.
export function splitOn(settings, date) {
  const s = (settings.splits ?? []).filter(x => SPLITS[x.id] && x.from <= date).at(-1);
  return s ?? { id: 'full', from: '' };
}
export function chooseSplit(settings, id, from) {
  const kept = (settings.splits ?? []).filter(s => s.from < from);
  return (kept.at(-1)?.id ?? 'full') === id ? kept : [...kept, { id, from }]; // changing your mind the same day leaves no trace
}
// Weekly targets that a split can actually reach: how many of its days train each area. Full body keeps GROUPS' own.
export function splitTargets(id, days = 5) {
  if (id === 'full' || !SPLITS[id]) return {};
  const week = Object.values(SPLITS[id].week).filter(d => !(d.fiveDayOnly && days === 4)).map(d => d.items.filter(i => !i.optional));
  return Object.fromEntries(GROUPS.map(g => [g.id, Math.min(g.id === 'cardio' ? 3 : 7, Math.max(1, week.filter(items => items.some(i => i.group === g.id || (g.id === 'cardio' && i.kind === 'cardio'))).length))]));
}
export const planWeek = (dateStr, planStart) => Math.max(1, Math.floor((Date.parse(dateStr) - Date.parse(planStart)) / (7 * 864e5)) + 1);

const weekday = dateStr => new Date(dateStr + 'T12:00').getDay();
// Which plan day a date gets. A workout day with nothing logged is repeated the next day, pushing the rest back.
// Rest days always pass, today and later are assumed to get done, and dates before SHIFT_FROM keep the calendar plan.
const SHIFT_FROM = '2026-12-28';
export function planSlot(date, today, settings, logged) {
  const { id, from } = splitOn(settings, date), plan = SPLITS[id].week;
  const start = [settings.planStart, SHIFT_FROM, from].sort().at(-1);
  if (date < start) return { day: weekday(date), week: planWeek(date, settings.planStart), movedFrom: null, missed: false };
  const dayAt = n => (n + 1) % 7; // the plan's week starts on Monday
  const missedOn = (d, n) => d < today && !logged.has(d) && !plan[dayAt(n)].rest && !(plan[dayAt(n)].fiveDayOnly && settings.days === 4);
  let n = 0, movedFrom = null;
  for (let d = start; d < date; d = shift(d, 1)) {
    if (missedOn(d, n)) movedFrom ??= d; else { n++; movedFrom = null; }
  }
  return { day: dayAt(n), week: planWeek(start, settings.planStart) + Math.floor(n / 7), movedFrom, missed: missedOn(date, n) };
}

// The plan for a date, adjusted for 4/5-day weeks, the week number and what the shins allow.
export function planFor(dateStr, settings, shin, { day, week } = { day: weekday(dateStr), week: planWeek(dateStr, settings.planStart) }) {
  const { id: split } = splitOn(settings, dateStr), base = SPLITS[split].week[day];
  const p = { day, week, ...base, items: base.items.map(i => ({ ...i })) };
  if (base.fiveDayOnly && settings.days === 4) return { ...p, title: 'Rest (4-day week)', rest: true, skipped: true, items: [] };
  if (base.hard) { const rounds = Math.min(12, 8 + week - 1); Object.assign(p.items[0], { rounds, minutes: rounds * 3, label: `1 min hard, 2 min easy × ${rounds} rounds` }); }
  if (split !== 'full' && shin?.latest?.pain > 0) p.items = p.items.filter(i => i.name !== 'Calf raises');
  // run intervals in place of easy cardio once running unlocks (full body: Tue + Thu; other splits: the walk day)
  if (shin?.runUnlocked && (split === 'full' ? day === 2 || day === 4 : base === WALK) && !(day === 2 && settings.days === 4))
    p.items = [C(day === 2 ? 'run2' : 'run4', 'Jog / walk intervals', 'Run', 'Intervals', 24, { label: '1 min jog, 2 min walk × 8 rounds' })];
  if (base.circuit) {
    const swap = !settings.sled || (shin?.latest?.pain > 0);
    if (swap) Object.assign(p.items[0], { name: 'Rower intervals', label: !settings.sled ? 'Rower in place of sled (no sled)' : 'Rower in place of sled (shins hurt)', reps: '1 min' });
  }
  return p;
}

// ---------- varying the plan ----------
const LOW_IMPACT = ['Bike', 'Rower', 'Assault bike']; // kind to shins
const FOCUS = { chest: ['DB bench press'], upperchest: ['Incline DB press', 'Incline bench press'], frontdelt: ['DB shoulder press'], sidedelt: ['Lateral raises'], reardelt: ['Rear delt fly', 'Face pulls'], biceps: ['Bicep curls', 'Hammer curls'], triceps: ['Tricep pushdown', 'Skull crushers'],
  abs: ['Cable crunch', 'Hanging knee raise'], obliques: ['Pallof press', 'Russian twist'], lats: ['Lat pulldown'], midback: ['Seated cable row'], lowerback: ['Back extension'], glutes: ['Hip thrust', 'Glute bridge'],
  quads: ['Leg extension', 'Goblet squat'], hamstrings: ['Hamstring curl'], calves: ['Calf raises'] };
// Fits a plan day to what was logged before it (today's own log is ignored so the plan can't change mid-workout):
// the main lift, unless it was done in the last 10 days, then the version done longest ago; nothing that hits a muscle
// that needs rest; one extra exercise for the least-worked muscle; and the cardio machine used longest ago.
// `avoid` = exercises ruled out, `taken` = exercises already chosen through a swap.
export function varyDay(p, date, workouts, cardio, { avoid = [], taken = [], shinPain = false, sled = false } = {}) {
  if (date < SHIFT_FROM) return p;
  const ws = workouts.filter(w => w.date < date), cs = cardio.filter(c => c.date < date), status = muscleStatus(ws, cs, date);
  const lastDone = {};
  const saw = (name, d) => { if (!(lastDone[norm(name)] > d)) lastDone[norm(name)] = d; };
  for (const w of ws) for (const x of w.exercises) saw(x.name, w.date);
  for (const c of cs) { saw(c.type, c.date); for (const m of c.moves ?? []) saw(m.name, c.date); }
  const oldest = names => [...names].sort((a, b) => (lastDone[norm(a)] ?? '').localeCompare(lastDone[norm(b)] ?? ''))[0];
  const mains = name => worked(name, groupOf(name))[0];
  const used = new Set([...avoid, ...taken].map(norm)), covered = new Set(taken.flatMap(mains)), free = name => !used.has(norm(name));
  const choose = (it, name, extra) => { used.add(norm(name)); mains(name).forEach(m => covered.add(m));
    return name === it.name ? { ...it, ...extra } : { ...it, name, group: groupOf(name) ?? it.group, reps: fitReps(name, it.group, it.reps), startWeight: undefined, ...extra }; };
  const focus = (it, why) => {
    const ms = Object.keys(FOCUS).filter(m => (!p.muscles || p.muscles.includes(m)) && status[m].status !== 'rest' && !covered.has(m) && !(m === 'calves' && shinPain) && FOCUS[m].some(free))
      .sort((a, b) => status[a].sets - status[b].sets).slice(0, 3); // three least worked, then whichever exercise is most overdue
    const name = oldest(ms.map(m => oldest(FOCUS[m].filter(free)))), m = ms.find(m => FOCUS[m].includes(name));
    return m && choose(it, name, { sets: 3, reps: '12', label: undefined, why: why ?? `Extra for ${MUSCLES[m].toLowerCase()}: not worked much lately` });
  };
  // a split puts a week's sets for an area into a day or two on purpose, so there only a hard session the day before counts
  const needsRest = m => p.muscles ? status[m].recent >= 6 : status[m].status === 'rest';
  const planned = p.items.map(it => {
    if (it.kind !== 'lift') return it;
    const pool = [it.name, ...(it.vary ?? [])].filter(free), rested = pool.filter(n => !mains(n).some(needsRest));
    if (rested.length) return choose(it, rested[0] === it.name && !(lastDone[norm(it.name)] >= shift(date, -10)) ? it.name : oldest(rested.length > 1 ? rested.filter(n => n !== it.name) : rested));
    // a split day keeps its own lifts and does less of them: leg day without squats isn't leg day
    if (p.muscles && pool.length) return choose(it, pool[0], { sets: Math.min(2, it.sets), why: 'Worked hard yesterday, so fewer sets today' });
    return { ...it, blocked: true };
  });
  // extras go last so they fill whatever the main lifts leave uncovered
  const items = planned.map(({ blocked, ...it }) => blocked ? focus(it, `Instead of ${it.name.toLowerCase()}, which needs a break`) : it).filter(Boolean);
  if (items.some(it => it.kind === 'lift')) {
    const extra = focus({ key: 'focus', kind: 'lift' });
    if (extra) items.splice(items.findLastIndex(it => it.kind === 'lift') + 1, 0, extra);
  }
  // the hard cardio day opens with a circuit and does half the intervals after it
  if (p.hard) {
    const it = items[0], rounds = Math.ceil(it.rounds / 2);
    items[0] = { ...it, rounds, minutes: rounds * 3, label: `After the circuit: 1 min hard, 2 min easy × ${rounds} rounds` };
    items.unshift({ key: 'circuit', kind: 'cardio', type: 'Circuit', name: 'Circuit', style: 'HIIT', hard: true, minutes: 20, rounds: 3,
      moves: buildCircuit(ws, cs, date, { avoid, shinPain, sled, random: seeded(date) }) });
  }
  return { ...p, title: p.hard ? 'Circuit + intervals' : p.title, items: items.map(it => {
    if (it.kind !== 'cardio' || it.type !== 'Bike') return it;
    const type = oldest(LOW_IMPACT);
    return { ...it, type, name: it.style === 'Intervals' ? `${type} intervals` : type };
  }) };
}

// ---------- circuits ----------
// The same "random" numbers every time for the same date, so a planned circuit doesn't change each time the page draws.
const seeded = text => { let h = [...text].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 1 | 0; return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; }; };
// What a circuit is built from: one exercise per slot, reps light enough to go straight to the next.
export const CIRCUIT = {
  legs: { 'Goblet squat': '12', 'Bodyweight squat': '20', 'Walking lunges': '10', 'Reverse lunges': '10', 'Step-ups': '10', 'DB thruster': '10', 'Jump squat': '12', 'Wall sit': '30 sec' },
  push: { 'Push-ups': '12', 'DB shoulder press': '10', 'DB bench press': '10', 'Bench dips': '12', 'Pike push-ups': '8', 'Push press': '8' },
  cardio: { Burpees: '8', 'Battle ropes': '30 sec', 'Med ball slams': '12', 'Sledgehammer strikes': '20', 'Farmer carry': '60 ft', 'Sandbag carry': '60 ft', 'Rower intervals': '60 sec', 'Jump rope': '45 sec', 'Box jumps': '10', 'Sled push': '60 ft' },
  pull: { 'DB row': '10', 'Inverted row': '10', 'TRX row': '10', 'Renegade row': '8', 'Lat pulldown': '12', 'Assisted pull-up': '6' },
  hinge: { 'Kettlebell swing': '15', 'Kettlebell deadlift': '12', 'DB Romanian deadlift': '10', 'Glute bridge': '15', 'DB snatch': '8' },
  core: { Plank: '30 sec', 'Sit-ups': '15', 'Russian twist': '20', 'Bicycle crunch': '20', 'Hollow hold': '20 sec', 'Dead bug': '10', 'Mountain climbers': '30 sec' },
};
const JARRING = /jump|burpee|mountain climb/i; // hard on shins
const slotOf = (name, group) => Object.keys(CIRCUIT).find(s => Object.keys(CIRCUIT[s]).some(n => norm(n) === norm(name))) ?? (CIRCUIT[group] ? group : 'cardio');
// One exercise for a slot: nothing in `taken`, nothing ruled out, a muscle that needs rest only if there's no other
// choice, then the one done longest ago (chance decides between equals).
function pickMove(slot, workouts, cardio, date, { taken = [], avoid = [], shinPain = false, sled = false, random = Math.random } = {}) {
  const out = new Set([...taken, ...avoid].map(norm)), status = muscleStatus(workouts, cardio, date), last = {};
  const saw = (name, d) => { if (!(last[norm(name)] > d)) last[norm(name)] = d; };
  for (const w of workouts) for (const x of w.exercises) saw(x.name, w.date);
  for (const c of cardio) for (const m of c.moves ?? []) saw(m.name, c.date);
  const all = Object.keys(CIRCUIT[slot]).filter(n => !out.has(norm(n)) && !(shinPain && JARRING.test(n)) && (sled || !/sled p/i.test(n)));
  const rested = all.filter(n => !worked(n, groupOf(n))[0].some(m => status[m]?.status === 'rest'));
  const name = (rested.length ? rested : all).map(n => [n, last[norm(n)] ?? '', random()]).sort((a, b) => a[1].localeCompare(b[1]) || a[2] - b[2])[0]?.[0];
  if (!name) return null;
  const before = [...cardio].sort((a, b) => b.date.localeCompare(a.date)).flatMap(c => c.moves ?? []).find(m => norm(m.name) === norm(name)); // your numbers from the last circuit
  return { name, group: groupOf(name) ?? '', reps: before?.reps || CIRCUIT[slot][name], weight: before?.weight ?? null };
}
// A whole circuit, one exercise per slot. `taken` = names to leave out, so asking again gives a different one.
export function buildCircuit(workouts, cardio, date, opts = {}) {
  return Object.keys(CIRCUIT).map(s => pickMove(s, workouts, cardio, date, opts) ?? pickMove(s, workouts, cardio, date, { ...opts, taken: [] })).filter(Boolean);
}
// Something else that does the same job as moves[i]. `seen` = what has already been offered in its place.
export function swapMove(moves, i, workouts, cardio, date, { seen = [], ...opts } = {}) {
  const others = moves.map(m => m.name), slot = slotOf(moves[i].name, moves[i].group);
  return pickMove(slot, workouts, cardio, date, { ...opts, taken: [...others, ...seen] }) ?? pickMove(slot, workouts, cardio, date, { ...opts, taken: others });
}
export const circuitText = c => c.moves?.length ? `${c.rounds || 1} round${c.rounds > 1 ? 's' : ''}: ${c.moves.map(m => [m.name, m.reps && `× ${m.reps}`, m.weight && `@ ${m.weight} lb`].filter(Boolean).join(' ')).join(', ')}` : '';

// ---------- shins ----------
// Stairs: unlocked while the latest rating is 0. Running: after 7 straight logged days at 0.
export function shinStatus(log, today) {
  const byDate = new Map(log.map(x => [x.date, x])), latest = [...log].filter(x => x.date <= today).sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null;
  let streak = 0;
  for (let d = byDate.has(today) ? today : shift(today, -1); byDate.get(d)?.pain === 0; d = shift(d, -1)) streak++;
  // days in a row with pain, counting back from the latest rating
  let painDays = 0, first = null;
  for (const x of [...log].filter(x => x.date <= today).sort((a, b) => b.date.localeCompare(a.date))) { if (x.pain > 0) { first = x.date; painDays++; } else break; }
  const painSpan = first ? (Date.parse(latest.date) - Date.parse(first)) / 864e5 + 1 : 0;
  // was there ever a 7-day pain-free run before the latest rating?
  const sorted = [...log].filter(x => x.date < (latest?.date ?? today)).sort((a, b) => a.date.localeCompare(b.date));
  let run = 0, everUnlocked = false, prev = null;
  for (const x of sorted) {
    run = x.pain !== 0 ? 0 : prev?.pain === 0 && shift(prev.date, 1) === x.date ? run + 1 : 1;
    if (run >= 7) everUnlocked = true;
    prev = x;
  }
  const reasons = [];
  if (latest?.spot) reasons.push('pain is in one small spot on the bone');
  if (latest?.limp) reasons.push("you're limping");
  if (latest?.pain > 0 && painSpan > 14) reasons.push('pain has lasted more than 2 weeks');
  if (latest?.pain > 0 && everUnlocked) reasons.push('pain came back after you restarted');
  return {
    latest, streak, painDays,
    stairsUnlocked: latest?.pain === 0,
    runUnlocked: streak >= 7,
    sameDay: !!latest && latest.pain >= 7 && !!(latest.tight || latest.numb || latest.weak),
    checkIt: reasons,
  };
}

// ---------- daily nutrition / caffeine ----------
export const PROTEIN = [160, 200];
// One energy drink OR 2-3 small coffees a day; last one 8+ hours before bed.
export function caffeineCheck(day, bedtime = '23:00') {
  const e = day?.energy || 0, c = day?.coffee || 0, notes = [];
  if (e > 1 || c > 3 || (e && c)) notes.push('Over the daily limit (1 energy drink OR 2–3 small coffees)');
  if (day?.lastCaffeine && (e || c)) {
    const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
    const gap = (toMin(bedtime) - toMin(day.lastCaffeine) + 1440) % 1440;
    if (gap < 8 * 60) notes.push(`Last caffeine was ${Math.floor(gap / 60)}h ${gap % 60}m before bed (aim for 8+)`);
  }
  return notes;
}

// ---------- food ----------
// "2 eggs" -> 2 × eggs; "8 oz steak", "200g rice" and "1.5 cups of milk" also carry a unit.
export function parseFood(text) {
  // number words, but sizes that belong to the food's name stay in it: "6 inch sub", "10 piece nuggets", "2% milk"
  const t = String(text).trim().replace(/^(half|one|two|three|four|five|six|an?)\s+(?:(?:an?|of)\s+)*/i, (_, w) => `${{ half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }[w.toLowerCase()] ?? 1} `);
  if (/^\d+\s*(?:-|"|”|%|in\b|inch|pc|piece|pack|ct\b|count)/i.test(t)) return { qty: null, unit: null, query: t };
  const [, qty, unit, rest] = t.match(/^(?:(\d*\.?\d+)\s*(?:(g|grams?|oz|ounces?|cups?|slices?|tbsp|tablespoons?|tsp|teaspoons?)\s+(?:of\s+)?)?)?(.*)$/i);
  const u = unit?.toLowerCase().replace(/s$/, '');
  return { qty: Number(qty) > 0 ? Number(qty) : null, unit: { gram: 'g', ounce: 'oz', tbsp: 'tablespoon', tsp: 'teaspoon' }[u] ?? u ?? null, query: rest.trim() };
}
const WEIGHTS = [{ label: 'g', grams: 1 }, { label: 'oz', grams: 28.35 }];
const num = v => Number.isFinite(Number(v)) && v != null ? Math.max(0, Number(v)) : null;
const food100 = (kcal, protein, carbs, fat) => {
  const [p, c, f] = [protein, carbs, fat].map(v => num(v) ?? 0);
  return { kcal: num(kcal) ?? p * 4 + c * 4 + f * 9, protein: p, carbs: c, fat: f };
};
// Both sources give nutrients per 100 g (or 100 ml).
export function fromUSDA(x) {
  const n = Object.fromEntries((x.foodNutrients ?? []).map(i => [i.nutrientId, i.value])), size = num(x.servingSize);
  const portions = (x.foodMeasures ?? []).filter(m => m.gramWeight > 0)
    .map(m => ({ label: /not specified/i.test(m.disseminationText) ? 'typical serving' : m.disseminationText, grams: m.gramWeight }));
  if (size) portions.push({ label: `serving${x.householdServingFullText ? ` (${x.householdServingFullText.toLowerCase()})` : ''}`, grams: size });
  return { source: 'B', weighed: true, name: x.description, brand: x.brandName || x.brandOwner || '', per100: food100(n[1008], n[1003], n[1005], n[1004]), portions: [...portions, ...WEIGHTS] };
}
export function fromOFF(x) {
  const n = x.nutriments ?? {}, size = num(x.serving_quantity);
  if (!x.product_name || num(n['energy-kcal_100g']) == null) return null;
  return { source: 'O', weighed: true, name: x.product_name, brand: [x.brands ?? []].flat().join(', ').replace(/\bxx:/g, ''), per100: food100(n['energy-kcal_100g'], n.proteins_100g, n.carbohydrates_100g, n.fat_100g),
    portions: [...(size > 1 ? [{ label: 'serving', grams: size }] : []), ...WEIGHTS] };
}
// Which portion the typed text most likely means: its unit, then "1 egg" for "2 eggs", then a typical serving.
export function pickPortion(portions, { qty, unit, query }) {
  const find = f => portions.findIndex(f), size = query.match(/\b(small|medium|large)\b/i)?.[1].toLowerCase(), stem = norm(query).split(/\s+/).at(-1).replace(/s$/, '');
  const tries = [unit && (p => /^(g|oz)$/.test(unit) ? p.label === unit : p.label.toLowerCase().includes(unit)), qty && stem && (p => p.label.toLowerCase().includes(stem)),
    size && (p => p.label.toLowerCase().includes(size)), p => p.label === 'item' || /^(typical )?serving/.test(p.label), p => /^1 /.test(p.label)];
  for (const [k, t] of tries.entries()) { const i = t ? find(t) : -1; if (i >= 0) return { i, qty: unit && k > 0 ? 1 : qty ?? 1 }; } // "8 oz" of something not sold by weight is one, not eight
  return find(p => p.label === 'g') === 0 ? { i: 0, qty: 100 } : { i: 0, qty: qty ?? 1 };
}
// A food the user saved, in the shape a looked-up one has, so amounts work the same way.
export const ownFood = f => ({ source: 'Y', brand: '', name: f.name, own: f.id, full: true, weighed: false,
  per100: { kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat }, portions: [{ label: f.amount || '1 serving', grams: 100 }] });
// Saved foods go ahead of looked-up ones, except when they only share words with a lookup that fits ("chicken" isn't "Mom's chicken soup").
export function withOwn(saved, foods, text, parsed, asked) {
  const is = q => f => norm(f.name) === norm(q), want = norm(parsed.query).split(/\s+/).filter(Boolean);
  const typed = saved.find(is(text)), exact = typed ?? saved.find(is(parsed.query));
  const own = saved.filter(f => f === exact || want.every(w => norm(f.name).includes(w))).sort((a, b) => (b === exact) - (a === exact)).map(ownFood);
  if (!own.length) return { foods, asked };
  if (!exact && foods[0]?.full) return { foods: [foods[0], ...own, ...foods.slice(1)], asked };
  return { foods: [...own, ...foods], asked: typed ? { qty: null, unit: null, query: text } : parsed };
}
export const portionMacros = (per100, grams) => Object.fromEntries(Object.entries(per100).map(([k, v]) => [k, Math.round(v * grams / 100)]));
// Everything burned from..to, whole days, today included and later days not. `fed` is eaten against burned on the days
// with food logged; the others stay out of it, or they'd look like fasting.
const DIGESTION = 0.08; // of what you eat; mixed meals cost about 10%
export function energyBalance(food, from, to, today, aliveOn, movingOn, workoutOn) {
  const r = Math.round, t = { maintenance: 0, burned: 0, fed: { days: 0, eaten: 0, burned: 0 } };
  for (let d = from; d <= to && d <= today; d = shift(d, 1)) {
    const rest = aliveOn(d), eaten = foodTotals(food, d).kcal;
    const maintenance = r(rest + movingOn(d) + DIGESTION * Math.max(eaten, rest)); // food not logged: assume you ate at least what resting burns
    const burned = maintenance + r(workoutOn(d));
    t.maintenance += maintenance; t.burned += burned;
    if (food.some(f => f.date === d)) { t.fed.days++; t.fed.eaten += r(eaten); t.fed.burned += burned; }
  }
  return t;
}
export const foodTotals = (food, from, to = from) => food.filter(f => f.date >= from && f.date <= to)
  .reduce((t, f) => { for (const k of Object.keys(t)) t[k] += f[k] || 0; return t; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
