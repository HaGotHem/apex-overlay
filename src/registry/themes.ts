import type { AppSettings, ThemeId, WidgetInstanceConfig } from '../types/overlay';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  description: string;
  mode: 'dark' | 'light';
  bgRgb: string;
  headerBg: string;
  borderColor: string;
  defaultAccent: string;
  defaultRadius: number;
  shadow: string;
  pattern: 'none' | 'carbon' | 'stripe';
  opacityMultiplier?: number;
  defaultHideHeaders?: boolean;
}

export interface ResolvedTheme {
  id: ThemeId;
  mode: 'dark' | 'light';
  bgRgb: string;
  headerBg: string;
  borderColor: string;
  accentColor: string;
  borderRadius: number;
  shadow: string;
  pattern: 'none' | 'carbon' | 'stripe';
  effectiveOpacity: number;
  showHeader: boolean;
  blurEnabled: boolean;
  compact: boolean;
  fontScale: number;
}

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  'motorsport-dark': {
    id: 'motorsport-dark',
    name: 'Motorsport Dark',
    description: 'Verre sombre équilibré avec accent cyan télémétrie.',
    mode: 'dark',
    bgRgb: '10, 13, 20',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.11)',
    defaultAccent: '#00d4ff',
    defaultRadius: 12,
    shadow: '0 14px 34px rgba(0, 0, 0, 0.45)',
    pattern: 'none',
  },
  'f1-broadcast': {
    id: 'f1-broadcast',
    name: 'F1 Broadcast TV',
    description: 'Style diffusion TV contrasté avec bandeau rouge racing.',
    mode: 'dark',
    bgRgb: '11, 11, 16',
    headerBg: 'rgba(225, 6, 0, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.16)',
    defaultAccent: '#e10600',
    defaultRadius: 6,
    shadow: '0 12px 28px rgba(0, 0, 0, 0.6)',
    pattern: 'stripe',
  },
  'gt3-cockpit': {
    id: 'gt3-cockpit',
    name: 'GT3 Carbon',
    description: 'Texture fibre de carbone cockpit avec accent jaune endurance.',
    mode: 'dark',
    bgRgb: '16, 18, 22',
    headerBg: 'rgba(250, 204, 21, 0.08)',
    borderColor: 'rgba(148, 163, 184, 0.24)',
    defaultAccent: '#facc15',
    defaultRadius: 8,
    shadow: '0 10px 26px rgba(0, 0, 0, 0.55)',
    pattern: 'carbon',
  },
  'cyber-neon': {
    id: 'cyber-neon',
    name: 'Neon Telemetry',
    description: 'Bleu nuit profond, lueur cyan et accent néon magenta.',
    mode: 'dark',
    bgRgb: '8, 11, 26',
    headerBg: 'rgba(236, 72, 153, 0.11)',
    borderColor: 'rgba(0, 212, 255, 0.32)',
    defaultAccent: '#ec4899',
    defaultRadius: 14,
    shadow: '0 0 22px rgba(0, 212, 255, 0.22)',
    pattern: 'none',
  },
  'minimal-transparent': {
    id: 'minimal-transparent',
    name: 'Ultra-Minimal HUD',
    description: 'Fond très discret et sans en-tête pour une immersion maximale.',
    mode: 'dark',
    bgRgb: '5, 7, 11',
    headerBg: 'transparent',
    borderColor: 'rgba(255, 255, 255, 0.05)',
    defaultAccent: '#38bdf8',
    defaultRadius: 8,
    shadow: 'none',
    pattern: 'none',
    opacityMultiplier: 0.55,
    defaultHideHeaders: true,
  },
  'high-contrast-day': {
    id: 'high-contrast-day',
    name: 'Clair / Haute Lisibilité',
    description: 'Thème clair contrasté idéal en plein jour ou pour streamer.',
    mode: 'light',
    bgRgb: '241, 245, 249',
    headerBg: 'rgba(15, 23, 42, 0.06)',
    borderColor: 'rgba(15, 23, 42, 0.18)',
    defaultAccent: '#2563eb',
    defaultRadius: 10,
    shadow: '0 12px 26px rgba(15, 23, 42, 0.18)',
    pattern: 'none',
  },
};

export const THEME_LIST: ThemePreset[] = Object.values(THEME_PRESETS);

const GLOBAL_FONT_SCALE: Record<AppSettings['fontSize'], number> = {
  sm: 0.9,
  md: 1.0,
  lg: 1.12,
};

export function resolveWidgetTheme(
  settings: AppSettings,
  widgetConfig?: WidgetInstanceConfig
): ResolvedTheme {
  const preset = THEME_PRESETS[settings.themeId] ?? THEME_PRESETS['motorsport-dark'];
  const baseOpacity = widgetConfig?.opacity ?? 0.92;
  const effectiveOpacity = Math.max(
    0.1,
    Math.min(1, baseOpacity * (preset.opacityMultiplier ?? 1))
  );

  const accentColor =
    widgetConfig?.accentOverride && widgetConfig.accentOverride.trim() !== ''
      ? widgetConfig.accentOverride
      : settings.accentColor || preset.defaultAccent;

  const borderRadius =
    widgetConfig && widgetConfig.borderRadiusOverride >= 0
      ? widgetConfig.borderRadiusOverride
      : settings.borderRadius ?? preset.defaultRadius;

  let showHeader = settings.showHeaders;
  if (preset.defaultHideHeaders && settings.showHeaders) {
    // Minimal preset hides headers by default unless widget explicitly sets 'show'
    showHeader = false;
  }
  if (widgetConfig?.headerMode === 'show') showHeader = true;
  else if (widgetConfig?.headerMode === 'hide') showHeader = false;

  const globalFs = GLOBAL_FONT_SCALE[settings.fontSize] ?? 1.0;
  const widgetFs = widgetConfig?.fontScale ?? 1.0;

  return {
    id: preset.id,
    mode: preset.mode,
    bgRgb: preset.bgRgb,
    headerBg: preset.headerBg,
    borderColor: preset.borderColor,
    accentColor,
    borderRadius,
    shadow: preset.shadow,
    pattern: preset.pattern,
    effectiveOpacity,
    showHeader,
    blurEnabled: settings.blurEnabled,
    compact: widgetConfig?.compact ?? false,
    fontScale: Number((globalFs * widgetFs).toFixed(3)),
  };
}
