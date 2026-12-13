import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Chip, Text, TextInput, useTheme } from 'react-native-paper';
import { history, listMeters, saveTariff, tariffFor, type Meter } from '../src/database';
import { parseReading, withChanges } from '../src/domain';
import { compareMonths, dailyRates, summarize, type BillingPeriod, type Period, type Tariff } from '../src/statistics';
import { displayTime, Page, useList } from '../src/ui';

import { TrendChart } from '../src/TrendChart';

const ranges = [['7 ημέρες', 7], ['30 ημέρες', 30], ['1 έτος', 365], ['Όλα', Infinity]] as const;

const periods: [Period, string][] = [
  ['day', 'Ημέρα'], ['week', 'Εβδομάδα'], ['month', 'Μήνας'], ['year', 'Έτος'],
];
const billing: [BillingPeriod, string][] = [
  ['day', 'Ανά ημέρα'], ['month', 'Ανά μήνα'], ['year', 'Ανά έτος'],
];
const quantity = new Intl.NumberFormat('el-GR', { maximumFractionDigits: 3 });
const dateFormat = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('el-GR', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function label(from: number, period: Period) {
  if (period === 'year') return String(new Date(from).getUTCFullYear());
  if (period === 'month') return monthFormat.format(from);
  return (period === 'week' ? 'Από ' : '') + dateFormat.format(from);
}

function TariffForm({ meter, tariff, onSave }: {
  meter: Meter; tariff: Tariff | null; onSave: (value: Tariff) => Promise<void>;
}) {
  const [price, setPrice] = useState(String(tariff?.unit_price ?? ''));
  const [fixed, setFixed] = useState(String(tariff?.fixed_cost ?? ''));
  const [billingPeriod, setBilling] = useState<BillingPeriod>(tariff?.fixed_period ?? 'month');
  const [busy, setBusy] = useState(false);
  const unitPrice = parseReading(price);
  const fixedCost = parseReading(fixed);
  const invalid = (!!price.trim() && unitPrice === null) || (!!fixed.trim() && fixedCost === null);

  async function save() {
    setBusy(true);
    try {
      await onSave({ unit_price: unitPrice, fixed_cost: fixedCost, fixed_period: billingPeriod });
    } catch {
      Alert.alert('Το τιμολόγιο δεν αποθηκεύτηκε');
    } finally {
      setBusy(false);
    }
  }

  return <Card mode="outlined">
    <Card.Content style={{ gap: 12 }}>
      <Text variant="titleMedium">Τιμολόγιο</Text>
      <TextInput mode="outlined" label={'Τιμή ανά ' + meter.unit + ' (' + meter.currency + ')'}
        keyboardType="decimal-pad" value={price} onChangeText={setPrice} error={!!price.trim() && unitPrice === null} />
      <TextInput mode="outlined" label={'Πάγιο (' + meter.currency + ')'}
        keyboardType="decimal-pad" value={fixed} onChangeText={setFixed} error={!!fixed.trim() && fixedCost === null} />
      {!!fixed.trim() && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {billing.map(([id, name]) =>
          <Chip key={id} selected={billingPeriod === id} onPress={() => setBilling(id)}>{name}</Chip>)}
      </View>}
      <Text variant="bodySmall">Οι χρεώσεις που ορίζεις εδώ εφαρμόζονται σε όλο το εμφανιζόμενο ιστορικό.</Text>
      <Button mode="contained" disabled={busy || invalid} loading={busy} onPress={save}>Αποθήκευση τιμολογίου</Button>
    </Card.Content>
  </Card>;
}

export default function Statistics() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('month');
  const [mode, setMode] = useState('rate');
  const [changesPerDay, setChangesPerDay] = useState(true);
  const [range, setRange] = useState<number>(365);
  const data = useList(useCallback(async () => {
    const meter = (await listMeters(db)).find(m => m.id === Number(id));
    if (!meter) return [];
    return [{ meter, readings: await history(db, meter.id), tariff: await tariffFor(db, meter.id) }];
  }, [db, id]));
  const [saved, setSaved] = useState<Tariff>();
  const item = data.rows?.[0];
  if (!item) return <Page>{data.status ?? <Text>Ο μετρητής δεν βρέθηκε.</Text>}</Page>;

  const { meter, readings } = item;
  const tariff = saved ?? item.tariff;
  const allowed = meter.calculation_mode === 'cumulative';
  const selected = allowed || mode === 'change' || mode === 'comparison' ? mode : 'reading';
  const perDay = selected === 'rate' || (selected === 'change' && changesPerDay);
  const grouped = selected === 'usage' || selected === 'cost';
  const buckets = grouped ? summarize(readings, period, meter.scaling, tariff ?? undefined) : [];
  const usage = buckets.reduce((sum, bucket) => sum + (bucket.consumption ?? 0), 0);
  const covered = buckets.reduce((sum, bucket) => sum + bucket.coveredDays, 0);
  const money = new Intl.NumberFormat('el-GR', {
    style: 'currency', currency: /^[A-Z]{3}$/.test(meter.currency) ? meter.currency : 'EUR',
  });
  const latest = Date.parse((readings[0]?.recorded_at ?? '') + 'Z');
  const earliest = latest - range * 86_400_000;
  const series = grouped ? buckets.map(bucket => ({
    time: bucket.from,
    label: label(bucket.from, period) + (bucket.partial ? ' · Μερική κάλυψη' : ''),
    value: selected === 'cost' ? bucket.cost : bucket.consumption,
  })) : perDay
    ? dailyRates(readings, selected === 'rate' ? meter.scaling : 1)
      .filter(point => point.time >= earliest).map(point => ({
      ...point, label: displayTime(point.timestamp),
    }))
    : withChanges(readings).filter(entry => selected === 'reading' || entry.change).reverse()
      .map(entry => ({
        time: Date.parse(entry.row.recorded_at + 'Z'),
        label: displayTime(entry.row.recorded_at),
        value: selected === 'reading' ? entry.row.value : entry.change?.delta ?? null,
      })).filter(point => point.time >= earliest);
  const hasData = series.some(point => point.value !== null);
  const unit = selected === 'cost' ? meter.currency : perDay ? meter.unit + '/ημέρα' : meter.unit;
  const comparison = selected !== 'cost' ? compareMonths(readings, allowed ? meter.scaling : 1) : null;
  const difference = comparison?.current.complete && comparison.previous.complete &&
    comparison.current.value !== null && comparison.previous.value !== null
    ? comparison.current.value - comparison.previous.value : null;

  return <Page>
    <Text variant="headlineSmall">{meter.name}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {allowed && <Chip selected={selected === 'rate'} onPress={() => setMode('rate')}>Ρυθμός / ημέρα</Chip>}
      {allowed && <Chip selected={selected === 'usage'} onPress={() => setMode('usage')}>Κατανάλωση</Chip>}
      <Chip selected={selected === 'reading'} onPress={() => setMode('reading')}>Ενδείξεις</Chip>
      <Chip selected={selected === 'change'} onPress={() => setMode('change')}>Μεταβολές</Chip>
      {allowed && <Chip selected={selected === 'cost'} onPress={() => setMode('cost')}>Κόστος</Chip>}
      <Chip selected={selected === 'comparison'} onPress={() => setMode('comparison')}>Σύγκριση</Chip>
    </View>
    {selected === 'comparison' ? <YearComparison readings={readings}
      scaling={allowed ? meter.scaling : 1} unit={meter.unit} estimated={!allowed} /> : <>
    {(selected === 'usage' || selected === 'cost') && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {periods.map(([id, name]) => <Chip key={id} selected={period === id} onPress={() => setPeriod(id)}>{name}</Chip>)}
    </View>}
    {!grouped && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {ranges.map(([name, days]) => <Chip key={name} selected={range === days} onPress={() => setRange(days)}>{name}</Chip>)}
    </View>}
    {selected === 'change' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <Chip selected={changesPerDay} onPress={() => setChangesPerDay(true)}>Ανά ημέρα</Chip>
      <Chip selected={!changesPerDay} onPress={() => setChangesPerDay(false)}>Ανά μέτρηση</Chip>
    </View>}
    {selected === 'change' && perDay && hasData &&
      <Text variant="bodySmall">Διαφορά ενδείξεων ÷ διάρκεια σε ημέρες. Οι μειώσεις εμφανίζονται ως κενά.</Text>}
    {selected === 'rate' && hasData &&
      <Text variant="bodySmall">Μέση ημερήσια κατανάλωση ανάμεσα σε δύο διαδοχικές ενδείξεις.</Text>}
    {!allowed && <Text>Οι ειδικές ρυθμίσεις του μετρητή ECAS χρειάζονται επαλήθευση για εκτίμηση κατανάλωσης και κόστους.</Text>}
    {selected === 'usage' && covered > 0 && <Text variant="titleMedium">
      {quantity.format(usage)} {meter.unit} στο γράφημα · {quantity.format(usage / covered)} {meter.unit}/ημέρα κάλυψης
    </Text>}
    {selected === 'cost' && hasData && <Text variant="titleMedium">
      {money.format(buckets.reduce((sum, bucket) => sum + (bucket.cost ?? 0), 0))} εκτίμηση για το γράφημα
    </Text>}
    {(selected === 'usage' || selected === 'cost') && buckets.some(bucket => bucket.interrupted) &&
      <Text style={{ color: colors.error }}>Οι περίοδοι με μειωμένη ένδειξη έχουν ελλιπή κάλυψη.</Text>}
    {(selected === 'usage' || selected === 'cost') && hasData &&
      <Text variant="bodySmall">Εκτίμηση με αναλογικό επιμερισμό ανάμεσα στις ενδείξεις. Έως 12 περίοδοι.</Text>}
    {selected === 'cost' && (!tariff || (tariff.unit_price === null && tariff.fixed_cost === null))
      ? <Text>Καταχώρισε τιμή μονάδας ή πάγιο για να εμφανιστεί κόστος.</Text>
      : !hasData ? <Text>{series.length
        ? 'Δεν υπάρχουν έγκυρα διαστήματα για αυτή την προβολή.'
        : 'Χρειάζονται περισσότερες ενδείξεις για αυτό το γράφημα.'}</Text>
        : <TrendChart key={selected + '/' + period + '/' + range + '/' + perDay} points={series} unit={unit}
          format={value => selected === 'cost' ? money.format(value) : quantity.format(value) + ' ' + unit} />}
    {comparison && <Card mode="contained" style={{ backgroundColor: colors.surface }}>
      <Card.Content style={{ gap: 8 }}>
        <Text variant="titleMedium">Σύγκριση με πέρυσι</Text>
        <Text variant="bodySmall">{allowed ? 'Εκτίμηση κατανάλωσης' : 'Εκτίμηση μεταβολής στην αρχική μονάδα'}</Text>
        {[comparison.current, comparison.previous].map(month => <View key={month.from}
          style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
          <Text>{label(month.from, 'month')} · έως {displayTime(new Date(month.until).toISOString())}</Text>
          <Text>{month.value === null ? 'Χωρίς δεδομένα' : quantity.format(month.value) + ' ' + meter.unit}
            {month.value !== null && !month.complete ? ' · Μερική κάλυψη' : ''}</Text>
        </View>)}
        {difference !== null ? <Text variant="labelLarge">
          Διαφορά {difference > 0 ? '+' : ''}{quantity.format(difference)} {meter.unit}
          {!!comparison.previous.value && ' · ' + (difference > 0 ? '+' : '') +
            quantity.format(100 * difference / comparison.previous.value) + '%'}
        </Text> : <Text variant="bodySmall">Χρειάζεται πλήρης κάλυψη και των δύο διαστημάτων για τη διαφορά.</Text>}
      </Card.Content>
    </Card>}
    {allowed && selected === 'cost' && <TariffForm meter={meter} tariff={tariff} onSave={async value => {
      await saveTariff(db, meter.id, value);
      setSaved(value);
    }} />}
    </>}
  </Page>;
}
import { YearComparison } from '../src/YearComparison';
