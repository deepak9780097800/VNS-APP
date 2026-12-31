import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorTokens } from './colors';
import { radii, spacing } from './spacing';
import { typography } from './typography';

export type Theme = {
  dark: boolean;
  colors: ColorTokens;
  typography: typeof typography;
  spacing: typeof spacing;
  radii: typeof radii;
};

export const lightTheme: Theme = {
  dark: false,
  colors: lightColors,
  typography,
  spacing,
  radii,
};

export const darkTheme: Theme = {
  dark: true,
  colors: darkColors,
  typography,
  spacing,
  radii,
};

const ThemeContext = createContext<Theme>(lightTheme);

/**
 * Subscribes once to the OS color scheme at the app root and provides
 * the resolved Theme to all descendants without per-component subscriptions.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? darkTheme : lightTheme;
  return createElement(ThemeContext.Provider, { value: theme }, children);
}

/**
 * Reads the active theme from ThemeProvider context (defaults to lightTheme).
 */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export { lightColors, darkColors, spacing, radii, typography };
export type { ColorTokens };
