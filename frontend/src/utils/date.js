/**
 * Return today's date in local timezone formatted as YYYY-MM-DD.
 * Avoids UTC midnight off-by-one from Date.prototype.toISOString().
 */
export function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
