import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Avatar, Button, Card, IconButton, Searchbar, Text, TouchableRipple, useTheme } from 'react-native-paper';
import { listDashboardMeters } from '../src/database';
import { matches } from '../src/domain';
import { displayTime, numberFormat, Page, useList } from '../src/ui';

const categories: Record<string, [string, string, string]> = {
  electricity: ['Ρεύμα', 'flash', '#a65b00'],
  water: ['Νερό', 'water', '#1768ad'],
  gas: ['Αέριο', 'fire', '#b53f21'],
  heat: ['Θέρμανση', 'radiator', '#933862'],
  other: ['Άλλο', 'gauge', '#506364'],
};

export default function Dashboard() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const { rows, status } = useList(useCallback(() => listDashboardMeters(db), [db]));
  const filtered = rows?.filter(m => matches(
    [m.name, m.unit, categories[m.category]?.[0]].join(' '), query));

  return <Page>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {!!rows?.length && <Searchbar placeholder="Αναζήτηση" accessibilityLabel="Αναζήτηση μετρητών"
        value={query} onChangeText={setQuery} style={{ flex: 1, height: 48 }}
        inputStyle={{ minHeight: 0 }} />}
      {(rows?.length ?? 0) > 1 && <IconButton mode="outlined" icon="sort" size={22} style={{ margin: 0 }}
        accessibilityLabel="Σειρά μετρητών" onPress={() => router.push('/meter-order')} />}
      {rows?.length ? <IconButton mode="contained" icon="plus" size={22} style={{ margin: 0 }}
        accessibilityLabel="Προσθήκη μετρητή" onPress={() => router.push('/new')} />
        : <Button mode="contained" icon="plus" onPress={() => router.push('/new')}>Προσθήκη μετρητή</Button>}
    </View>
    {status}
    {filtered?.length === 0 && <Text>{rows?.length ? 'Δεν βρέθηκαν μετρητές.' :
      'Πρόσθεσε τον πρώτο σου μετρητή για να κρατάς ιστορικό ενδείξεων.'}</Text>}
    {filtered?.map(meter => {
      const [label, icon, color] = categories[meter.category] ?? categories.other;
      const params = { id: meter.id, name: meter.name, unit: meter.unit };
      const openHistory = () => router.push({ pathname: '/meter', params });
      return <Card key={meter.id} mode="contained" style={{ backgroundColor: colors.surface }}>
        <TouchableRipple accessibilityRole="button" accessibilityLabel={meter.name + ' · Άνοιγμα ιστορικού'}
          onPress={openHistory} style={{ borderTopLeftRadius: 12, borderTopRightRadius: 12, overflow: 'hidden' }}>
          <Card.Title title={meter.name} titleVariant="titleLarge" subtitle={label}
            left={() => <Avatar.Icon size={44} icon={icon} color="white" style={{ backgroundColor: color }} />} />
        </TouchableRipple>
        <Card.Content style={{ gap: 5 }}>
          <Text variant="headlineSmall" style={{ color: colors.primary }}>
            {meter.value === null ? 'Χωρίς ενδείξεις' : numberFormat.format(meter.value) + ' ' + meter.unit}
          </Text>
          {meter.recorded_at && <Text>{displayTime(meter.recorded_at)}</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 10 }}>
            <Button onPress={openHistory}>Ιστορικό</Button>
            <Button mode="contained-tonal" onPress={() => router.push({ pathname: '/reading', params })}>
              Νέα ένδειξη
            </Button>
          </View>
        </Card.Content>
      </Card>;
    })}
  </Page>;
}
