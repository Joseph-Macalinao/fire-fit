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
  return { metrics: live, entries: union('entries').filter(e => ids.has(e.metricId)), workouts: union('workouts'), cardio: union('cardio'), liftGoals: union('liftGoals'), deleted };
}

// ---------- workouts ----------
// Weekly targets in workouts that hit each area, for a 3x/week full-body plan.
export const GROUPS = [
  { id: 'legs', label: 'Legs', target: 3, exercises: ['Back squat', 'Front squat', 'Goblet squat', 'Walking lunges', 'Weighted step-ups', 'Bulgarian split squat', 'Box squat',
    'Reverse lunges', 'Leg press', 'Box jumps', 'Wall sit', 'Leg extension', 'Calf raises'] },
  { id: 'hinge', label: 'Posterior chain', target: 2, exercises: ['Deadlift', 'Trap bar deadlift', 'Romanian deadlift', 'Kettlebell swing', 'Hip thrust', 'Single-leg RDL',
    'Power clean', 'Good morning', 'Glute bridge', 'Back extension', 'Hamstring curl', 'Tire flip'] },
  { id: 'push', label: 'Push', target: 3, exercises: ['Bench press', 'Overhead press', 'Push-ups', 'Incline DB press', 'Dips', 'Push press', 'DB bench press',
    'Incline bench press', 'DB shoulder press', 'Landmine press', 'Weighted push-ups', 'Lateral raises', 'Tricep pushdown', 'Skull crushers'] },
  { id: 'pull', label: 'Pull', target: 3, exercises: ['Pull-ups', 'Barbell row', 'DB row', 'Lat pulldown', 'Chin-ups', 'Seated cable row', 'Inverted row',
    'Weighted pull-ups', 'Face pulls', 'Rope climb', 'Rear delt fly', 'Bicep curls', 'Hammer curls'] },
  { id: 'core', label: 'Core', target: 2, exercises: ['Plank', 'Hanging leg raise', 'Pallof press', 'Ab wheel', 'Dead bug', 'Side plank', 'Turkish get-up',
    'Hanging knee raise', 'Hollow hold', 'Russian twist', 'Cable crunch', 'Bird dog', 'Sit-ups'] },
  { id: 'carry', label: 'Carries & grip', target: 2, exercises: ['Farmer carry', 'Sandbag carry', 'Sled drag', 'Dead hang', 'Suitcase carry', 'Front rack carry',
    'Hose drag', 'Dummy drag', 'Overhead carry', 'Plate pinch', 'Wrist roller'] },
  { id: 'cardio', label: 'Conditioning', target: 3, exercises: ['Sled push', 'Battle ropes', 'Sledgehammer strikes', 'Assault bike sprints', 'Burpees',
    'Rower intervals', 'Stair climber (vest)', 'Jump rope'] },
];
export const CARDIO_TYPES = ['Run', 'Stair climber', 'Stair climber (weighted vest)', 'Incline walk', 'Ruck', 'Rower', 'Bike', 'Assault bike', 'Swim', 'Elliptical', 'Jump rope', 'Sled work'];
const norm = s => String(s).trim().toLowerCase();
export const groupOf = name => GROUPS.find(g => g.exercises.some(e => norm(e) === norm(name)))?.id ?? null;

const shift = (dateStr, days) => { const d = new Date(dateStr + 'T12:00'); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); };
export const weekStart = dateStr => shift(dateStr, -((new Date(dateStr + 'T12:00').getDay() + 6) % 7)); // Monday

// Groups ranked by what needs work: lowest share of weekly target first,
// pushed back if trained today or yesterday so it can recover.
export function recommend(workouts, today, cardio = []) {
  workouts = workouts.concat(cardio.map(c => ({ date: c.date, exercises: [{ group: 'cardio', sets: 1 }] })));
  const start = weekStart(today), yesterday = shift(today, -1);
  const done = {}, recent = {};
  for (const w of workouts) for (const g of new Set(w.exercises.map(x => x.group).filter(Boolean))) {
    // a workout counts once per area it trains, however many exercises or sets
    if (w.date >= start && w.date <= today) done[g] = (done[g] || 0) + 1;
    if (w.date >= yesterday && w.date <= today) recent[g] = true;
  }
  return GROUPS.map(g => {
    const d = done[g.id] || 0, ratio = d / g.target;
    return { ...g, done: d, ratio, recent: !!recent[g.id], score: ratio + (recent[g.id] ? 0.5 : 0) };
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
    const next = advise(workouts.filter(w => w.date <= today), name, g.id)?.next;
    return { name, group: g.id, sets: next?.sets ?? 3, reps: next?.reps ?? '', weight: next?.weight ?? null, ...(next?.setList ? { setList: next.setList } : {}) };
  });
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

// Next-session advice from the last time this exercise was done (simple progressive overload):
// <=5 reps: add weight · 6-11: add a rep · 12+: add weight, back to 8 · reps dropped at same weight: hold.
const isInt = r => /^\d+$/.test(String(r ?? '').trim());
export function advise(workouts, name, group = groupOf(name)) {
  const hist = [...workouts].sort((a, b) => a.date.localeCompare(b.date))
    .flatMap(w => w.exercises.filter(x => norm(x.name) === norm(name)).map(x => ({ ...x, date: w.date })));
  if (!hist.length) return null;
  const last = hist.at(-1), prev = hist.at(-2), next = { sets: last.sets, reps: last.reps, weight: last.weight };
  let why;
  if (!isInt(last.reps)) why = last.reps ? 'Match last time and try to beat it' : 'Log reps next time to get advice';
  else if (!(last.weight > 0)) { next.reps = String(+last.reps + 1); why = 'Add a rep'; }
  else {
    const reps = +last.reps, inc = /\b(db|dumbbell|kettlebell|kb)\b/i.test(name) || !['legs', 'hinge', 'carry'].includes(group) ? 5 : 10;
    if (prev && prev.weight === last.weight && isInt(prev.reps) && reps < +prev.reps) why = 'Reps dropped last time, so hold this weight';
    else if (reps <= 5) { next.weight = last.weight + inc; why = `Got ${reps} reps, so add ${inc} lb`; }
    else if (reps >= 12) { next.weight = last.weight + inc; next.reps = '8'; why = `Got ${reps} reps, so add ${inc} lb and drop to 8`; }
    else { next.reps = String(reps + 1); why = 'Same weight, add a rep (add weight once you reach 12)'; }
  }
  if (last.setList?.length) {
    // logged set by set: apply the same step to every set instead of copying the top set
    const dW = (next.weight ?? 0) - (last.weight ?? 0), repsChanged = next.reps !== last.reps;
    next.setList = last.setList.map(st => {
      const r = isInt(st.reps) ? +st.reps : null;
      const reps = repsChanged && r != null ? String(dW ? (r >= 12 ? 8 : r) : r + 1) : st.reps;
      return { reps, weight: st.weight != null && dW ? st.weight + dW : st.weight };
    });
    Object.assign(next, summarizeSets(next.setList));
  }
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
