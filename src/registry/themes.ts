import type {
  AppSettings,
  BadgeStyle,
  ClassBarStyle,
  ColorblindMode,
  ColumnChoiceDef,
  DensityMode,
  FontFamilyId,
  PlayerRowStyle,
  SurfaceStyle,
  ThemeId,
  WidgetInstanceConfig,
} from '../types/overlay';

export interface SemanticPalette {
  throttle: string;
  throttle2: string;
  brake: string;
  brake2: string;
  clutch: string;
  deltaGood: string;
  deltaBad: string;
  fastest: string;
  warn: string;
  crit: string;
  speed: string;
  lappedAhead: string;
  lappedBehind: string;
}

export interface ThemePreset {
  id: ThemeId;
  group: 'pro' | 'classic';
  inspiration?: string;
  name: string;
  description: string;
  mode: 'dark' | 'light';
  bgRgb: string;
  headerBg: string;
  footerBg: string;
  rowAltBg: string;
  borderColor: string;
  defaultAccent: string;
  defaultPlayerColor: string;
  defaultRadius: number;
  defaultOpacity: number;
  defaultSurface: SurfaceStyle;
  defaultClassBar: ClassBarStyle;
  defaultBadge: BadgeStyle;
  defaultPlayerRow: PlayerRowStyle;
  defaultFontFamily: FontFamilyId;
  defaultMonoNumbers: boolean;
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
  footerBg: string;
  rowAltBg: string;
  borderColor: string;
  borderWidth: number;
  accentColor: string;
  playerHighlightColor: string;
  borderRadius: number;
  surfaceStyle: SurfaceStyle;
  classBarStyle: ClassBarStyle;
  badgeStyle: BadgeStyle;
  playerRowStyle: PlayerRowStyle;
  fontFamily: FontFamilyId;
  fontFamilyCss: string;
  monoNumbers: boolean;
  numFontCss: string;
  density: DensityMode;
  shadow: string;
  recessedShadow: string;
  pattern: 'none' | 'carbon' | 'stripe';
  effectiveOpacity: number;
  showHeader: boolean;
  showFooter: boolean;
  blurEnabled: boolean;
  lowPerformanceMode: boolean;
  colorblindMode: ColorblindMode;
  palette: SemanticPalette;
  compact: boolean;
  fontScale: number;
}

export const FONT_FAMILY_OPTIONS: Array<{ id: FontFamilyId; label: string; css: string; hint: string }> = [
  {
    id: 'onest',
    label: 'Onest (Sport)',
    css: "'Onest', 'Inter', system-ui, -apple-system, sans-serif",
    hint: 'Géométrique rond, lecture ultra-rapide en course',
  },
  {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    css: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    hint: 'Moderne, éditorial et épuré',
  },
  {
    id: 'inter',
    label: 'Inter (Ingénieur)',
    css: "'Inter', 'Segoe UI', system-ui, sans-serif",
    hint: 'Neutre, équilibré et précis',
  },
  {
    id: 'archivo',
    label: 'Archivo Motorsport',
    css: "'Archivo', 'Inter', system-ui, sans-serif",
    hint: 'Style diffusion TV & sport auto',
  },
  {
    id: 'jetbrains',
    label: 'JetBrains Mono (Télémétrie)',
    css: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    hint: 'Monospace intégral avec zéros barrés',
  },
];

export const FONT_CSS_MAP: Record<FontFamilyId, string> = FONT_FAMILY_OPTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item.css;
    return acc;
  },
  {} as Record<FontFamilyId, string>
);

export const COLORBLIND_PALETTES: Record<ColorblindMode, SemanticPalette> = {
  none: {
    throttle: '#27E88D',
    throttle2: '#5BFFA1',
    brake: '#FF3C22',
    brake2: '#FF7567',
    clutch: '#38BDF8',
    deltaGood: '#00FF6A',
    deltaBad: '#FF3C22',
    fastest: '#E285FF',
    warn: '#FFB84D',
    crit: '#FF0051',
    speed: '#33DAEC',
    lappedAhead: '#F43F5E',
    lappedBehind: '#38BDF8',
  },
  deuteranopia: {
    throttle: '#0BA7FF',
    throttle2: '#56C6FF',
    brake: '#E69F00',
    brake2: '#F0B85A',
    clutch: '#A78BFA',
    deltaGood: '#0BA7FF',
    deltaBad: '#E69F00',
    fastest: '#E285FF',
    warn: '#FFF027',
    crit: '#E69F00',
    speed: '#56C6FF',
    lappedAhead: '#E69F00',
    lappedBehind: '#0BA7FF',
  },
  protanopia: {
    throttle: '#0BA7FF',
    throttle2: '#56C6FF',
    brake: '#E69F00',
    brake2: '#F0B85A',
    clutch: '#A78BFA',
    deltaGood: '#0BA7FF',
    deltaBad: '#E69F00',
    fastest: '#E285FF',
    warn: '#FFF027',
    crit: '#E69F00',
    speed: '#56C6FF',
    lappedAhead: '#E69F00',
    lappedBehind: '#0BA7FF',
  },
  tritanopia: {
    throttle: '#009E73',
    throttle2: '#33B98F',
    brake: '#D55E00',
    brake2: '#E57A33',
    clutch: '#56B4E9',
    deltaGood: '#009E73',
    deltaBad: '#D55E00',
    fastest: '#CC79A7',
    warn: '#CC79A7',
    crit: '#D55E00',
    speed: '#56B4E9',
    lappedAhead: '#D55E00',
    lappedBehind: '#009E73',
  },
};

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  'oled-pro': {
    id: 'oled-pro',
    group: 'pro',
    inspiration: 'Cockpit DDU',
    name: 'OLED Pro',
    description: 'Noir OLED profond, en-têtes ultra-fins, bordures hairline et contraste maximal sans flou.',
    mode: 'dark',
    bgRgb: '7, 8, 10',
    headerBg: 'rgba(17, 19, 24, 0.96)',
    footerBg: 'rgba(14, 16, 21, 0.96)',
    rowAltBg: 'rgba(255, 255, 255, 0.022)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    defaultAccent: '#ef4444',
    defaultPlayerColor: '#f59e0b',
    defaultRadius: 6,
    defaultOpacity: 0.95,
    defaultSurface: 'flat',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: 'none',
    pattern: 'none',
  },
  'lumina-broadcast': {
    id: 'lumina-broadcast',
    group: 'pro',
    inspiration: 'Broadcast',
    name: 'Broadcast Dark',
    description: 'Charbon mat encadré, barres de classe inclinées, pills iR contrastées et surbrillance or.',
    mode: 'dark',
    bgRgb: '20, 22, 27',
    headerBg: 'rgba(30, 32, 39, 0.96)',
    footerBg: 'rgba(26, 28, 34, 0.96)',
    rowAltBg: 'rgba(255, 255, 255, 0.022)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    defaultAccent: '#facc15',
    defaultPlayerColor: '#8b7735',
    defaultRadius: 7,
    defaultOpacity: 0.94,
    defaultSurface: 'bordered',
    defaultClassBar: 'slanted-glow',
    defaultBadge: 'split-pill',
    defaultPlayerRow: 'gold-tint',
    defaultFontFamily: 'onest',
    defaultMonoNumbers: false,
    shadow: '0 4px 14px rgba(0, 0, 0, 0.38)',
    pattern: 'none',
  },
  'liquid-glass': {
    id: 'liquid-glass',
    group: 'pro',
    inspiration: 'Verre fumé',
    name: 'Frosted Glass',
    description: 'Verre sombre surélevé à profondeur interne, jauges creusées et accent vert émeraude.',
    mode: 'dark',
    bgRgb: '6, 8, 12',
    headerBg: 'rgba(255, 255, 255, 0.04)',
    footerBg: 'rgba(0, 0, 0, 0.28)',
    rowAltBg: 'rgba(255, 255, 255, 0.028)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    defaultAccent: '#4DE95F',
    defaultPlayerColor: '#4DE95F',
    defaultRadius: 8,
    defaultOpacity: 0.68,
    defaultSurface: 'raised-glass',
    defaultClassBar: 'smoked-tab',
    defaultBadge: 'glass-chip',
    defaultPlayerRow: 'emerald-glass',
    defaultFontFamily: 'jakarta',
    defaultMonoNumbers: false,
    shadow: 'none',
    pattern: 'none',
  },
  'p1-engineering': {
    id: 'p1-engineering',
    group: 'pro',
    inspiration: 'Ingénieur',
    name: 'Pitwall Cobalt',
    description: 'Ardoise sombre dense, indicateurs verticaux, chiffres monospace et dégradé bleu cobalt.',
    mode: 'dark',
    bgRgb: '14, 16, 21',
    headerBg: 'rgba(24, 27, 34, 0.96)',
    footerBg: 'rgba(24, 27, 34, 0.96)',
    rowAltBg: 'rgba(255, 255, 255, 0.028)',
    borderColor: 'rgba(255, 255, 255, 0.09)',
    defaultAccent: '#2b6bff',
    defaultPlayerColor: '#2b6bff',
    defaultRadius: 6,
    defaultOpacity: 0.94,
    defaultSurface: 'flat',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 4px 12px rgba(0, 0, 0, 0.42)',
    pattern: 'none',
  },
  'p1-carbon': {
    id: 'p1-carbon',
    group: 'pro',
    inspiration: 'Monochrome',
    name: 'Carbon Matte',
    description: 'Noir carbone neutre monochrome avec accent argent glacé et lisibilité chirurgicale.',
    mode: 'dark',
    bgRgb: '15, 16, 19',
    headerBg: 'rgba(25, 26, 30, 0.96)',
    footerBg: 'rgba(25, 26, 30, 0.96)',
    rowAltBg: 'rgba(255, 255, 255, 0.026)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    defaultAccent: '#e8ecf3',
    defaultPlayerColor: '#94a3b8',
    defaultRadius: 6,
    defaultOpacity: 0.94,
    defaultSurface: 'flat',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
    pattern: 'carbon',
  },
  'p1-ember': {
    id: 'p1-ember',
    group: 'pro',
    inspiration: 'Endurance',
    name: 'Ember GT',
    description: 'Fond sombre chaud avec accent orange braise et surbrillance cuivre.',
    mode: 'dark',
    bgRgb: '22, 15, 12',
    headerBg: 'rgba(36, 26, 22, 0.96)',
    footerBg: 'rgba(36, 26, 22, 0.96)',
    rowAltBg: 'rgba(255, 160, 110, 0.032)',
    borderColor: 'rgba(255, 122, 60, 0.18)',
    defaultAccent: '#ff7a3c',
    defaultPlayerColor: '#ff7a3c',
    defaultRadius: 6,
    defaultOpacity: 0.94,
    defaultSurface: 'flat',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
    pattern: 'none',
  },
  'p1-teal': {
    id: 'p1-teal',
    group: 'pro',
    inspiration: 'Télémétrie',
    name: 'Teal Telemetry',
    description: 'Ardoise pétrole foncé avec accent turquoise haute netteté.',
    mode: 'dark',
    bgRgb: '10, 22, 20',
    headerBg: 'rgba(20, 34, 32, 0.96)',
    footerBg: 'rgba(20, 34, 32, 0.96)',
    rowAltBg: 'rgba(31, 200, 180, 0.03)',
    borderColor: 'rgba(31, 200, 180, 0.2)',
    defaultAccent: '#1fc8b4',
    defaultPlayerColor: '#1fc8b4',
    defaultRadius: 6,
    defaultOpacity: 0.94,
    defaultSurface: 'flat',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
    pattern: 'none',
  },
  'p1-neon': {
    id: 'p1-neon',
    group: 'pro',
    inspiration: 'Nuit',
    name: 'Night Violet',
    description: 'Base nocturne teintée violet électrique pour roulage de nuit ou stream.',
    mode: 'dark',
    bgRgb: '19, 12, 27',
    headerBg: 'rgba(32, 24, 40, 0.96)',
    footerBg: 'rgba(32, 24, 40, 0.96)',
    rowAltBg: 'rgba(199, 91, 255, 0.03)',
    borderColor: 'rgba(199, 91, 255, 0.22)',
    defaultAccent: '#c75bff',
    defaultPlayerColor: '#c75bff',
    defaultRadius: 6,
    defaultOpacity: 0.94,
    defaultSurface: 'flat',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
    pattern: 'none',
  },
  'motorsport-dark': {
    id: 'motorsport-dark',
    group: 'classic',
    name: 'Motorsport Dark',
    description: 'Verre sombre équilibré avec accent cyan télémétrie.',
    mode: 'dark',
    bgRgb: '10, 13, 20',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    footerBg: 'rgba(255, 255, 255, 0.02)',
    rowAltBg: 'rgba(255, 255, 255, 0.02)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    defaultAccent: '#00d4ff',
    defaultPlayerColor: '#00d4ff',
    defaultRadius: 8,
    defaultOpacity: 0.92,
    defaultSurface: 'bordered',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'compact',
    defaultPlayerRow: 'accent-tint',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 6px 18px rgba(0, 0, 0, 0.4)',
    pattern: 'none',
  },
  'f1-broadcast': {
    id: 'f1-broadcast',
    group: 'classic',
    name: 'TV Broadcast',
    description: 'Style diffusion TV contrasté avec bandeau rouge racing.',
    mode: 'dark',
    bgRgb: '11, 11, 16',
    headerBg: 'rgba(225, 6, 0, 0.14)',
    footerBg: 'rgba(18, 18, 24, 0.95)',
    rowAltBg: 'rgba(255, 255, 255, 0.025)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    defaultAccent: '#e10600',
    defaultPlayerColor: '#e10600',
    defaultRadius: 6,
    defaultOpacity: 0.94,
    defaultSurface: 'bordered',
    defaultClassBar: 'slanted-glow',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'archivo',
    defaultMonoNumbers: true,
    shadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
    pattern: 'stripe',
  },
  'gt3-cockpit': {
    id: 'gt3-cockpit',
    group: 'classic',
    name: 'Carbon Endurance',
    description: 'Texture fibre de carbone cockpit avec accent jaune endurance.',
    mode: 'dark',
    bgRgb: '15, 17, 21',
    headerBg: 'rgba(250, 204, 21, 0.08)',
    footerBg: 'rgba(20, 22, 26, 0.94)',
    rowAltBg: 'rgba(255, 255, 255, 0.025)',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    defaultAccent: '#facc15',
    defaultPlayerColor: '#facc15',
    defaultRadius: 7,
    defaultOpacity: 0.92,
    defaultSurface: 'bordered',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'gold-tint',
    defaultFontFamily: 'archivo',
    defaultMonoNumbers: true,
    shadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
    pattern: 'carbon',
  },
  'cyber-neon': {
    id: 'cyber-neon',
    group: 'classic',
    name: 'Midnight Neon',
    description: 'Bleu nuit profond avec bordure cyan et accent magenta.',
    mode: 'dark',
    bgRgb: '8, 11, 24',
    headerBg: 'rgba(236, 72, 153, 0.11)',
    footerBg: 'rgba(10, 14, 32, 0.92)',
    rowAltBg: 'rgba(0, 212, 255, 0.03)',
    borderColor: 'rgba(0, 212, 255, 0.28)',
    defaultAccent: '#ec4899',
    defaultPlayerColor: '#ec4899',
    defaultRadius: 10,
    defaultOpacity: 0.9,
    defaultSurface: 'raised-glass',
    defaultClassBar: 'slanted-glow',
    defaultBadge: 'glass-chip',
    defaultPlayerRow: 'accent-gradient',
    defaultFontFamily: 'jakarta',
    defaultMonoNumbers: true,
    shadow: '0 0 14px rgba(0, 212, 255, 0.16)',
    pattern: 'none',
  },
  'minimal-transparent': {
    id: 'minimal-transparent',
    group: 'classic',
    name: 'Minimal HUD',
    description: 'Fond très discret et sans en-tête pour une immersion maximale.',
    mode: 'dark',
    bgRgb: '5, 7, 11',
    headerBg: 'transparent',
    footerBg: 'transparent',
    rowAltBg: 'rgba(255, 255, 255, 0.02)',
    borderColor: 'rgba(255, 255, 255, 0.06)',
    defaultAccent: '#38bdf8',
    defaultPlayerColor: '#38bdf8',
    defaultRadius: 6,
    defaultOpacity: 0.55,
    defaultSurface: 'minimal',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'glass-chip',
    defaultPlayerRow: 'accent-tint',
    defaultFontFamily: 'onest',
    defaultMonoNumbers: false,
    shadow: 'none',
    pattern: 'none',
    opacityMultiplier: 0.65,
    defaultHideHeaders: true,
  },
  'high-contrast-day': {
    id: 'high-contrast-day',
    group: 'classic',
    name: 'Daylight Pro',
    description: 'Thème clair contrasté idéal en plein jour ou pour streamer.',
    mode: 'light',
    bgRgb: '241, 245, 249',
    headerBg: 'rgba(15, 23, 42, 0.06)',
    footerBg: 'rgba(15, 23, 42, 0.05)',
    rowAltBg: 'rgba(15, 23, 42, 0.03)',
    borderColor: 'rgba(15, 23, 42, 0.16)',
    defaultAccent: '#2563eb',
    defaultPlayerColor: '#2563eb',
    defaultRadius: 8,
    defaultOpacity: 0.94,
    defaultSurface: 'bordered',
    defaultClassBar: 'vertical-bar',
    defaultBadge: 'solid-pill',
    defaultPlayerRow: 'accent-tint',
    defaultFontFamily: 'inter',
    defaultMonoNumbers: true,
    shadow: '0 6px 18px rgba(15, 23, 42, 0.14)',
    pattern: 'none',
  },
};

export const THEME_LIST: ThemePreset[] = Object.values(THEME_PRESETS);

const GLOBAL_FONT_SCALE: Record<AppSettings['fontSize'], number> = {
  xs: 0.84,
  sm: 0.92,
  md: 1.0,
  lg: 1.1,
  xl: 1.2,
};

export function hexToRgbString(hex: string): string | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgbString(hex);
  if (!rgb) return hex;
  return `rgba(${rgb}, ${alpha})`;
}

export function parseColumnsSetting(
  raw: string | number | boolean | undefined,
  choices: ColumnChoiceDef[]
): string[] {
  const validIds = new Set(choices.map((c) => c.id));
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = raw
      .split(',')
      .map((s) => s.trim())
      .filter((id) => validIds.has(id));
    if (parsed.length > 0) return parsed;
  }
  return choices.filter((c) => c.defaultVisible !== false).map((c) => c.id);
}

const RAISED_GLASS_SHADOW_DARK = [
  'inset 0 1px 0 rgba(255, 255, 255, 0.17)',
  'inset 0 7px 12px -8px rgba(255, 255, 255, 0.08)',
  'inset 0 0 0 1px rgba(255, 255, 255, 0.09)',
  'inset 0 -1px 0 rgba(0, 0, 0, 0.34)',
  'inset 0 -6px 10px -6px rgba(0, 0, 0, 0.32)',
].join(', ');

const RAISED_GLASS_SHADOW_LIGHT = [
  'inset 0 1px 0 rgba(255, 255, 255, 0.85)',
  'inset 0 0 0 1px rgba(15, 23, 42, 0.12)',
  'inset 0 -1px 0 rgba(15, 23, 42, 0.15)',
].join(', ');

const RECESSED_SHADOW_DARK = 'inset 0 2px 4px rgba(0, 0, 0, 0.65), inset 0 0 0 1px rgba(0, 0, 0, 0.45)';
const RECESSED_SHADOW_LIGHT = 'inset 0 1px 3px rgba(15, 23, 42, 0.18), inset 0 0 0 1px rgba(15, 23, 42, 0.12)';

export function resolveWidgetTheme(
  settings: AppSettings,
  widgetConfig?: WidgetInstanceConfig
): ResolvedTheme {
  const themeId =
    widgetConfig?.themeOverride && THEME_PRESETS[widgetConfig.themeOverride]
      ? widgetConfig.themeOverride
      : settings.themeId;

  const preset = THEME_PRESETS[themeId] ?? THEME_PRESETS['lumina-broadcast'];
  const isOverriddenTheme = Boolean(widgetConfig?.themeOverride && widgetConfig.themeOverride !== settings.themeId);

  const surfaceStyle: SurfaceStyle =
    widgetConfig?.surfaceOverride && widgetConfig.surfaceOverride !== 'inherit'
      ? widgetConfig.surfaceOverride
      : settings.surfaceStyle && settings.surfaceStyle !== 'theme'
      ? settings.surfaceStyle
      : preset.defaultSurface;

  const classBarStyle: ClassBarStyle =
    settings.classBarStyle && settings.classBarStyle !== 'theme'
      ? settings.classBarStyle
      : preset.defaultClassBar;

  const badgeStyle: BadgeStyle =
    settings.badgeStyle && settings.badgeStyle !== 'theme'
      ? settings.badgeStyle
      : preset.defaultBadge;

  const playerRowStyle: PlayerRowStyle =
    settings.playerRowStyle && settings.playerRowStyle !== 'theme'
      ? settings.playerRowStyle
      : preset.defaultPlayerRow;

  const fontFamily: FontFamilyId =
    settings.fontFamily && settings.fontFamily !== 'theme'
      ? settings.fontFamily
      : preset.defaultFontFamily;

  const monoNumbers =
    settings.fontFamily === 'theme' && !isOverriddenTheme
      ? settings.monoNumbers ?? preset.defaultMonoNumbers
      : settings.monoNumbers ?? preset.defaultMonoNumbers;

  const customBgRgb =
    (widgetConfig?.bgColorOverride && hexToRgbString(widgetConfig.bgColorOverride)) ||
    (!isOverriddenTheme && settings.customBgColor && hexToRgbString(settings.customBgColor)) ||
    preset.bgRgb;

  const globalOpacity = settings.globalOpacity ?? 1;
  const widgetOpacity = widgetConfig?.opacity ?? preset.defaultOpacity;
  const surfaceOpacityMul =
    surfaceStyle === 'minimal' ? 0.58 : surfaceStyle === 'raised-glass' ? 0.72 : 1;
  const themeMul = preset.opacityMultiplier ?? 1;
  const effectiveOpacity = Math.max(
    0.1,
    Math.min(1, widgetOpacity * globalOpacity * Math.min(surfaceOpacityMul, themeMul))
  );

  const accentColor =
    widgetConfig?.accentOverride && widgetConfig.accentOverride.trim() !== ''
      ? widgetConfig.accentOverride
      : isOverriddenTheme
      ? preset.defaultAccent
      : settings.accentColor || preset.defaultAccent;

  const playerHighlightColor =
    !isOverriddenTheme && settings.playerHighlightColor && settings.playerHighlightColor.trim() !== ''
      ? settings.playerHighlightColor
      : preset.defaultPlayerColor;

  const borderRadius =
    widgetConfig && widgetConfig.borderRadiusOverride >= 0
      ? widgetConfig.borderRadiusOverride
      : settings.borderRadius ?? preset.defaultRadius;

  let showHeader = settings.showHeaders;
  if ((preset.defaultHideHeaders || surfaceStyle === 'minimal') && settings.showHeaders) {
    showHeader = false;
  }
  if (widgetConfig?.headerMode === 'show') showHeader = true;
  else if (widgetConfig?.headerMode === 'hide') showHeader = false;

  let showFooter = settings.showFooters !== false;
  if (surfaceStyle === 'minimal') showFooter = false;
  if (widgetConfig?.footerMode === 'show') showFooter = true;
  else if (widgetConfig?.footerMode === 'hide') showFooter = false;

  const globalFs = GLOBAL_FONT_SCALE[settings.fontSize] ?? 1.0;
  const widgetFs = widgetConfig?.fontScale ?? 1.0;
  const lowPerformanceMode = Boolean(settings.lowPerformanceMode);

  const borderWidth =
    surfaceStyle === 'minimal' || surfaceStyle === 'raised-glass'
      ? 0
      : settings.borderWidth ?? 1;

  let shadow = 'none';
  if (!lowPerformanceMode) {
    if (surfaceStyle === 'raised-glass') {
      shadow = preset.mode === 'light' ? RAISED_GLASS_SHADOW_LIGHT : RAISED_GLASS_SHADOW_DARK;
    } else if (surfaceStyle === 'bordered') {
      shadow = preset.shadow;
    } else if (surfaceStyle === 'flat') {
      shadow = 'inset 0 0 0 1px rgba(255, 255, 255, 0.06)';
    }
  }

  const colorblindMode: ColorblindMode = settings.colorblindMode ?? 'none';
  const palette = COLORBLIND_PALETTES[colorblindMode] ?? COLORBLIND_PALETTES.none;
  const density: DensityMode = widgetConfig?.compact ? 'compact' : settings.density ?? 'normal';

  const fontFamilyCss = FONT_CSS_MAP[fontFamily] ?? FONT_CSS_MAP.inter;
  const numFontCss = monoNumbers
    ? "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
    : fontFamilyCss;

  return {
    id: preset.id,
    mode: preset.mode,
    bgRgb: customBgRgb,
    headerBg: preset.headerBg,
    footerBg: preset.footerBg,
    rowAltBg: preset.rowAltBg,
    borderColor: preset.borderColor,
    borderWidth,
    accentColor,
    playerHighlightColor,
    borderRadius,
    surfaceStyle,
    classBarStyle,
    badgeStyle,
    playerRowStyle,
    fontFamily,
    fontFamilyCss,
    monoNumbers,
    numFontCss,
    density,
    shadow,
    recessedShadow: lowPerformanceMode
      ? 'none'
      : preset.mode === 'light'
      ? RECESSED_SHADOW_LIGHT
      : RECESSED_SHADOW_DARK,
    pattern: lowPerformanceMode ? 'none' : preset.pattern,
    effectiveOpacity,
    showHeader,
    showFooter,
    blurEnabled: !lowPerformanceMode && settings.blurEnabled,
    lowPerformanceMode,
    colorblindMode,
    palette,
    compact: density === 'compact',
    fontScale: Number((globalFs * widgetFs).toFixed(3)),
  };
}
