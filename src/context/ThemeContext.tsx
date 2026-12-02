import React, { createContext, useContext, useMemo } from 'react';
import { resolveWidgetTheme, type ResolvedTheme } from '../registry/themes';
import type { AppSettings, WidgetInstanceConfig } from '../types/overlay';
import { createDefaultConfig } from '../registry/widgets';

const defaultResolved = resolveWidgetTheme(createDefaultConfig().settings);

const ThemeContext = createContext<ResolvedTheme>(defaultResolved);

interface WidgetThemeProviderProps {
  settings: AppSettings;
  widgetConfig?: WidgetInstanceConfig;
  children: React.ReactNode;
}

export const WidgetThemeProvider: React.FC<WidgetThemeProviderProps> = ({
  settings,
  widgetConfig,
  children,
}) => {
  const resolved = useMemo(
    () => resolveWidgetTheme(settings, widgetConfig),
    [settings, widgetConfig]
  );

  return <ThemeContext.Provider value={resolved}>{children}</ThemeContext.Provider>;
};

export function useWidgetTheme(): ResolvedTheme {
  return useContext(ThemeContext);
}
