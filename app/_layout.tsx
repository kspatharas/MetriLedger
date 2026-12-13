import { ReloadTheme, ThemeToggle } from '../src/theme';
import { Stack, router } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { IconButton, MD3DarkTheme, MD3LightTheme, PaperProvider } from 'react-native-paper';
import { initialize } from '../src/database';

export default function Layout() {
  return <SQLiteProvider databaseName="metriledger.db" onInit={initialize}>
    <Navigation />
  </SQLiteProvider>;
}

function Navigation() {
  const db = useSQLiteContext();
  const readTheme = useCallback(() =>
    db.getFirstSync<{value: string}>("SELECT value FROM preferences WHERE key='theme'")?.value ?? 'system', [db]);
  const scheme = useColorScheme();
  const [mode, setMode] = useState(readTheme);
  const dark = (mode === 'system' ? scheme : mode) === 'dark';
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  const colors = {
    ...base.colors,
    primary: dark ? '#80dfc5' : '#006956',
    onPrimary: dark ? '#00382e' : '#ffffff',
    surface: dark ? '#192b2a' : '#ffffff',
    background: dark ? '#0e1c1c' : '#f2f7f5',
    secondaryContainer: dark ? '#21483f' : '#d6f4eb',
    onSecondaryContainer: dark ? '#dafff3' : '#09483a',
  };

  function toggle() {
    const next = dark ? 'light' : 'dark';
    db.runSync("INSERT OR REPLACE INTO preferences(key,value) VALUES ('theme',?)", next);
    setMode(next);
  }

  return <PaperProvider theme={{ ...base, colors }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <ReloadTheme.Provider value={() => setMode(readTheme())}>
      <ThemeToggle.Provider value={toggle}>
      <Stack screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.onSurface, headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
        <Stack.Screen name="index" options={{
          title: 'MetriLedger',
          headerRight: () => <IconButton icon="cog-outline"
            accessibilityLabel="Ρυθμίσεις" onPress={() => router.push('/settings')} />,
        }} />
        <Stack.Screen name="new" options={{ title: 'Νέος μετρητής' }} />
        <Stack.Screen name="meter-order" options={{ title: 'Σειρά μετρητών' }} />
        <Stack.Screen name="meter" options={{ title: 'Ιστορικό' }} />
        <Stack.Screen name="statistics" options={{ title: 'Στατιστικά' }} />
        <Stack.Screen name="reading" options={{ title: 'Νέα ένδειξη' }} />
        <Stack.Screen name="backup" options={{ title: 'Αντίγραφα ασφαλείας' }} />
        <Stack.Screen name="settings" options={{ title: 'Ρυθμίσεις' }} />
      </Stack>
      </ThemeToggle.Provider>
    </ReloadTheme.Provider>
  </PaperProvider>;
}
