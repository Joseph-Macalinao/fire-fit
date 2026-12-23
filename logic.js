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
  const entries = new Map();
  for (const e of [...a.entries, ...b.entries]) if (!gone.has(e.id) && ids.has(e.metricId)) entries.set(e.id, e);
  return { metrics: live, entries: [...entries.values()], deleted };
}
