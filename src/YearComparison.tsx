import { useState } from 'react';
import { View } from 'react-native';
import { Card, IconButton, Text, useTheme } from 'react-native-paper';
import { compareYear } from './statistics';

const month = new Intl.DateTimeFormat('el-GR', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const quantity = new Intl.NumberFormat('el-GR', { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('el-GR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });

export function YearComparison({ readings, scaling, unit, estimated }: {
  readings: Parameters<typeof compareYear>[0];
  scaling: number;
  unit: string;
  estimated: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const { colors, dark } = useTheme();
  const data = compareYear(readings, scaling, offset);
  if (!data) return <Text>Χρειάζονται τουλάχιστον δύο ενδείξεις για τη σύγκριση.</Text>;

  function row(label: string, current: number | null, previous: number | null, total = false) {
    const delta = current === null || previous === null ? null : current - previous;
    const percent = delta !== null && previous && previous > 0 ? 100 * delta / previous : null;
    const color = delta === null || delta === 0 ? colors.onSurfaceVariant
      : delta > 0 ? colors.error : dark ? '#80dfc5' : '#006956';
    const variant = total ? 'labelLarge' : 'bodySmall';
    return <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8,
      borderTopWidth: 1, borderTopColor: colors.outlineVariant }}>
      <Text variant={variant} style={{ flex: 1.2 }}>{label}</Text>
      <Text variant={variant} style={{ flex: 1, textAlign: 'right' }}>{current === null ? '—' : quantity.format(current)}</Text>
      <Text variant={variant} style={{ flex: 1, textAlign: 'right' }}>{previous === null ? '—' : quantity.format(previous)}</Text>
      <View style={{ flex: 1.15, alignItems: 'flex-end' }}>
        <Text variant={variant} style={{ color }}>{delta === null ? '—' : signed.format(delta)}</Text>
        {percent !== null && <Text variant="labelSmall" style={{ color }}>{signed.format(percent)}%</Text>}
      </View>
    </View>;
  }

  return <Card mode="contained" style={{ backgroundColor: colors.surface }}>
    <Card.Content style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-left" accessibilityLabel="Προηγούμενο δωδεκάμηνο"
          disabled={!data.canGoBack} onPress={() => setOffset(offset + 1)} />
        <Text variant="labelLarge" style={{ flex: 1, textAlign: 'center' }}>
          {month.format(data.rows[0].from)} – {month.format(data.rows[11].from)}
        </Text>
        <IconButton icon="chevron-right" accessibilityLabel="Επόμενο δωδεκάμηνο"
          disabled={offset === 0} onPress={() => setOffset(offset - 1)} />
      </View>
      <Text variant="bodySmall">{estimated ? 'Εκτίμηση μεταβολής' : 'Εκτίμηση κατανάλωσης'} · {unit}</Text>
      <View style={{ flexDirection: 'row', gap: 5, paddingVertical: 4 }}>
        <Text variant="labelMedium" style={{ flex: 1.2 }}>Μήνας</Text>
        <Text variant="labelMedium" style={{ flex: 1, textAlign: 'right' }}>Τρέχον</Text>
        <Text variant="labelMedium" style={{ flex: 1, textAlign: 'right' }}>Πέρυσι</Text>
        <Text variant="labelMedium" style={{ flex: 1.15, textAlign: 'right' }}>Διαφορά</Text>
      </View>
      <View>
        {data.rows.map(item => row(month.format(item.from), item.current, item.previous))}
        {row('Σύνολο', data.count ? data.current : null, data.count ? data.previous : null, true)}
      </View>
      {data.count < 12 && <Text variant="bodySmall">
        Το σύνολο περιλαμβάνει τους {data.count} από τους 12 μήνες με πλήρη κάλυψη και στις δύο χρονιές.
      </Text>}
    </Card.Content>
  </Card>;
}
