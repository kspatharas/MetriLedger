import { createContext } from 'react';

export const ThemeToggle = createContext<() => void>(() => {});
export const ReloadTheme = createContext<() => void>(() => {});
