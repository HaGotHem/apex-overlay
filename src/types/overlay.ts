export type ThemeId =
  | 'oled-pro'
  // Styles Pro haute lisibilité
  | 'lumina-broadcast'
  | 'liquid-glass'
  | 'p1-engineering'
  | 'p1-carbon'
  | 'p1-ember'
  | 'p1-teal'
  | 'p1-neon'
  // Styles classiques conservés
  | 'motorsport-dark'
  | 'f1-broadcast'
  | 'gt3-cockpit'
  | 'cyber-neon'
  | 'minimal-transparent'
  | 'high-contrast-day';

export type VisibilityTrigger =
  | 'always'
  | 'car-nearby'
  | 'flag-active'
  | 'pit-active'
  | 'damage-active'
  | 'in-garage-only'
  | 'speed-moving';

export interface WidgetVisibilityRules {
  sessions: {
    practice: boolean;
    qualify: boolean;
    race: boolean;
  };
  inCar: boolean;
  inPitLane: boolean;
  inGarage: boolean;
  inReplay: boolean;
  trigger: VisibilityTrigger;
  fadeDurationMs: number;
}

export type WidgetSizingMode = 'fixed-aspect' | 'auto-height' | 'free';

export interface WidgetSizingMeta {
  mode: WidgetSizingMode;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  aspectRatio?: number;
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  isPrimary: boolean;
}

export type SurfaceStyle = 'raised-glass' | 'bordered' | 'flat' | 'minimal';
export type ClassBarStyle = 'slanted-glow' | 'vertical-bar' | 'smoked-tab' | 'pill';
export type BadgeStyle = 'split-pill' | 'solid-pill' | 'glass-chip' | 'compact';
export type PlayerRowStyle = 'gold-tint' | 'accent-gradient' | 'emerald-glass' | 'accent-tint';
export type FontFamilyId = 'inter' | 'onest' | 'jakarta' | 'archivo' | 'jetbrains';
export type ColorblindMode = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';
export type DensityMode = 'compact' | 'normal' | 'relaxed';

export type WidgetCategory =
  | 'essentials'
  | 'timing'
  | 'strategy'
  | 'driving'
  | 'environment'
  | 'spotter-chief'
  | 'analysis'
  | 'other';

export type WidgetId =
  // Essentiels
  | 'standings'
  | 'relative'
  | 'fuel-calculator'
  | 'pedals'
  | 'inputs-graph'
  | 'track-map'
  | 'wind'
  // Chronos
  | 'timing-tower'
  | 'standings-ticker'
  | 'battle'
  | 'session-clock'
  // Stratégie et stands
  | 'pit-lights'
  | 'pit-window'
  | 'pit-stall-assist'
  | 'tyres'
  | 'track-conditions'
  | 'rain-radar'
  // Pilotage
  | 'speed-gear-rpm'
  | 'race-dashboard'
  | 'delta'
  | 'friction-circle'
  | 'boost-battery'
  | 'damage'
  | 'race-card'
  | 'custom-readout'
  | 'bottoming-detector'
  | 'electronics-hud'
  | 'wheel-mapper-hud'
  // Environnement
  | 'radar'
  | 'side-bars'
  | 'car-alongside'
  | 'zoom-map'
  | 'lap-strip'
  | 'flags'
  | 'marshal-panel'
  | 'traffic-warning'
  // Spotter & Crew Chief
  | 'spotter-hud'
  | 'crew-chief-radio'
  | 'race-engineer-brief'
  | 'spotter-proximity-arcs'
  | 'incident-penalty-watch'
  | 'pit-strategy-board'
  // Analyse des tours
  | 'lap-history'
  | 'lap-trend'
  | 'consistency'
  // Autres
  | 'browser-source'
  | 'twitch-chat'
  | 'stream-counters'
  | 'garage-cover';

export interface ColumnChoiceDef {
  id: string;
  label: string;
  defaultVisible?: boolean;
}

export type WidgetOptionDef =
  | { key: string; label: string; type: 'boolean'; hint?: string }
  | { key: string; label: string; type: 'number'; min: number; max: number; step?: number; unit?: string }
  | {
      key: string;
      label: string;
      type: 'select';
      options: Array<{ value: string; label: string }>;
      previewType?: 'wheel' | 'bar-style' | 'radar-style';
    }
  | { key: string; label: string; type: 'text'; placeholder?: string; hint?: string }
  | { key: string; label: string; type: 'color' }
  | { key: string; label: string; type: 'columns'; choices: ColumnChoiceDef[]; hint?: string };

export type HotkeyActionId =
  | 'toggleLock'
  | 'toggleVisibility'
  | 'profile1'
  | 'profile2'
  | 'profile3'
  | 'profile4'
  | 'profile5'
  | 'cycleDashLeft'
  | 'cycleDashRight'
  | 'applyAutoFuel';

export type HotkeyBindings = Record<HotkeyActionId, string>;

export interface GamepadButtonBinding {
  gamepadId: string;
  buttonIndex: number;
  label?: string;
}

export type GamepadBindings = Partial<Record<HotkeyActionId, GamepadButtonBinding>>;

export interface AutoFuelSettings {
  enabled: boolean;
  autoApplyInPits: boolean;
  safetyLaps: number;
  tyrePolicy: 'keep' | 'all' | 'none';
  windshieldTearoff: boolean;
  fastRepair: boolean;
}

export type PitCommandPayload =
  | { action: 'fuel'; liters: number }
  | { action: 'clear' }
  | { action: 'clear_fuel' }
  | { action: 'clear_tyres' }
  | { action: 'tyres_all' }
  | { action: 'windshield' }
  | { action: 'fast_repair' }
  | {
      action: 'auto_fuel_bundle';
      liters: number;
      tyrePolicy: 'keep' | 'all' | 'none';
      windshieldTearoff: boolean;
      fastRepair: boolean;
    };

export interface WidgetInstanceConfig {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number; // 0.15 .. 1.0
  scale: number; // 0.6 .. 1.6
  themeOverride: ThemeId | ''; // '' = hériter du thème global
  surfaceOverride: SurfaceStyle | 'inherit';
  bgColorOverride: string; // '' = hériter
  accentOverride: string; // '' = hériter du thème global
  headerMode: 'inherit' | 'show' | 'hide';
  footerMode: 'inherit' | 'show' | 'hide';
  borderRadiusOverride: number; // -1 = hériter du thème global, sinon 0..20
  compact: boolean;
  fontScale: number; // 0.8 .. 1.4
  showWhenOffTrack: boolean;
  autoFitHeight: boolean;
  visibility: WidgetVisibilityRules;
  settings: Record<string, string | number | boolean>;
}

export interface AppSettings {
  mode: 'auto' | 'demo';
  locked: boolean;
  overlaysVisible: boolean;
  units: 'metric' | 'imperial';
  themeId: ThemeId;
  accentColor: string;
  fontSize: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  fontFamily: FontFamilyId | 'theme';
  monoNumbers: boolean;
  density: DensityMode;
  surfaceStyle: SurfaceStyle | 'theme';
  classBarStyle: ClassBarStyle | 'theme';
  badgeStyle: BadgeStyle | 'theme';
  playerRowStyle: PlayerRowStyle | 'theme';
  globalOpacity: number; // 0.25 .. 1.0
  borderRadius: number;
  borderWidth: number; // 0 | 1 | 2
  customBgColor: string; // '' = couleur du thème
  playerHighlightColor: string; // '' = couleur du thème
  colorblindMode: ColorblindMode;
  lowPerformanceMode: boolean;
  hideWhenNotDriving: boolean;
  autoHideWhenDisconnected: boolean;
  targetDisplayId: number | null;
  showHeaders: boolean;
  showFooters: boolean;
  blurEnabled: boolean;
  spotterVoiceEnabled: boolean;
  voiceLanguage: 'fr' | 'en';
  voiceVolume: number;
  fuelSafetyLaps: number;
  serverPort: number;
  twitchChannel: string;
  browserSourceUrl: string;
  streamWins: number;
  streamPodiums: number;
  streamSessionIR: number;
  garageCoverTitle: string;
  garageCoverSubtitle: string;
  hotkeys: HotkeyBindings;
  gamepadBindings: GamepadBindings;
  autoFuel: AutoFuelSettings;
  lanCompanionEnabled: boolean;
}

export interface LayoutProfile {
  id: string;
  name: string;
  description: string;
  builtIn?: boolean;
  settingsPatch: Partial<AppSettings>;
  enabledWidgets: WidgetId[];
  widgetOverrides?: Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>>;
}

export interface AppConfig {
  activeProfileId: string;
  profiles: LayoutProfile[];
  settings: AppSettings;
  widgets: Record<WidgetId, WidgetInstanceConfig>;
}

export interface WidgetMeta {
  id: WidgetId;
  name: string;
  category: WidgetCategory;
  description: string;
  defaultBounds: { x: number; y: number; width: number; height: number };
  defaultEnabled?: boolean;
  sizing?: WidgetSizingMeta;
  defaultVisibility?: Partial<WidgetVisibilityRules>;
  defaultSettings?: Record<string, string | number | boolean>;
  optionSchema: WidgetOptionDef[];
}
