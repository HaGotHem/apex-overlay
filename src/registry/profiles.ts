import type { AppConfig, LayoutProfile, WidgetId } from '../types/overlay';
import { THEME_PRESETS } from './themes';
import { WIDGET_REGISTRY } from './widgets';

export const BUILTIN_PROFILES: LayoutProfile[] = [
  {
    id: 'sprint',
    name: 'Sprint Race',
    description: 'Cockpit complet : DDU Pro, Standings, Relative, Fuel, Inputs, Delta, Radar et Track Map.',
    builtIn: true,
    settingsPatch: {
      themeId: 'oled-pro',
      accentColor: '#ef4444',
      surfaceStyle: 'theme',
      classBarStyle: 'theme',
      badgeStyle: 'theme',
      playerRowStyle: 'theme',
      fontFamily: 'theme',
      monoNumbers: true,
      density: 'normal',
      borderRadius: 6,
      globalOpacity: 1,
      showHeaders: true,
      showFooters: true,
    },
    enabledWidgets: [
      'standings',
      'relative',
      'fuel-calculator',
      'inputs-graph',
      'delta',
      'radar',
      'track-map',
      'flags',
      'race-dashboard',
    ],
  },
  {
    id: 'endurance',
    name: 'Endurance Multiclasse',
    description: 'Configuration ingénieur complète : Pit Window, Tyres, Conditions piste, Fuel, Standings et Relative.',
    builtIn: true,
    settingsPatch: {
      themeId: 'p1-engineering',
      accentColor: '#2b6bff',
      surfaceStyle: 'theme',
      classBarStyle: 'theme',
      badgeStyle: 'theme',
      playerRowStyle: 'theme',
      fontFamily: 'theme',
      monoNumbers: true,
      density: 'compact',
      borderRadius: 6,
      globalOpacity: 1,
      showHeaders: true,
      showFooters: true,
    },
    enabledWidgets: [
      'standings',
      'relative',
      'fuel-calculator',
      'pit-window',
      'tyres',
      'track-conditions',
      'track-map',
      'wind',
      'inputs-graph',
      'delta',
    ],
  },
  {
    id: 'hotlap',
    name: 'Qualif & Télémétrie',
    description: 'Focus pilotage pur : DDU Pro, Delta, Inputs, Pedals, Tyres, Lap History et Consistency.',
    builtIn: true,
    settingsPatch: {
      themeId: 'liquid-glass',
      accentColor: '#4DE95F',
      surfaceStyle: 'theme',
      classBarStyle: 'theme',
      badgeStyle: 'theme',
      playerRowStyle: 'theme',
      fontFamily: 'theme',
      monoNumbers: false,
      density: 'normal',
      borderRadius: 8,
      globalOpacity: 1,
      showHeaders: true,
      showFooters: false,
      blurEnabled: true,
    },
    enabledWidgets: [
      'race-dashboard',
      'delta',
      'inputs-graph',
      'pedals',
      'tyres',
      'lap-history',
      'consistency',
      'relative',
    ],
  },
  {
    id: 'stream',
    name: 'Broadcast / Stream OBS',
    description: 'Mise en scène streaming complète avec Timing Tower, Ticker, Stream Counters et Garage Cover.',
    builtIn: true,
    settingsPatch: {
      themeId: 'lumina-broadcast',
      accentColor: '#facc15',
      surfaceStyle: 'bordered',
      classBarStyle: 'slanted-glow',
      badgeStyle: 'split-pill',
      playerRowStyle: 'gold-tint',
      fontFamily: 'onest',
      monoNumbers: false,
      density: 'normal',
      borderRadius: 7,
      globalOpacity: 1,
      showHeaders: true,
      showFooters: true,
    },
    enabledWidgets: [
      'timing-tower',
      'standings-ticker',
      'relative',
      'inputs-graph',
      'delta',
      'track-map',
      'stream-counters',
      'garage-cover',
    ],
  },
  {
    id: 'minimal-vr',
    name: 'Minimal / VR (FPS+)',
    description: 'Ultra-léger, zéro distraction et mode basse performance pour VR ou triple-screen.',
    builtIn: true,
    settingsPatch: {
      themeId: 'minimal-transparent',
      accentColor: '#38bdf8',
      surfaceStyle: 'minimal',
      classBarStyle: 'vertical-bar',
      badgeStyle: 'glass-chip',
      playerRowStyle: 'emerald-glass',
      fontFamily: 'onest',
      monoNumbers: true,
      density: 'compact',
      borderRadius: 6,
      globalOpacity: 0.85,
      showHeaders: false,
      showFooters: false,
      lowPerformanceMode: true,
      blurEnabled: false,
    },
    enabledWidgets: ['relative', 'radar', 'delta', 'fuel-calculator'],
  },
];

export function applyProfileToConfig(
  config: AppConfig,
  profileId: string
): AppConfig {
  const profile = config.profiles.find((p) => p.id === profileId);
  if (!profile) return config;

  const nextSettings = {
    ...config.settings,
    ...profile.settingsPatch,
  };

  // Sync default accent if theme changed and profile didn't hardcode accentColor
  if (profile.settingsPatch.themeId && !profile.settingsPatch.accentColor) {
    const preset = THEME_PRESETS[profile.settingsPatch.themeId];
    if (preset) {
      nextSettings.accentColor = preset.defaultAccent;
    }
  }

  const enabledSet = new Set<WidgetId>(profile.enabledWidgets);
  const nextWidgets = { ...config.widgets };

  for (const meta of WIDGET_REGISTRY) {
    const cur = nextWidgets[meta.id];
    const override = profile.widgetOverrides?.[meta.id];
    nextWidgets[meta.id] = {
      ...cur,
      ...(override ?? {}),
      enabled: enabledSet.has(meta.id),
      settings: override?.settings ? { ...cur.settings, ...override.settings } : cur.settings,
    };
  }

  return {
    ...config,
    activeProfileId: profile.id,
    settings: nextSettings,
    widgets: nextWidgets,
  };
}

export function snapshotCurrentProfile(
  config: AppConfig,
  name: string,
  description = 'Profil personnalisé sauvegardé'
): LayoutProfile {
  const enabledWidgets = WIDGET_REGISTRY.map((w) => w.id).filter(
    (id) => config.widgets[id]?.enabled
  );

  const widgetOverrides: LayoutProfile['widgetOverrides'] = {};
  for (const id of enabledWidgets) {
    const w = config.widgets[id];
    widgetOverrides[id] = {
      x: w.x,
      y: w.y,
      width: w.width,
      height: w.height,
      opacity: w.opacity,
      scale: w.scale,
      themeOverride: w.themeOverride,
      surfaceOverride: w.surfaceOverride,
      bgColorOverride: w.bgColorOverride,
      accentOverride: w.accentOverride,
      headerMode: w.headerMode,
      footerMode: w.footerMode,
      borderRadiusOverride: w.borderRadiusOverride,
      compact: w.compact,
      fontScale: w.fontScale,
      showWhenOffTrack: w.showWhenOffTrack,
      autoFitHeight: w.autoFitHeight,
      visibility: w.visibility,
      settings: { ...w.settings },
    };
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    id: `custom-${slug || 'layout'}-${Date.now().toString(36)}`,
    name: name.trim() || 'Mon profil',
    description,
    builtIn: false,
    settingsPatch: {
      themeId: config.settings.themeId,
      accentColor: config.settings.accentColor,
      fontSize: config.settings.fontSize,
      fontFamily: config.settings.fontFamily,
      monoNumbers: config.settings.monoNumbers,
      density: config.settings.density,
      surfaceStyle: config.settings.surfaceStyle,
      classBarStyle: config.settings.classBarStyle,
      badgeStyle: config.settings.badgeStyle,
      playerRowStyle: config.settings.playerRowStyle,
      globalOpacity: config.settings.globalOpacity,
      borderRadius: config.settings.borderRadius,
      borderWidth: config.settings.borderWidth,
      customBgColor: config.settings.customBgColor,
      playerHighlightColor: config.settings.playerHighlightColor,
      colorblindMode: config.settings.colorblindMode,
      lowPerformanceMode: config.settings.lowPerformanceMode,
      hideWhenNotDriving: config.settings.hideWhenNotDriving,
      autoHideWhenDisconnected: config.settings.autoHideWhenDisconnected,
      targetDisplayId: config.settings.targetDisplayId,
      showHeaders: config.settings.showHeaders,
      showFooters: config.settings.showFooters,
      blurEnabled: config.settings.blurEnabled,
    },
    enabledWidgets,
    widgetOverrides,
  };
}
