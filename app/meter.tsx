import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { Card, Text, Button, IconButton, Searchbar, useTheme } from 'react-native-paper';
import { history, listMeters, remove, type Reading } from '../src/database';
import { formatDuration, inRange, localTime, matches, withChanges } from '../src/domain';

const deltaFormat = new Intl.NumberFormat('el-GR', {
  maximumFractionDigits: 9, signDisplay: 'exceptZero',
});
import { displayTime, numberFormat, Page, useList } from '../src/ui';

export default function MeterHistory() {
  const { id } = useLocalSearchParams<{id: string}>();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState<string>();
  const [until, setUntil] = useState<string>();
  const [revision, refresh] = useState(0);
  const meters = useList(useCallback(() => listMeters(db), [db]));
  const meter = meters.rows?.find(item => item.id === Number(id));
  const { rows, status } = useList(useCallback(() => history(db, Number(id)), [db, id, revision]));
  if (!meter) return <Page>{meters.status ?? <Text>Ο μετρητής δεν βρέθηκε.</Text>}</Page>;
  const params = { id, name: meter.name, unit: meter.unit };
  const visible = withChanges(rows ?? []).filter(({ row }) => inRange(row.recorded_at, from, until) &&
    matches([row.notes, row.value, numberFormat.format(row.value)].join(' '), query));

  function pick(start: boolean) {
    const selected = start ? from : until;
    const day = (value: string) => new Date(value + 'T12:00:00');
    DateTimePickerAndroid.open({
      mode: 'date', value: selected ? day(selected) : new Date(),
      minimumDate: !start && from ? day(from) : undefined,
      maximumDate: start && until ? day(until) : undefined,
      onChange: (event, date) => {
        if (event.type === 'set' && date) {
          const value = localTime(date).slice(0, 10);
          if (start) setFrom(value);
          else setUntil(value);
        }
      },
    });
  }

  function confirm(row?: Reading) {
    Alert.alert(row ? 'Διαγραφή ένδειξης;' : 'Διαγραφή μετρητή;',
      row ? displayTime(row.recorded_at) + ' · ' + row.value + ' ' + params.unit :
        'Θα διαγραφούν οριστικά ο μετρητής «' + params.name + '» και όλες οι ενδείξεις του.',
      [{ text: 'Ακύρωση', style: 'cancel' }, {
        text: 'Διαγραφή', style: 'destructive', onPress: async () => {
          try {
            await remove(db, Number(id), row?.id);
            if (row) refresh(n => n + 1);
            else router.back();
          } catch {
            Alert.alert('Αποτυχία διαγραφής');
          }
        },
      }]);
  }

  return <Page>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text variant="headlineSmall" style={{ flex: 1 }}>{meter.name}</Text>
      <IconButton icon="pencil" accessibilityLabel="Επεξεργασία μετρητή"
        onPress={() => router.push({ pathname: '/new', params: { ...params, category: meter.category } })} />
      <IconButton icon="trash-can-outline" iconColor={colors.error}
        accessibilityLabel="Διαγραφή μετρητή" onPress={() => confirm()} />
    </View>
    <Button mode="contained" icon="plus" onPress={() => router.push({ pathname: '/reading', params })}>
      Νέα ένδειξη
    </Button>
    <Button mode="outlined" icon="chart-bar" onPress={() => router.push({ pathname: '/statistics', params: { id } })}>
      Στατιστικά
    </Button>
    <Searchbar placeholder="Τιμή ή σχόλιο" value={query} onChangeText={setQuery} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <Button mode="outlined" onPress={() => pick(true)}>Από {from?.split('-').reverse().join('/')}</Button>
      <Button mode="outlined" onPress={() => pick(false)}>Έως {until?.split('-').reverse().join('/')}</Button>
      {(from || until) && <Button onPress={() => { setFrom(undefined); setUntil(undefined); }}>Καθαρισμός ημερομηνιών</Button>}
    </View>
    {status}
    {rows && visible.length === 0 && <Text>{rows.length ? 'Δεν βρέθηκαν ενδείξεις.' : 'Δεν υπάρχουν ακόμη ενδείξεις.'}</Text>}
    {visible.map(({ row, change }) => (
      <Card key={row.id} mode="contained" style={{ backgroundColor: colors.surface }}>
        <Card.Content>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text>{displayTime(row.recorded_at)}</Text>
              <Text variant="titleLarge">{numberFormat.format(row.value)} {meter.unit}</Text>
            </View>
            <IconButton icon="pencil" accessibilityLabel="Επεξεργασία ένδειξης"
              onPress={() => router.push({ pathname: '/reading', params: {
                ...params, reading: row.id, time: row.recorded_at, initialValue: String(row.value),
                comment: row.notes ?? '',
              } })} />
            <IconButton icon="trash-can-outline" iconColor={colors.error}
              accessibilityLabel="Διαγραφή ένδειξης" onPress={() => confirm(row)} />
          </View>
          {change ? (
            <Text variant="labelLarge" style={{ color: change.delta < 0 ? colors.error : colors.primary }}>
              Μεταβολή {deltaFormat.format(change.delta)} {meter.unit} · {formatDuration(change.minutes)}
            </Text>
          ) : <Text variant="labelLarge">Πρώτη ένδειξη</Text>}
          {row.notes && <Text>{row.notes}</Text>}
        </Card.Content>
      </Card>
    ))}
  </Page>;
}
