import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Text, TextInput } from 'react-native-paper';
import { addReading, editReading, latestReading } from '../src/database';
import { localTime, parseReading } from '../src/domain';
import { displayTime, numberFormat, Page, useList } from '../src/ui';

export default function NewReading() {
  const { id, name, unit, reading, time, initialValue, comment } = useLocalSearchParams<{
    id: string; name: string; unit: string; reading?: string;
    time?: string; initialValue?: string; comment?: string;
  }>();
  const db = useSQLiteContext();
  const [date, setDate] = useState(() => time ? new Date(time) : new Date());
  const [raw, setRaw] = useState(initialValue ?? '');
  const [notes, setNotes] = useState(comment ?? '');
  const [busy, setBusy] = useState(false);
  const value = parseReading(raw);
  const { rows } = useList(useCallback(
    () => reading ? Promise.resolve([]) : latestReading(db, Number(id)), [db, id, reading]));
  const latest = rows?.[0];

  function pick(mode: 'date' | 'time') {
    DateTimePickerAndroid.open({
      mode, value: date, is24Hour: true,
      onChange: (event, selected) => {
        if (event.type === 'set' && selected) setDate(selected);
      },
    });
  }

  async function save() {
    if (value === null || busy) return;
    setBusy(true);
    try {
      const result = reading
        ? await editReading(db, Number(id), Number(reading), localTime(date), value, notes)
        : await addReading(db, Number(id), localTime(date), value, notes);
      if (result.changes) router.back();
      else Alert.alert('Υπάρχει ήδη ένδειξη για αυτή την ώρα.', 'Επίλεξε άλλη ώρα.');
    } catch {
      Alert.alert('Αποτυχία αποθήκευσης ένδειξης');
    } finally {
      setBusy(false);
    }
  }

  return <Page>
    <Stack.Screen options={{ title: reading ? 'Επεξεργασία ένδειξης' : 'Νέα ένδειξη' }} />
    <Text variant="headlineMedium">{name}</Text>
    {!reading && latest && <Text variant="bodyMedium">
      Τελευταία ένδειξη · {numberFormat.format(latest.value)} {unit} · {displayTime(latest.recorded_at)}
    </Text>}
    <TextInput mode="outlined" label={'Ένδειξη (' + unit + ')'} keyboardType="decimal-pad"
      value={raw} onChangeText={setRaw} />
    {raw !== '' && value === null && <Text>Δώσε μη αρνητικό αριθμό, π.χ. 1250,25.</Text>}
    <Text variant="titleMedium">{displayTime(localTime(date))}</Text>
    <Button mode="outlined" onPress={() => pick('date')}>Αλλαγή ημερομηνίας</Button>
    <Button mode="outlined" onPress={() => pick('time')}>Αλλαγή ώρας</Button>
    <TextInput mode="outlined" label="Σχόλιο (προαιρετικό)" multiline value={notes} onChangeText={setNotes} />
    <Button mode="contained" disabled={busy || value === null} onPress={save}>Αποθήκευση</Button>
  </Page>;
}
