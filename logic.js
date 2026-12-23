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
    for (const x of [...(a[key] || []), ...(b[key] || [])]) if (!gone.has(x.id)) byId.set(x.id, x);
    return [...byId.values()];
  };
  return { metrics: live, entries: union('entries').filter(e => ids.has(e.metricId)), workouts: union('workouts'), deleted };
}

// ---------- workouts ----------
// Weekly set targets for a 3x/week full-body plan, weighted toward fireground work (carries, conditioning).
export const GROUPS = [
  { id: 'legs', label: 'Legs', target: 10, exercises: ['Back squat', 'Front squat', 'Goblet squat', 'Walking lunges', 'Weighted step-ups', 'Bulgarian split squat', 'Leg press'] },
  { id: 'hinge', label: 'Posterior chain', target: 8, exercises: ['Deadlift', 'Romanian deadlift', 'Kettlebell swing', 'Hip thrust', 'Good morning'] },
  { id: 'push', label: 'Push', target: 10, exercises: ['Bench press', 'Overhead press', 'Push-ups', 'Dips', 'Incline DB press'] },
  { id: 'pull', label: 'Pull', target: 10, exercises: ['Pull-ups', 'Barbell row', 'DB row', 'Lat pulldown', 'Face pulls'] },
  { id: 'core', label: 'Core', target: 8, exercises: ['Plank', 'Hanging leg raise', 'Pallof press', 'Ab wheel', 'Dead bug'] },
  { id: 'carry', label: 'Carries & grip', target: 4, exercises: ['Farmer carry', 'Sandbag carry', 'Sled drag', 'Dead hang'] },
  { id: 'cardio', label: 'Conditioning', target: 3, exercises: ['Stair climber (vest)', 'Run', 'Rower intervals', 'Sled push', 'Bike intervals'] },
];
const norm = s => String(s).trim().toLowerCase();
export const groupOf = name => GROUPS.find(g => g.exercises.some(e => norm(e) === norm(name)))?.id ?? null;

const shift = (dateStr, days) => { const d = new Date(dateStr + 'T12:00'); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); };
export const weekStart = dateStr => shift(dateStr, -((new Date(dateStr + 'T12:00').getDay() + 6) % 7)); // Monday

// Groups ranked by what needs work: lowest share of weekly target first,
// pushed back if trained today or yesterday so it can recover.
export function recommend(workouts, today) {
  const start = weekStart(today), yesterday = shift(today, -1);
  const done = {}, recent = {};
  for (const w of workouts) for (const x of w.exercises) {
    if (w.date >= start && w.date <= today) done[x.group] = (done[x.group] || 0) + x.sets;
    if (w.date >= yesterday && w.date <= today) recent[x.group] = true;
  }
  return GROUPS.map(g => {
    const d = done[g.id] || 0, ratio = d / g.target;
    return { ...g, done: d, ratio, recent: !!recent[g.id], score: ratio + (recent[g.id] ? 0.5 : 0) };
  }).sort((a, b) => a.score - b.score);
}

// A starter session: one exercise for each of the n groups furthest behind, rotating
// to one not done yet this week, prefilled with the numbers from last time.
export function suggestSession(workouts, today, n = 4) {
  const start = weekStart(today);
  const rows = workouts.filter(w => w.date <= today).sort((a, b) => a.date.localeCompare(b.date)).flatMap(w => w.exercises.map(x => ({ ...x, date: w.date })));
  return recommend(workouts, today).filter(r => r.ratio < 1).slice(0, n).map(g => {
    const usedThisWeek = new Set(rows.filter(x => x.date >= start).map(x => norm(x.name)));
    const name = g.exercises.find(e => !usedThisWeek.has(norm(e))) ?? g.exercises[0];
    const last = rows.filter(x => norm(x.name) === norm(name)).at(-1);
    return { name, group: g.id, sets: last?.sets ?? (g.id === 'cardio' ? 1 : 3), reps: last?.reps ?? '', weight: last?.weight ?? null };
  });
}
