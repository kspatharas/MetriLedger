type Incoming = { meterid: number; date: string; value: number; comment: string | null };
type Existing = { meter_id: number; recorded_at: string; value: number; notes: string | null };
export type Targets = Record<number, number | undefined>;

export function compare(readings: Incoming[], existing: Existing[], targets: Targets) {
  const index = new Map(existing.map(row => [row.meter_id + '/' + row.recorded_at, row]));
  const additions: Incoming[] = [];
  const conflicts: Incoming[] = [];
  let duplicates = 0;
  for (const row of readings) {
    const target = targets[row.meterid];
    const current = target === undefined ? undefined : index.get(target + '/' + row.date);
    if (!current) additions.push(row);
    else if (current.value !== row.value || (current.notes ?? '') !== (row.comment ?? '')) {
      conflicts.push(row);
    } else duplicates++;
  }
  return { additions, conflicts, duplicates };
}
