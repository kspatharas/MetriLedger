import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { usePreventRemove } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { inspectBackup, makeSnapshot, restoreSnapshot } from '../src/database/backup';
import { ReloadTheme } from '../src/theme';
import { Page } from '../src/ui';

const mimeType = 'application/octet-stream';
type Candidate = {
  file: File;
  name: string;
  temporary: boolean;
  summary: NonNullable<Awaited<ReturnType<typeof inspectBackup>>>;
};

export default function Backup() {
  const db = useSQLiteContext();
  const reloadTheme = useContext(ReloadTheme);
  const [candidate, setCandidate] = useState<Candidate>();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  usePreventRemove(busy, () => {});
  useEffect(() => () => {
    if (candidate?.temporary && candidate.file.exists) candidate.file.delete();
  }, [candidate]);

  async function run(task: () => Promise<void>, title: string) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } catch (error) {
      const detail = error instanceof Error && error.message === 'version'
        ? 'Το αντίγραφο έχει διαφορετική έκδοση βάσης.'
        : 'Έλεγξε το αρχείο, τον χώρο και τον προορισμό αποθήκευσης.';
      Alert.alert(title, detail);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function saveLocal() {
    return run(async () => {
      const target = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!target.granted) return;
      const snapshot = await makeSnapshot(db);
      let destination: string | undefined;
      try {
        destination = await FileSystem.StorageAccessFramework.createFileAsync(
          target.directoryUri, snapshot.name, mimeType);
        const encoding = FileSystem.EncodingType.Base64;
        const contents = await FileSystem.readAsStringAsync(snapshot.uri, { encoding });
        await FileSystem.StorageAccessFramework.writeAsStringAsync(destination, contents, { encoding });
        Alert.alert('Το αντίγραφο αποθηκεύτηκε');
      } catch (error) {
        if (destination) {
          await FileSystem.StorageAccessFramework.deleteAsync(destination, { idempotent: true }).catch(() => {});
        }
        throw error;
      } finally {
        if (snapshot.exists) snapshot.delete();
      }
    }, 'Το αντίγραφο δεν αποθηκεύτηκε');
  }

  function share() {
    return run(async () => {
      const snapshot = await makeSnapshot(db);
      await Sharing.shareAsync(snapshot.uri, { mimeType, dialogTitle: 'Αποθήκευση αντιγράφου' });
    }, 'Η κοινή χρήση δεν ολοκληρώθηκε');
  }

  function pick() {
    return run(async () => {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      const file = new File(asset.uri);
      try {
        const summary = await inspectBackup(file);
        if (!summary) throw new Error('invalid');
        setCandidate({ file, name: asset.name, summary, temporary: true });
      } catch (error) {
        if (file.exists) file.delete();
        throw error;
      }
    }, 'Το αρχείο δεν είναι συμβατό αντίγραφο MetriLedger');
  }

  function pickRecovery() {
    return run(async () => {
      const file = Paths.document.list().filter((entry): entry is File =>
        entry instanceof File && entry.name.startsWith('BeforeRestore-') && entry.name.endsWith('.db'))
        .sort((a, b) => b.name.localeCompare(a.name))[0];
      if (!file) {
        Alert.alert('Δεν υπάρχει προηγούμενο αντίγραφο επαναφοράς');
        return;
      }
      const summary = await inspectBackup(file);
      if (!summary) throw new Error('invalid');
      setCandidate({ file, name: file.name, summary, temporary: false });
    }, 'Το προηγούμενο αντίγραφο δεν άνοιξε');
  }

  function confirm() {
    if (!candidate) return;
    Alert.alert('Επαναφορά αντιγράφου;',
      'Τα δεδομένα της εφαρμογής θα αντικατασταθούν από το αρχείο. Θα κρατηθεί τοπικό αντίγραφο της τρέχουσας βάσης.',
      [{ text: 'Ακύρωση', style: 'cancel' }, { text: 'Επαναφορά', style: 'destructive', onPress: () => {
        void run(async () => {
          await restoreSnapshot(db, candidate.file);
          reloadTheme();
          setCandidate(undefined);
          Alert.alert('Η επαναφορά ολοκληρώθηκε');
        }, 'Η επαναφορά απέτυχε');
      } }]);
  }

  return <Page>
    <Card mode="contained">
      <Card.Content style={{ gap: 12 }}>
        <Text variant="titleMedium">Δημιουργία αντιγράφου</Text>
        <Button mode="contained" icon="folder-outline" disabled={busy || !!candidate} onPress={saveLocal}>
          Αποθήκευση σε φάκελο
        </Button>
        <Button mode="outlined" icon="share-variant-outline" disabled={busy || !!candidate} onPress={share}>
          Κοινή χρήση αρχείου
        </Button>
        <Text variant="bodySmall">Μπορείς να επιλέξεις Google Drive αν είναι διαθέσιμο στην κοινή χρήση Android.</Text>
      </Card.Content>
    </Card>
    <Card mode="contained">
      <Card.Content style={{ gap: 12 }}>
        <Text variant="titleMedium">Επαναφορά</Text>
        <Button mode="outlined" icon="file-restore-outline" disabled={busy || !!candidate} onPress={pick}>
          Επιλογή αντιγράφου
        </Button>
        <Button disabled={busy || !!candidate} onPress={pickRecovery}>Τελευταίο αντίγραφο πριν από επαναφορά</Button>
        {candidate && <>
          <Text variant="titleSmall">{candidate.name}</Text>
          <Text>{candidate.summary.meters} μετρητές · {candidate.summary.readings} ενδείξεις · {candidate.summary.tariffs} τιμολόγια</Text>
          <Button mode="contained" disabled={busy} onPress={confirm}>Επαναφορά αντιγράφου</Button>
          <Button disabled={busy} onPress={() => setCandidate(undefined)}>Ακύρωση</Button>
        </>}
      </Card.Content>
    </Card>
    {busy && <Text>Επεξεργασία αντιγράφου…</Text>}
  </Page>;
}
