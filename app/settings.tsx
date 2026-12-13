import { compare, type Targets } from '../src/compare';
import { listMeters, type Meter } from '../src/database';
import { displayTime } from '../src/ui';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useContext, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, List, Switch, Text, useTheme } from 'react-native-paper';
import { existingReadings, importEcas, inspect, type Preview } from '../src/database/ecas';
import { ThemeToggle } from '../src/theme';
import { Page } from '../src/ui';

export default function Settings() {
  const { dark, colors } = useTheme();
  const toggle = useContext(ThemeToggle);
  const db = useSQLiteContext();
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);

  const [meters, setMeters] = useState<Meter[]>([]);
  const [existing, setExisting] = useState<Awaited<ReturnType<typeof existingReadings>>>([]);
  const [targets, setTargets] = useState<Targets>({});
  const plan = preview && compare(preview.readings, existing, targets);
  const pending = preview?.meters.some(meter =>
    !(meter._id in targets) && meters.some(item => item.unit === meter.units));

  async function pick() {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const file = result.assets[0];
      const data = await inspect(file.uri, file.name);
      setMeters(await listMeters(db));
      setExisting(await existingReadings(db));
      setTargets({});
      setPreview(data);
    } catch {
      Alert.alert('Αδυναμία ανάγνωσης', 'Επίλεξε έγκυρο αρχείο ECAS (.db) έως 16 MB με αθροιστικές ενδείξεις.');
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview || busy) return;
    setBusy(true);
    try {
      const count = await importEcas(db, preview, targets);
      Alert.alert('Η εισαγωγή ολοκληρώθηκε',
        'Νέες ενδείξεις: ' + count + ' · Ήδη καταχωρισμένες: ' + (preview.readings.length - count));
      setPreview(undefined);
    } catch (error) {
      Alert.alert('Η εισαγωγή ακυρώθηκε', error instanceof Error && error.message === 'duplicate'
        ? 'Το ίδιο αρχείο έχει ήδη εισαχθεί.' : 'Αποτυχία αποθήκευσης των δεδομένων.');
    } finally {
      setBusy(false);
    }
  }

  return <Page>
    <Text variant="titleMedium" style={{ color: colors.primary }}>Εμφάνιση</Text>
    <Card mode="contained" style={{ backgroundColor: colors.surface }}>
      <List.Item title="Σκούρο θέμα" left={props => <List.Icon {...props} icon="weather-night" />}
        right={() => <Switch accessibilityLabel="Σκούρο θέμα" value={dark} onValueChange={toggle} />} />
    </Card>
    <Text variant="titleMedium" style={{ color: colors.primary }}>Δεδομένα</Text>
    <Card mode="contained" style={{ backgroundColor: colors.surface }}>
      <List.Item title="Αντίγραφα ασφαλείας" disabled={busy || !!preview}
        onPress={() => router.push('/backup')}
        left={props => <List.Icon {...props} icon="backup-restore" />}
        right={props => <List.Icon {...props} icon="chevron-right" />} />
      <List.Item title="Εισαγωγή αρχείου" description="Βάση ECAS (.db) έως 16 MB"
        disabled={busy || !!preview} onPress={pick}
        left={props => <List.Icon {...props} icon="file-import-outline" />}
        right={props => <List.Icon {...props} icon="chevron-right" />} />
    </Card>
    {busy && <Text>Επεξεργασία αρχείου…</Text>}
    {preview && plan && <Card mode="contained" style={{ backgroundColor: colors.surface }}>
      <Card.Content style={{ gap: 12 }}>
        <Text variant="titleMedium">{preview.name}</Text>
        {!!preview.readings.length && <Text>
          {displayTime(preview.readings[0].date)} – {displayTime(preview.readings[preview.readings.length - 1].date)}
        </Text>}
        <Text>Επίλεξε προορισμό για κάθε μετρητή. Εμφανίζονται όσοι έχουν την ίδια μονάδα.</Text>
        {preview.meters.map(meter => (
          <List.Accordion key={meter._id} title={meter.name + ' · ' + meter.units}
            description={!(meter._id in targets) && meters.some(item => item.unit === meter.units)
              ? 'Επιλογή προορισμού' : meters.find(item => item.id === targets[meter._id])?.name ?? 'Νέος μετρητής'}>
            <List.Item title="Νέος μετρητής" disabled={busy}
              onPress={() => setTargets({ ...targets, [meter._id]: undefined })} />
            {meters.filter(item => item.unit === meter.units).map(item =>
              <List.Item key={item.id} title={item.name + ' (#' + item.id + ')'}
                disabled={busy || (Object.values(targets).includes(item.id) && targets[meter._id] !== item.id)}
                onPress={() => setTargets({ ...targets, [meter._id]: item.id })} />)}
          </List.Accordion>
        ))}
        <Text>Νέες ενδείξεις: {plan.additions.length} · Ήδη καταχωρισμένες: {plan.duplicates}</Text>
        {!!plan.conflicts.length && <Text style={{ color: colors.error }}>
          Συγκρούσεις: {plan.conflicts.length}. Διαφορετική τιμή ή σχόλιο στις {displayTime(plan.conflicts[0].date)}.
          Επίλεξε άλλο προορισμό ή ακύρωσε την εισαγωγή.
        </Text>}
        <Text>Οι ειδικές ρυθμίσεις και χρεώσεις ECAS διατηρούνται στο αρχικό αρχείο χωρίς να εφαρμόζονται.</Text>
        <Button mode="contained" disabled={busy || pending || !!plan.conflicts.length} onPress={confirm}>Επιβεβαίωση εισαγωγής</Button>
        <Button disabled={busy} onPress={() => setPreview(undefined)}>Ακύρωση</Button>
      </Card.Content>
    </Card>}
    {Constants.expoConfig?.version && <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>
      Έκδοση {Constants.expoConfig.version}
    </Text>}
  </Page>;
}
