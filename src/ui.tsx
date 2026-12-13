import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type PropsWithChildren } from 'react';
import { ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function Page({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  return <ScrollView keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 + insets.bottom }}>
    {children}
  </ScrollView>;
}

export function useList<T>(load: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[]>();
  const [failed, setFailed] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setFailed(false);
    load().then(data => {
      if (active) setRows(data);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [load]));
  const status = failed ? 'Αποτυχία ανάγνωσης δεδομένων.' :
    rows === undefined ? 'Φόρτωση…' : '';
  return { rows, status: status ? <Text>{status}</Text> : null };
}

export function displayTime(time: string) {
  const [year, month, day] = time.slice(0, 10).split('-');
  return [day, month, year].join('/') + ' · ' + time.slice(11, 16);
}

export const numberFormat = new Intl.NumberFormat('el-GR', { maximumSignificantDigits: 17 });
