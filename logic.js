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
  return { metrics: live, entries: union('entries').filter(e => ids.has(e.metricId)), workouts: union('workouts'), cardio: union('cardio'), liftGoals: union('liftGoals'), shin: union('shin'), daily: union('daily'),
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
    if (w.date >= start && w.date < shift(start, 7)) done[g] = (done[g] || 0) + 1;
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

// ---------- calories (deliberately low) ----------
// Low-end MET per activity, minus the 1 MET you'd burn resting anyway; load and extra effort are ignored.
// First match wins, so the more specific names come first.
const METS = [[/vest/i, 7], [/stair/i, 6], [/assault|air bike/i, 6], [/run|jog/i, 6], [/ruck|hike/i, 5.5], [/incline/i, 4.5], [/walk/i, 3],
  [/row/i, 4.8], [/bike|cycl/i, 4.8], [/swim/i, 5], [/elliptical/i, 4.5], [/jump rope/i, 7.5], [/sled/i, 5]];
const netKcal = (met, minutes, lb) => (met - 1) * (lb / 2.2046) * minutes / 60;
const roundDown = kcal => Math.floor(kcal / 5) * 5;
// shortcut: assumes 2 min per set including rest; use real session length if workouts ever log one
const liftKcal = (exercises, lb) => exercises.reduce((sum, x) => sum + netKcal(x.group === 'cardio' ? 5 : 3.5, (x.sets || 1) * 2, lb), 0);
const cardioKcal = (c, lb) => netKcal(METS.find(([re]) => re.test(c.type))?.[1] ?? 3.5, (c.seconds || 0) / 60, lb)
  * (c.style === 'Easy' || c.difficulty === 1 ? 0.85 : 1);
export const estimateKcal = ({ exercises = [], cardio = [] }, lb) =>
  roundDown(liftKcal(exercises, lb) + cardio.reduce((sum, c) => sum + cardioKcal(c, lb), 0));

// Totals for everything logged from one date through another, on the plan or not.
export function periodStats(workouts, cardio, from, to, workoutKcal, cardioKcal) {
  const inRange = x => x.date >= from && x.date <= to, sum = (xs, f) => xs.reduce((n, x) => n + f(x), 0);
  const ws = workouts.filter(inRange), cs = cardio.filter(inRange);
  return { workouts: ws.length, sets: sum(ws, w => sum(w.exercises, x => x.sets || 1)), sessions: cs.length,
    minutes: sum(cs, c => (c.seconds || 0) / 60), miles: sum(cs, c => c.distance || 0), kcal: sum(ws, workoutKcal) + sum(cs, cardioKcal) };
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

// Next-session advice, using the plan's rule: add 5 lb once every rep of every set was done
// (target = the plan's reps when given, else the reps you logged); otherwise hold the weight.
// Assisted exercises go the other way: 5 lb less assistance. Bodyweight: add a rep.
const isInt = r => /^\d+$/.test(String(r ?? '').trim());
export function advise(workouts, name, group = groupOf(name), targetReps = null) {
  const hist = [...workouts].sort((a, b) => a.date.localeCompare(b.date))
    .flatMap(w => w.exercises.filter(x => norm(x.name) === norm(name)).map(x => ({ ...x, date: w.date })));
  if (!hist.length) return null;
  const last = hist.at(-1), next = { sets: last.sets, reps: last.reps, weight: last.weight };
  const repsDone = last.setList?.length ? last.setList.map(st => st.reps) : Array(last.sets || 1).fill(last.reps);
  let why, step = 0;
  if (!repsDone.every(isInt)) why = last.reps ? 'Match last time and try to beat it' : 'Log reps next time to get advice';
  else if (!(last.weight > 0)) { next.reps = String(Math.max(...repsDone.map(Number)) + 1); why = 'Add a rep'; }
  else {
    const target = isInt(targetReps) ? +targetReps : +last.reps;
    if (repsDone.every(r => +r >= target)) {
      step = /assist/i.test(name) ? -Math.min(5, last.weight) : 5;
      why = step < 0 ? 'Every rep done: use 5 lb less assistance' : 'Every rep done: add 5 lb';
    } else why = `Missed some reps: stay at ${last.weight} lb until every rep is done`;
    next.weight = last.weight + step;
    if (isInt(targetReps)) next.reps = String(targetReps);
  }
  if (last.setList?.length) {
    const bodyweight = !(last.weight > 0) && repsDone.every(isInt);
    next.setList = last.setList.map(st => ({ reps: bodyweight ? String(+st.reps + 1) : isInt(targetReps) && last.weight > 0 ? String(targetReps) : st.reps,
      weight: st.weight != null ? st.weight + step : st.weight }));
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

// ---------- weekly plan (weeks 1-4) ----------
const L = (key, name, group, sets, reps, extra = {}) => ({ key, kind: 'lift', name, group, sets, reps, ...extra });
const C = (key, name, type, style, minutes, extra = {}) => ({ key, kind: 'cardio', name, type, style, minutes, ...extra });
export const WEEK_PLAN = {
  1: { title: 'Full Body A', items: [L('squat', 'Back squat', 'legs', 3, '8'), L('bench', 'Bench press', 'push', 3, '8', { startWeight: 185 }),
    L('row', 'Row', 'pull', 3, '10'), L('farmerA', 'Farmer carry', 'carry', 4, 'trip', { label: '4 trips' })] },
  2: { title: 'Easy cardio', fiveDayOnly: true, items: [C('easy', 'Bike or rower', 'Bike', 'Easy', 35, { label: '30–40 min, able to talk in full sentences' })] },
  3: { title: 'Full Body B', items: [L('rdl', 'Romanian deadlift', 'hinge', 3, '8'), L('ohp', 'Overhead press', 'push', 3, '8'),
    L('apu', 'Assisted pull-up', 'pull', 4, '6'), L('hang', 'Dead hang', 'carry', 3, 'max hold', { label: '3 sets, hold as long as you can' }),
    L('plank', 'Plank', 'core', 3, '40 sec')] },
  4: { title: 'Rest or walk', rest: true, items: [C('walk', 'Walk (optional)', 'Walk', 'Easy', 30, { optional: true })] },
  5: { title: 'Firefighter circuit', circuit: true, items: [L('sled', 'Sled push', 'cardio', 3, '1 length', { label: 'Push or drag', alt: 'Rower intervals' }),
    L('farmerF', 'Farmer carry', 'carry', 3, '1 trip'), L('facepull', 'Face pulls', 'pull', 3, '12'),
    L('kbdl', 'Kettlebell deadlift', 'hinge', 3, '10'), L('pushup', 'Push-ups', 'push', 3, '10')] },
  6: { title: 'Hard cardio', hard: true, items: [C('hard', 'Bike or rower intervals', 'Bike', 'Intervals', 18)] },
  0: { title: 'Rest', rest: true, items: [] },
};
export const planWeek = (dateStr, planStart) => Math.max(1, Math.floor((Date.parse(dateStr) - Date.parse(planStart)) / (7 * 864e5)) + 1);

// The plan for a date, adjusted for 4/5-day weeks, the week number and what the shins allow.
export function planFor(dateStr, settings, shin) {
  const day = new Date(dateStr + 'T12:00').getDay(), base = WEEK_PLAN[day], week = planWeek(dateStr, settings.planStart);
  const p = { day, week, ...base, items: base.items.map(i => ({ ...i })) };
  if (base.fiveDayOnly && settings.days === 4) return { ...p, title: 'Rest (4-day week)', rest: true, skipped: true, items: [] };
  if (base.hard) { const rounds = 6 + week - 1; Object.assign(p.items[0], { rounds, minutes: rounds * 3, label: `1 min hard, 2 min easy × ${rounds} rounds` }); }
  // twice-a-week run intervals in place of easy cardio once running unlocks (Tue + Thu)
  if (shin?.runUnlocked && (day === 2 || day === 4) && !(day === 2 && settings.days === 4))
    p.items = [C(day === 2 ? 'run2' : 'run4', 'Jog / walk intervals', 'Run', 'Intervals', 24, { label: '1 min jog, 2 min walk × 8 rounds' })];
  if (base.circuit) {
    const swap = !settings.sled || (shin?.latest?.pain > 0);
    if (swap) Object.assign(p.items[0], { name: 'Rower intervals', label: !settings.sled ? 'Rower in place of sled (no sled)' : 'Rower in place of sled (shins hurt)', reps: '1 min' });
  }
  return p;
}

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
