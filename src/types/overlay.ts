export type WidgetCategory =
  | 'essentials'
  | 'timing'
  | 'strategy'
  | 'driving'
  | 'environment'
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
  // Environnement
  | 'radar'
  | 'side-bars'
  | 'car-alongside'
  | 'zoom-map'
  | 'lap-strip'
  | 'flags'
  | 'marshal-panel'
  | 'traffic-warning'
  // Analyse des tours
  | 'lap-history'
  | 'lap-trend'
  | 'consistency'
  // Autres
  | 'browser-source'
  | 'twitch-chat'
  | 'stream-counters'
  | 'garage-cover';

export interface WidgetInstanceConfig {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number; // 0.15 .. 1.0
  scale: number; // 0.6 .. 1.6
  showWhenOffTrack?: boolean;
  settings: Record<string, string | number | boolean>;
}

export interface AppSettings {
  mode: 'auto' | 'demo';
  locked: boolean;
  overlaysVisible: boolean;
  units: 'metric' | 'imperial';
  accentColor: string;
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
}
