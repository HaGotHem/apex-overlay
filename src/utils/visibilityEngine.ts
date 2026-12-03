import type {
  AppSettings,
  VisibilityTrigger,
  WidgetId,
  WidgetInstanceConfig,
  WidgetVisibilityRules,
} from '../types/overlay';
import type { TelemetryState } from '../types/telemetry';

export const VISIBILITY_TRIGGER_LABELS: Record<VisibilityTrigger, string> = {
  always: 'Toujours actif (selon sessions & états)',
  'car-nearby': 'Voiture proche (Radar / Spotter)',
  'flag-active': 'Drapeau actif uniquement (hors vert)',
  'pit-active': 'Voie des stands / Limiteur / Approche box',
  'damage-active': 'Dégâts détectés uniquement',
  'in-garage-only': 'Dans le garage uniquement',
  'speed-moving': 'Voiture en mouvement (≥ 5 km/h)',
};

export function createDefaultVisibility(id: WidgetId): WidgetVisibilityRules {
  // Default: visible everywhere
  const base: WidgetVisibilityRules = {
    sessions: { practice: true, qualify: true, race: true },
    inCar: true,
    inPitLane: true,
    inGarage: true,
    inReplay: true,
    trigger: 'always',
    fadeDurationMs: 220,
  };

  // Garage cover: garage only
  if (id === 'garage-cover') {
    return {
      ...base,
      inCar: false,
      inPitLane: false,
      inGarage: true,
      inReplay: false,
      trigger: 'in-garage-only',
      fadeDurationMs: 160,
    };
  }

  // Pit-specific overlays
  if (id === 'pit-lights' || id === 'pit-stall-assist') {
    return {
      ...base,
      inGarage: false,
      inReplay: false,
      trigger: 'pit-active',
      fadeDurationMs: 180,
    };
  }

  // Radar & blind-spot overlays
  if (
    id === 'radar' ||
    id === 'side-bars' ||
    id === 'car-alongside' ||
    id === 'spotter-hud' ||
    id === 'spotter-proximity-arcs'
  ) {
    return {
      ...base,
      inPitLane: false,
      inGarage: false,
      inReplay: false,
      trigger: 'car-nearby',
      fadeDurationMs: 180,
    };
  }

  // Flags & marshal warnings
  if (id === 'flags' || id === 'marshal-panel') {
    return {
      ...base,
      inGarage: false,
      inReplay: false,
      trigger: 'flag-active',
      fadeDurationMs: 180,
    };
  }

  // Damage indicator
  if (id === 'damage') {
    return {
      ...base,
      inGarage: false,
      inReplay: false,
      trigger: 'damage-active',
      fadeDurationMs: 240,
    };
  }

  // Battle widget: Race only, hidden in garage
  if (id === 'battle') {
    return {
      ...base,
      sessions: { practice: false, qualify: false, race: true },
      inGarage: false,
      inReplay: false,
    };
  }

  // Fuel & pit strategy: Practice + Race (not Qualify)
  if (id === 'fuel-calculator' || id === 'pit-window' || id === 'pit-strategy-board') {
    return {
      ...base,
      sessions: { practice: true, qualify: false, race: true },
      inGarage: false,
    };
  }

  // Driving cockpit HUDs: hidden in garage & replay
  if (
    id === 'race-dashboard' ||
    id === 'speed-gear-rpm' ||
    id === 'delta' ||
    id === 'pedals' ||
    id === 'inputs-graph' ||
    id === 'friction-circle' ||
    id === 'boost-battery' ||
    id === 'bottoming-detector' ||
    id === 'electronics-hud' ||
    id === 'wheel-mapper-hud' ||
    id === 'tyres' ||
    id === 'zoom-map' ||
    id === 'traffic-warning'
  ) {
    return {
      ...base,
      inGarage: false,
      inReplay: false,
    };
  }

  return base;
}

export function normalizeVisibilityRules(
  id: WidgetId,
  raw?: Partial<WidgetVisibilityRules>
): WidgetVisibilityRules {
  const def = createDefaultVisibility(id);
  if (!raw) return def;
  return {
    sessions: {
      practice: raw.sessions?.practice ?? def.sessions.practice,
      qualify: raw.sessions?.qualify ?? def.sessions.qualify,
      race: raw.sessions?.race ?? def.sessions.race,
    },
    inCar: raw.inCar ?? def.inCar,
    inPitLane: raw.inPitLane ?? def.inPitLane,
    inGarage: raw.inGarage ?? def.inGarage,
    inReplay: raw.inReplay ?? def.inReplay,
    trigger: raw.trigger ?? def.trigger,
    fadeDurationMs: typeof raw.fadeDurationMs === 'number' ? raw.fadeDurationMs : def.fadeDurationMs,
  };
}

export interface VisibilityEvaluation {
  visible: boolean;
  reason: string;
}

export function evaluateWidgetVisibility(
  widgetId: WidgetId,
  widgetConfig: WidgetInstanceConfig,
  settings: AppSettings,
  telemetry: TelemetryState | null,
  opts?: { unlocked?: boolean; isObsMode?: boolean; ignoreTrigger?: boolean }
): VisibilityEvaluation {
  if (opts?.unlocked) {
    return { visible: true, reason: 'Mode édition déverrouillé' };
  }

  if (!telemetry) {
    return { visible: false, reason: 'En attente télémétrie' };
  }

  if (
    settings.mode === 'auto' &&
    !telemetry.connected &&
    settings.autoHideWhenDisconnected !== false
  ) {
    return { visible: false, reason: 'iRacing fermé (hors ligne)' };
  }

  const vis = widgetConfig.visibility ?? createDefaultVisibility(widgetId);
  const s = telemetry.session;
  const p = telemetry.player;

  if (widgetId === 'garage-cover' && widgetConfig.settings.forcePreview === true) {
    return { visible: true, reason: 'Aperçu forcé' };
  }

  // 1. Session type filter
  const sessLower = s.sessionType.toLowerCase();
  const isQual = sessLower.includes('qual');
  const isRace = sessLower.includes('race');
  const isPractice = !isQual && !isRace;

  if (isPractice && !vis.sessions.practice) {
    return { visible: false, reason: 'Masqué en Essais' };
  }
  if (isQual && !vis.sessions.qualify) {
    return { visible: false, reason: 'Masqué en Qualifications' };
  }
  if (isRace && !vis.sessions.race) {
    return { visible: false, reason: 'Masqué en Course' };
  }

  // 2. Driving state filter
  if (s.isReplay) {
    if (!vis.inReplay) {
      return { visible: false, reason: 'Masqué en Replay' };
    }
  } else if (s.isInGarage || !s.isOnTrack) {
    const forceGaragePreview =
      widgetId === 'garage-cover' && widgetConfig.settings.forcePreview === true;
    const allowGarage =
      vis.trigger === 'in-garage-only'
        ? s.isInGarage || forceGaragePreview
        : vis.inGarage && !settings.hideWhenNotDriving && widgetConfig.showWhenOffTrack !== false;
    if (!allowGarage) {
      return { visible: false, reason: 'Masqué au garage / hors piste' };
    }
  } else if (p.onPitRoad) {
    if (!vis.inPitLane) {
      return { visible: false, reason: 'Masqué dans les stands' };
    }
  } else if (!vis.inCar) {
    return { visible: false, reason: 'Masqué en piste' };
  }

  if (opts?.ignoreTrigger) {
    return { visible: true, reason: 'Visible' };
  }

  // 3. Smart contextual trigger
  switch (vis.trigger) {
    case 'car-nearby': {
      const range = Number(widgetConfig.settings.rangeMeters ?? 20);
      const hasRadarCar = telemetry.radarCars.some((c) => c.distanceMeters <= range);
      const hasSpotter = p.carLeftRight !== 'off' && p.carLeftRight !== 'clear';
      if (!hasRadarCar && !hasSpotter) {
        return { visible: false, reason: `Aucune voiture à moins de ${range}m` };
      }
      return { visible: true, reason: 'Voiture proche détectée' };
    }

    case 'flag-active': {
      if (!s.activeFlag || s.activeFlag === 'none' || s.activeFlag === 'green') {
        return { visible: false, reason: 'Drapeau vert / aucun drapeau actif' };
      }
      return { visible: true, reason: `Drapeau actif (${s.activeFlag})` };
    }

    case 'pit-active': {
      const approachingBox =
        p.pitStallDistMeters > 0 && p.pitStallDistMeters < 180 && p.onPitRoad;
      if (!p.onPitRoad && !p.pitServiceActive && !p.pitLimiterOn && !approachingBox) {
        return { visible: false, reason: 'Hors voie des stands' };
      }
      return { visible: true, reason: 'Voie des stands active' };
    }

    case 'damage-active': {
      const dmg = p.damage;
      const hasDamage =
        dmg.front > 0.02 ||
        dmg.rear > 0.02 ||
        dmg.left > 0.02 ||
        dmg.right > 0.02 ||
        dmg.engine > 0.02 ||
        dmg.aero > 0.02;
      if (!hasDamage) {
        return { visible: false, reason: 'Aucun dégât sur la voiture' };
      }
      return { visible: true, reason: 'Dégâts détectés' };
    }

    case 'in-garage-only': {
      const force = widgetConfig.settings.forcePreview === true;
      if (!s.isInGarage && !force) {
        return { visible: false, reason: 'Actif uniquement dans le garage' };
      }
      return { visible: true, reason: 'Garage actif' };
    }

    case 'speed-moving': {
      if (p.speedKmh < 5) {
        return { visible: false, reason: 'Voiture à l’arrêt (< 5 km/h)' };
      }
      return { visible: true, reason: 'En mouvement' };
    }

    case 'always':
    default:
      return { visible: true, reason: 'Visible' };
  }
}
