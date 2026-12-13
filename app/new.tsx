import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Chip, Menu, Text, TextInput } from 'react-native-paper';
import { addMeter, editMeter } from '../src/database';
import { Page } from '../src/ui';

const categories = [
  ['electricity', 'Ρεύμα', 'kWh'], ['gas', 'Αέριο', 'm³'],
  ['water', 'Νερό', 'm³'], ['heat', 'Θέρμανση', 'kWh'], ['other', 'Άλλο', ''],
];
const units = ['kWh', 'Wh', 'MWh', 'm³', 'L', 'GJ', 'μον.'];

export default function NewMeter() {
  const params = useLocalSearchParams<{id?: string; name?: string; category?: string; unit?: string}>();
  const db = useSQLiteContext();
  const [name, setName] = useState(params.name ?? '');
  const [category, setCategory] = useState(params.category ?? 'electricity');
  const [unit, setUnit] = useState(params.unit ?? 'kWh');
  const [custom, setCustom] = useState(!units.includes(unit));
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      if (params.id) {
        await editMeter(db, Number(params.id), name, category, unit);
        router.back();
        return;
      }
      const result = await addMeter(db, name, category, unit);
      router.replace({ pathname: '/meter', params: {
        id: result.lastInsertRowId, name: name.trim(), unit: unit.trim(),
      } });
    } catch {
      setBusy(false);
      Alert.alert('Αποτυχία αποθήκευσης μετρητή');
    }
  }

  return <Page>
    <Stack.Screen options={{ title: params.id ? 'Επεξεργασία μετρητή' : 'Νέος μετρητής' }} />
    <TextInput mode="outlined" label="Όνομα μετρητή" value={name} onChangeText={setName} />
    <Text variant="titleMedium">Κατηγορία</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {categories.map(([key, label, defaultUnit]) => (
        <Chip key={key} selected={category === key} onPress={() => {
          setCategory(key);
          if (key !== category && !params.id) {
            setUnit(defaultUnit);
            setCustom(!defaultUnit);
          }
        }}>{label}</Chip>
      ))}
    </View>
    <Text variant="titleMedium">Μονάδα μέτρησης</Text>
    <Menu visible={menuOpen} onDismiss={() => setMenuOpen(false)} anchor={
      <Button mode="outlined" icon="menu-down" accessibilityLabel={'Μονάδα μέτρησης · ' + (custom ? 'Προσαρμοσμένη' : unit)}
        onPress={() => setMenuOpen(true)}>
        {custom ? 'Προσαρμοσμένη' : unit}
      </Button>
    }>
      {units.map(option => <Menu.Item key={option} title={option}
        leadingIcon={!custom && unit === option ? 'check' : undefined}
        onPress={() => { setUnit(option); setCustom(false); setMenuOpen(false); }} />)}
      <Menu.Item title="Προσαρμοσμένη" leadingIcon={custom ? 'check' : undefined}
        onPress={() => { if (!custom) setUnit(''); setCustom(true); setMenuOpen(false); }} />
    </Menu>
    {custom && <TextInput mode="outlined" label="Προσαρμοσμένη μονάδα" value={unit} onChangeText={setUnit} />}
    <Button mode="contained" disabled={busy || !name.trim() || !unit.trim()} onPress={save}>
      Αποθήκευση
    </Button>
  </Page>;
}
