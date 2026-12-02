export type ThemeId =
  | 'motorsport-dark'
  | 'f1-broadcast'
  | 'gt3-cockpit'
  | 'cyber-neon'
  | 'minimal-transparent'
  | 'high-contrast-day';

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

export type WidgetOptionDef =
  | { key: string; label: string; type: 'boolean'; hint?: string }
  | { key: string; label: string; type: 'number'; min: number; max: number; step?: number; unit?: string }
  | { key: string; label: string; type: 'select'; options: Array<{ value: string; label: string }> }
  | { key: string; label: string; type: 'text'; placeholder?: string; hint?: string }
  | { key: string; label: string; type: 'color' };

export interface WidgetInstanceConfig {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number; // 0.15 .. 1.0
  scale: number; // 0.6 .. 1.6
  accentOverride: string; // '' = hériter du thème global
  headerMode: 'inherit' | 'show' | 'hide';
  borderRadiusOverride: number; // -1 = hériter du thème global, sinon 0..20
  compact: boolean;
  fontScale: number; // 0.85 .. 1.3
  showWhenOffTrack: boolean;
  settings: Record<string, string | number | boolean>;
}

export interface AppSettings {
  mode: 'auto' | 'demo';
  locked: boolean;
  overlaysVisible: boolean;
  units: 'metric' | 'imperial';
  themeId: ThemeId;
  accentColor: string;
  fontSize: 'sm' | 'md' | 'lg';
  borderRadius: number;
  showHeaders: boolean;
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
}

export interface AppConfig {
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
  defaultSettings?: Record<string, string | number | boolean>;
  optionSchema: WidgetOptionDef[];
}
