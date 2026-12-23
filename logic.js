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
