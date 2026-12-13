const DAY = 86_400_000;

export type Period = 'day' | 'week' | 'month' | 'year';
export type BillingPeriod = Exclude<Period, 'week'>;
export type Tariff = {
  unit_price: number | null;
  fixed_cost: number | null;
  fixed_period: BillingPeriod;
};
type Reading = { recorded_at: string; value: number };

// Use the stored wall-clock times on a uniform calendar, including for legacy readings.
function calendarTime(timestamp: string) {
  return Date.parse(timestamp + 'Z');
}

export function dailyRates(readings: Reading[], scaling: number) {
  return readings.slice(0, -1).map((current, index) => {
    const previous = readings[index + 1];
    const time = calendarTime(current.recorded_at);
    const days = (time - calendarTime(previous.recorded_at)) / DAY;
    const delta = current.value - previous.value;
    return { time, timestamp: current.recorded_at, value: delta >= 0 && days > 0 ? delta * scaling / days : null };
  }).reverse();
}

function periodStart(time: number, period: Period) {
  const date = new Date(time);
  date.setUTCHours(0, 0, 0, 0);
  if (period === 'week') date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  if (period === 'month' || period === 'year') date.setUTCDate(1);
  if (period === 'year') date.setUTCMonth(0);
  return date.getTime();
}

function step(start: number, period: Period, count: number) {
  if (period === 'day' || period === 'week') return start + count * DAY * (period === 'week' ? 7 : 1);
  const date = new Date(start);
  date.setUTCMonth(date.getUTCMonth() + count * (period === 'year' ? 12 : 1));
  return date.getTime();
}

function billingPosition(time: number, period: BillingPeriod) {
  if (period === 'day') return time / DAY;
  const start = periodStart(time, period);
  const date = new Date(start);
  const index = period === 'year' ? date.getUTCFullYear() : date.getUTCFullYear() * 12 + date.getUTCMonth();
  return index + (time - start) / (step(start, period, 1) - start);
}

function chronological(readings: Reading[]) {
  return readings.map(row => ({ time: calendarTime(row.recorded_at), value: row.value }))
    .filter(row => Number.isFinite(row.time)).sort((a, b) => a.time - b.time);
}

function allocate(points: ReturnType<typeof chronological>, from: number, until: number, scaling: number, tariff?: Tariff) {
  let consumption = 0;
  let covered = 0;
  let fixed = 0;
  let interrupted = false;
  for (let i = 0; i + 1 < points.length && points[i].time < until; i++) {
    const earlier = points[i];
    const later = points[i + 1];
    const left = Math.max(from, earlier.time);
    const right = Math.min(until, later.time);
    if (right <= left) continue;
    const delta = later.value - earlier.value;
    if (delta < 0) {
      interrupted = true;
      continue;
    }
    covered += right - left;
    consumption += delta * scaling * ((right - left) / (later.time - earlier.time));
    if (tariff?.fixed_cost != null) {
      fixed += tariff.fixed_cost * (billingPosition(right, tariff.fixed_period) -
        billingPosition(left, tariff.fixed_period));
    }
  }
  return { consumption, covered, fixed, interrupted };
}

export function compareMonths(readings: Reading[], scaling: number) {
  const points = chronological(readings);
  if (points.length < 2) return null;
  const latest = points[points.length - 1].time;
  const currentStart = periodStart(latest - 1, 'month');
  const previousStart = step(currentStart, 'month', -12);
  const duration = Math.min(latest - currentStart, step(previousStart, 'month', 1) - previousStart);
  function month(from: number) {
    const until = from + duration;
    const { consumption, covered } = allocate(points, from, until, scaling);
    return { from, until, value: covered ? consumption : null, complete: covered === duration };
  }
  return { current: month(currentStart), previous: month(previousStart) };
}

export function compareYear(readings: Reading[], scaling: number, yearsBack: number) {
  const points = chronological(readings);
  if (points.length < 2) return null;
  const latest = points[points.length - 1].time;
  const end = step(periodStart(latest, 'month'), 'month', -12 * yearsBack);
  const rows = Array.from({ length: 12 }, (_, index) => {
    const from = step(end, 'month', index - 12);
    const previousFrom = step(from, 'month', -12);
    function fullMonth(start: number) {
      const until = step(start, 'month', 1);
      const { consumption, covered } = allocate(points, start, until, scaling);
      return covered === until - start ? consumption : null;
    }
    return { from, current: fullMonth(from), previous: fullMonth(previousFrom) };
  });
  const matched = rows.filter(row => row.current !== null && row.previous !== null);
  return {
    rows,
    canGoBack: points[0].time < rows[0].from,
    count: matched.length,
    current: matched.reduce((sum, row) => sum + (row.current ?? 0), 0),
    previous: matched.reduce((sum, row) => sum + (row.previous ?? 0), 0),
  };
}

export function summarize(readings: Reading[], period: Period, scaling: number, tariff?: Tariff) {
  const points = chronological(readings);
  if (points.length < 2) return [];
  const first = periodStart(points[0].time, period);
  const last = periodStart(points[points.length - 1].time - 1, period);
  const start = Math.max(first, step(last, period, -11));
  const result = [];
  for (let from = start; from <= last; from = step(from, period, 1)) {
    const until = step(from, period, 1);
    const { consumption, covered, fixed, interrupted } = allocate(points, from, until, scaling, tariff);
    const priced = tariff && (tariff.unit_price !== null || tariff.fixed_cost !== null);
    result.push({
      from, consumption: covered ? consumption : null,
      cost: priced && covered ? consumption * (tariff.unit_price ?? 0) + fixed : null,
      coveredDays: covered / DAY,
      partial: covered < until - from,
      interrupted,
    });
  }
  return result;
}
