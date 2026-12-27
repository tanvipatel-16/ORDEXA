// Date helpers — all local YYYY-MM-DD strings, no timezone surprises.
export const pad = (n) => String(n).padStart(2, '0');
export const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toStr(new Date());
export const addDays = (str, n) => { const d = parse(str); d.setDate(d.getDate() + n); return toStr(d); };
export const parse = (str) => { const [y, m, d] = str.split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtLong = (str) => parse(str).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtShort = (str) => parse(str).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

// Monday of the week containing str
export function weekStart(str) {
  const d = parse(str);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return toStr(d);
}
export const weekDays = (str) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(str), i));

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// Expression follows daily progress (design: Characters page).
export function expressionFor(pct, total) {
  if (!total) return 'Welcoming';
  if (pct >= 100) return 'Celebrating';
  if (pct >= 60) return 'Encouraging';
  if (pct >= 30) return 'Focused';
  if (pct > 0) return 'Thinking';
  return 'Calm';
}
