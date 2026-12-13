import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, IconButton, Text } from 'react-native-paper';
import { listDashboardMeters, saveMeterOrder, type Meter } from '../src/database';
import { Page, useList } from '../src/ui';

export default function MeterOrder() {
  const db = useSQLiteContext();
  const { rows, status } = useList(useCallback(() => listDashboardMeters(db), [db]));
  const [draft, setDraft] = useState<Meter[]>();
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const meters = draft ?? rows ?? [];

  function move(index: number, direction: -1 | 1) {
    setDraft(current => {
      const next = [...(current ?? rows ?? [])];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function save() {
    if (!draft || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await saveMeterOrder(db, draft.map(meter => meter.id));
      router.back();
    } catch {
      Alert.alert('Η σειρά δεν αποθηκεύτηκε');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <Page>
    {status}
    {meters.map((meter, index) => <Card key={meter.id} mode="contained">
      <Card.Content style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
        <Text variant="titleMedium" style={{ flex: 1 }}>{meter.name}</Text>
        <IconButton icon="arrow-up" accessibilityLabel={meter.name + ' · Πάνω'}
          disabled={busy || index === 0} onPress={() => move(index, -1)} />
        <IconButton icon="arrow-down" accessibilityLabel={meter.name + ' · Κάτω'}
          disabled={busy || index === meters.length - 1} onPress={() => move(index, 1)} />
      </Card.Content>
    </Card>)}
    <Button mode="contained" disabled={!draft || busy} loading={busy} onPress={save}>Αποθήκευση σειράς</Button>
  </Page>;
}
