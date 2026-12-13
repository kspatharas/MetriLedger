import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

export type TrendPoint = { time: number; label: string; value: number | null };
type Position = { x: number; y: number };

const shortNumber = new Intl.NumberFormat('el-GR', { notation: 'scientific', maximumSignificantDigits: 3 });
const shortDate = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('el-GR', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const timeOfDay = new Intl.DateTimeFormat('el-GR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export function TrendChart({ points, unit, format }: {
  points: TrendPoint[]; unit: string; format: (value: number) => string;
}) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const [selection, select] = useState<number>();
  const height = Math.min(380, Math.max(220, Math.round(window.height * 0.4)));
  const left = 51;
  const right = 13;
  const plotWidth = Math.max(1, width - left - right);
  const first = points[0].time;
  const last = points[points.length - 1].time;
  const lower = points.reduce((min, point) => point.value === null ? min : Math.min(min, point.value), Infinity);
  const upper = points.reduce((max, point) => point.value === null ? max : Math.max(max, point.value), -Infinity);
  const spread = upper - lower;
  const padding = spread ? spread * 0.09 : Math.abs(upper) * 0.05 || 1;
  const bottom = lower >= 0 ? Math.max(0, lower - padding) : lower - padding;
  const top = upper + padding;
  const axisNumber = new Intl.NumberFormat('el-GR', { useGrouping: false,
    maximumFractionDigits: Math.min(3, Math.max(0, -Math.floor(Math.log10((top - bottom) / 4)))),
  });
  const x = (time: number) => left + (last === first ? 0.5 : (time - first) / (last - first)) * plotWidth;
  const y = (value: number) => 8 + height * (1 - (value - bottom) / (top - bottom));
  const coords = points.map(point => point.value === null ? null : { x: x(point.time), y: y(point.value) });
  const selected = points.findIndex(point => point.time === selection && point.value !== null);
  const active = selected === -1 ? coords.findLastIndex(point => point !== null) : selected;
  const chosen = points[active];
  const span = last - first;
  const date = span < 86_400_000 && span > 0 ? timeOfDay : span > 65 * 86_400_000 ? longDate : shortDate;
  const ticks = last === first ? [first] : [first, first + (last - first) / 2, last];

  function nearest(at: number) {
    let index = active;
    let distance = Infinity;
    coords.forEach((point, i) => {
      if (point && Math.abs(point.x - at) < distance) {
        index = i;
        distance = Math.abs(point.x - at);
      }
    });
    select(points[index].time);
  }

  return <Card mode="contained" style={{ backgroundColor: colors.surface }}>
    <View style={{ padding: 12, gap: 8 }} onLayout={event => setWidth(event.nativeEvent.layout.width - 24)}>
      <Text variant="labelMedium" style={{ color: colors.onSurfaceVariant }}>{unit}</Text>
      {!!width && <Pressable onPress={event => nearest(event.nativeEvent.locationX)}
        accessible={false} style={{ height: height + 43 }}>
        <View pointerEvents="none" style={{ flex: 1 }}>
          {[0, 1, 2, 3, 4].map(tick => {
            const value = top - tick * (top - bottom) / 4;
            const row = y(value);
            const printed = axisNumber.format(value);
            return <View key={tick} style={{ position: 'absolute', top: row, left: 0, right }}>
              <Text variant="labelSmall" numberOfLines={1} style={{
                position: 'absolute', width: left - 6, top: -8, textAlign: 'right', color: colors.onSurfaceVariant,
              }}>{printed.length > 6 || (value !== 0 && Math.abs(value) < 0.001)
                ? shortNumber.format(value) : printed}</Text>
              <View style={{ marginLeft: left, height: 1, backgroundColor: colors.outlineVariant }} />
            </View>;
          })}
          {ticks.map((time, index) => <View key={time} style={{ position: 'absolute', left: x(time), top: 8 }}>
            <View style={{ height, width: 1, backgroundColor: colors.outlineVariant }} />
            <Text variant="labelSmall" numberOfLines={1} style={{ position: 'absolute', top: height + 7, width: 70,
              left: ticks.length === 1 || index === 1 ? -35 : index === 0 ? 0 : -70,
              textAlign: ticks.length === 1 || index === 1 ? 'center' : index === 0 ? 'left' : 'right',
              color: colors.onSurfaceVariant,
            }}>{date.format(time)}</Text>
          </View>)}
          {coords.map((point, index) => {
            const previous = coords[index - 1];
            return point && previous && segment(previous, point, colors.primary, index);
          })}
          {coords.map((point, index) => point && <View key={index} style={{
            position: 'absolute', left: point.x - (index === active ? 5 : 2),
            top: point.y - (index === active ? 5 : 2), width: index === active ? 10 : 4,
            height: index === active ? 10 : 4, borderRadius: 5,
            backgroundColor: index === active ? colors.tertiary : colors.primary,
          }} />)}
        </View>
      </Pressable>}
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap',
        alignItems: 'center', justifyContent: 'space-between', columnGap: 10 }}>
        <Text variant="labelMedium">{chosen.label}</Text>
        <Text variant="titleMedium" style={{ color: colors.primary }}>{format(chosen.value!)}</Text>
      </View>
    </View>
  </Card>;
}

function segment(from: Position, to: Position, color: string, key: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  return <View key={key} style={{
    position: 'absolute', width: length, height: 2, left: (from.x + to.x - length) / 2,
    top: (from.y + to.y) / 2 - 1, backgroundColor: color,
    transform: [{ rotate: Math.atan2(dy, dx) + 'rad' }],
  }} />;
}
