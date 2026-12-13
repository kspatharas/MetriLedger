type Sample = { recorded_at: string; value: number };

export function formatDuration(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  const parts = [];
  if (days) parts.push(days === 1 ? '1 μέρα' : days + ' μέρες');
  if (hours) parts.push(hours === 1 ? '1 ώρα' : hours + ' ώρες');
  if (rest) parts.push(rest === 1 ? '1 λεπτό' : rest + ' λεπτά');
  return parts.join(' ') || 'Κάτω από 1 λεπτό';
}

// History is newest first. Parse both timestamps in the device's local time zone.
export function withChanges<T extends Sample>(rows: T[]) {
  return rows.map((row, index) => {
    const previous = rows[index + 1];
    if (!previous) return { row, change: null };
    const elapsed = Date.parse(row.recorded_at) - Date.parse(previous.recorded_at);
    const minutes = Math.floor(elapsed / 60_000);
    return { row, change: { minutes, delta: row.value - previous.value } };
  });
}

export function parseReading(text: string) {
  const clean = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

export function localTime(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' +
    pad(date.getDate()) + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':00';
}

export function matches(text: string, query: string) {
  const normalize = (input: string) => input.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replaceAll('ς', 'σ');
  return normalize(text).includes(normalize(query.trim()));
}

export function inRange(timestamp: string, from?: string, until?: string) {
  const day = timestamp.slice(0, 10);
  return (!from || day >= from) && (!until || day <= until);
}
