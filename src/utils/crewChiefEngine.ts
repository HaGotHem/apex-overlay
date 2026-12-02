import type { TelemetryState } from '../types/telemetry';
import { getSpotterCallout } from './voiceEngine';

export interface RadioMessage {
  id: string;
  timestamp: number;
  sender: 'SPOTTER' | 'ENGINEER';
  severity: 'info' | 'warn' | 'critical' | 'positive';
  text: string;
  category: 'fuel' | 'gap' | 'flag' | 'tyres' | 'pit' | 'damage' | 'spotter';
}

export interface CrewChiefSnapshot {
  lastFlag: string;
  lastSpotter: string;
  lastFuelWarnAt: number;
  lastWindowLap: number;
  lastGapAlertAt: number;
  lastTyreWarnAt: number;
  lastDamageWarnAt: number;
  lastIncidentWarnAt: number;
  lastBottomingWarnAt: number;
  lastDemoBeat: number;
}

export function createInitialCrewChiefSnapshot(): CrewChiefSnapshot {
  return {
    lastFlag: 'green',
    lastSpotter: 'clear',
    lastFuelWarnAt: 0,
    lastWindowLap: -1,
    lastGapAlertAt: 0,
    lastTyreWarnAt: 0,
    lastDamageWarnAt: 0,
    lastIncidentWarnAt: 0,
    lastBottomingWarnAt: 0,
    lastDemoBeat: -1,
  };
}

export function createSeedRadioMessages(lang: 'fr' | 'en'): RadioMessage[] {
  const now = Date.now();
  if (lang === 'fr') {
    return [
      {
        id: 'seed-1',
        timestamp: now - 42000,
        sender: 'ENGINEER',
        severity: 'info',
        category: 'gap',
        text: 'Rythme solide en P4. Écart devant 1.2s, continue à attaquer.',
      },
      {
        id: 'seed-2',
        timestamp: now - 16000,
        sender: 'ENGINEER',
        severity: 'warn',
        category: 'fuel',
        text: 'Fenêtre d’arrêt prévue tours 11 à 15. Conso stable à 3.27 L/tour.',
      },
    ];
  }
  return [
    {
      id: 'seed-1',
      timestamp: now - 42000,
      sender: 'ENGINEER',
      severity: 'info',
      category: 'gap',
      text: 'Solid pace in P4. Gap ahead is 1.2s, keep pushing.',
    },
    {
      id: 'seed-2',
      timestamp: now - 16000,
      sender: 'ENGINEER',
      severity: 'warn',
      category: 'fuel',
      text: 'Pit window opens laps 11 to 15. Fuel burn steady at 3.27 L/lap.',
    },
  ];
}

export function evaluateCrewChiefMessages(
  telemetry: TelemetryState,
  lang: 'fr' | 'en',
  prev: CrewChiefSnapshot
): { newMessages: RadioMessage[]; nextSnapshot: CrewChiefSnapshot } {
  const now = Date.now();
  const p = telemetry.player;
  const s = telemetry.session;
  const next: CrewChiefSnapshot = { ...prev };
  const msgs: RadioMessage[] = [];

  const pushMsg = (
    sender: RadioMessage['sender'],
    severity: RadioMessage['severity'],
    category: RadioMessage['category'],
    text: string
  ) => {
    msgs.push({
      id: `${now}-${category}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now,
      sender,
      severity,
      category,
      text,
    });
  };

  // 1. Spotter state transitions
  if (p.carLeftRight !== prev.lastSpotter && p.carLeftRight !== 'off') {
    const call = getSpotterCallout(p.carLeftRight, lang);
    if (call && !(p.carLeftRight === 'clear' && prev.lastSpotter === 'off')) {
      pushMsg('SPOTTER', call.severity, 'spotter', call.text);
    }
    next.lastSpotter = p.carLeftRight;
  }

  // 2. Flag changes
  if (s.activeFlag !== prev.lastFlag) {
    if (s.activeFlag === 'blue') {
      pushMsg(
        'SPOTTER',
        'warn',
        'flag',
        lang === 'fr'
          ? 'Drapeau bleu, voiture plus rapide en approche.'
          : 'Blue flag, faster class car approaching.'
      );
    } else if (s.activeFlag === 'yellow' || s.activeFlag === 'yellowWaving' || s.activeFlag === 'caution') {
      pushMsg(
        'SPOTTER',
        'warn',
        'flag',
        lang === 'fr'
          ? 'Drapeau jaune secteur, attention aux voitures ralenties.'
          : 'Yellow flag ahead, watch for slow cars.'
      );
    } else if (s.activeFlag === 'white') {
      pushMsg(
        'ENGINEER',
        'info',
        'flag',
        lang === 'fr' ? 'Dernier tour ! Donne tout jusqu’au damier.' : 'White flag, final lap! Push to the line.'
      );
    } else if (s.activeFlag === 'repair') {
      pushMsg(
        'ENGINEER',
        'critical',
        'damage',
        lang === 'fr'
          ? 'Drapeau mécanique (Meatball) : rentre aux stands réparer.'
          : 'Meatball flag! Box this lap for mandatory repairs.'
      );
    } else if (s.activeFlag === 'black') {
      pushMsg(
        'ENGINEER',
        'critical',
        'flag',
        lang === 'fr' ? 'Drapeau noir reçu : purge ta pénalité aux stands.' : 'Black flag shown: serve penalty in pit lane.'
      );
    }
    next.lastFlag = s.activeFlag;
  }

  // 3. Fuel critical / Lift & Coast
  if (now - prev.lastFuelWarnAt > 25000) {
    if (p.fuelLapsRemain <= 2.2) {
      pushMsg(
        'ENGINEER',
        'critical',
        'fuel',
        lang === 'fr'
          ? `Carburant critique (${p.fuelLapsRemain.toFixed(1)} tours restants) ! Box ce tour.`
          : `Low fuel critical (${p.fuelLapsRemain.toFixed(1)} laps left)! Box this lap.`
      );
      next.lastFuelWarnAt = now;
    } else if (p.fuelDeltaL < -0.2 && p.fuelDeltaL > -2.5) {
      pushMsg(
        'ENGINEER',
        'warn',
        'fuel',
        lang === 'fr'
          ? `Déficit de ${Math.abs(p.fuelDeltaL).toFixed(1)} L : fais du lift & coast en bout de ligne droite.`
          : `${Math.abs(p.fuelDeltaL).toFixed(1)} L short to finish: lift & coast into braking zones.`
      );
      next.lastFuelWarnAt = now;
    }
  }

  // 4. Pit window opened
  if (
    p.lap >= p.pitWindowOpenLap &&
    p.lap <= p.pitWindowCloseLap &&
    prev.lastWindowLap !== p.pitWindowOpenLap
  ) {
    pushMsg(
      'ENGINEER',
      'positive',
      'pit',
      lang === 'fr'
        ? `Fenêtre pit ouverte (L${p.pitWindowOpenLap}–L${p.pitWindowCloseLap}), +${p.fuelToAddL.toFixed(1)} L à ajouter.`
        : `Pit window open (L${p.pitWindowOpenLap}–L${p.pitWindowCloseLap}), add ${p.fuelToAddL.toFixed(1)} L.`
    );
    next.lastWindowLap = p.pitWindowOpenLap;
  }

  // 5. Close battle ahead / behind
  if (now - prev.lastGapAlertAt > 28000) {
    if (p.nearestAheadSec !== null && p.nearestAheadSec < 0.9 && p.nearestAheadSec > 0.05) {
      pushMsg(
        'ENGINEER',
        'positive',
        'gap',
        lang === 'fr'
          ? `Dans la boîte de P${Math.max(1, p.classPosition - 1)} (${p.nearestAheadSec.toFixed(1)}s) ! Opportunité à l’aspiration.`
          : `Right behind P${Math.max(1, p.classPosition - 1)} (${p.nearestAheadSec.toFixed(1)}s)! Slipstream opportunity.`
      );
      next.lastGapAlertAt = now;
    } else if (p.nearestBehindSec !== null && p.nearestBehindSec < 0.75) {
      pushMsg(
        'ENGINEER',
        'warn',
        'gap',
        lang === 'fr'
          ? `Pression derrière (${p.nearestBehindSec.toFixed(1)}s). Protège l’intérieur au freinage.`
          : `Car attacking behind (${p.nearestBehindSec.toFixed(1)}s). Defend the inside.`
      );
      next.lastGapAlertAt = now;
    }
  }

  // 6. Tyre overheating
  const maxTyreTemp = Math.max(
    p.tyres.fl.tempL,
    p.tyres.fl.tempM,
    p.tyres.fl.tempR,
    p.tyres.fr.tempL,
    p.tyres.fr.tempM,
    p.tyres.fr.tempR,
    p.tyres.rl.tempL,
    p.tyres.rl.tempM,
    p.tyres.rl.tempR,
    p.tyres.rr.tempL,
    p.tyres.rr.tempM,
    p.tyres.rr.tempR
  );
  if (maxTyreTemp > 103 && now - prev.lastTyreWarnAt > 35000) {
    pushMsg(
      'ENGINEER',
      'warn',
      'tyres',
      lang === 'fr'
        ? `Température pneus élevée (${Math.round(maxTyreTemp)}°C). Soulage légèrement en appui.`
        : `High tyre temps (${Math.round(maxTyreTemp)}°C). Smooth steering inputs.`
    );
    next.lastTyreWarnAt = now;
  }

  // 7. Incidents warning
  if (p.incidents >= p.incidentLimit - 4 && now - prev.lastIncidentWarnAt > 45000) {
    pushMsg(
      'ENGINEER',
      'critical',
      'flag',
      lang === 'fr'
        ? `Attention incidents : ${p.incidents}x / ${p.incidentLimit}x. Reste propre en piste.`
        : `Incident warning: ${p.incidents}x / ${p.incidentLimit}x. Keep it clean.`
    );
    next.lastIncidentWarnAt = now;
  }

  // 7b. Bottoming warning
  if (
    p.bottoming?.isBottoming &&
    p.bottoming.onsetSpeedKmh !== null &&
    now - prev.lastBottomingWarnAt > 40000
  ) {
    const onset = Math.round(p.bottoming.onsetSpeedKmh);
    pushMsg(
      'ENGINEER',
      'warn',
      'damage',
      lang === 'fr'
        ? `Talonnage détecté dès ${onset} km/h. Pense à remonter la caisse ou ajouter des packers.`
        : `Bottoming detected from ${onset} km/h. Consider raising ride height or adding packers.`
    );
    next.lastBottomingWarnAt = now;
  }

  // 8. Demo periodic radio rotation (~every 9s) so radio feels alive during preview
  if (telemetry.source === 'demo') {
    const beat = Math.floor(s.sessionTime / 9);
    if (beat !== prev.lastDemoBeat && msgs.length === 0) {
      next.lastDemoBeat = beat;
      const demoLinesFr = [
        { sev: 'info' as const, cat: 'gap' as const, txt: `Delta actuel ${p.lapDeltaBest >= 0 ? '+' : ''}${p.lapDeltaBest.toFixed(2)}s vs meilleur tour.` },
        { sev: 'positive' as const, cat: 'tyres' as const, txt: `Températures pneus équilibrées (FL ${Math.round(p.tyres.fl.tempM)}°C / FR ${Math.round(p.tyres.fr.tempM)}°C).` },
        { sev: 'info' as const, cat: 'fuel' as const, txt: `Autonomie carburant : ${p.fuelLapsRemain.toFixed(1)} tours, ajout estimé +${p.fuelToAddL.toFixed(1)} L.` },
      ];
      const demoLinesEn = [
        { sev: 'info' as const, cat: 'gap' as const, txt: `Current delta ${p.lapDeltaBest >= 0 ? '+' : ''}${p.lapDeltaBest.toFixed(2)}s to personal best.` },
        { sev: 'positive' as const, cat: 'tyres' as const, txt: `Tyre temps balanced (FL ${Math.round(p.tyres.fl.tempM)}°C / FR ${Math.round(p.tyres.fr.tempM)}°C).` },
        { sev: 'info' as const, cat: 'fuel' as const, txt: `Fuel range: ${p.fuelLapsRemain.toFixed(1)} laps, est. splash +${p.fuelToAddL.toFixed(1)} L.` },
      ];
      const pool = lang === 'fr' ? demoLinesFr : demoLinesEn;
      const picked = pool[beat % pool.length];
      pushMsg('ENGINEER', picked.sev, picked.cat, picked.txt);
    } else {
      next.lastDemoBeat = beat;
    }
  }

  return { newMessages: msgs, nextSnapshot: next };
}

export interface PitExitPrediction {
  fuelTimeSec: number;
  tyreTimeSec: number;
  repairTimeSec: number;
  stopStationarySec: number;
  totalPitLossSec: number;
  currentClassPos: number;
  predictedClassPos: number;
  positionsLost: number;
  aheadOnExit: string | null;
  behindOnExit: string | null;
}

export function computePitExitPrediction(
  telemetry: TelemetryState,
  pitLaneLossSec: number
): PitExitPrediction {
  const p = telemetry.player;
  const fuelNeeded = Math.max(0, p.pitFuelFillL > 0 ? p.pitFuelFillL : p.fuelToAddL);
  const fuelTimeSec = fuelNeeded > 0 ? fuelNeeded / 2.5 : 0;

  const tyreCount = Object.values(p.pitChangeTyres).filter(Boolean).length;
  const tyreTimeSec = tyreCount === 0 ? 0 : tyreCount <= 2 ? 7.5 : 13.5;
  const repairTimeSec = Math.max(0, p.pitReqRepairSec) + Math.max(0, p.pitOptRepairSec);

  const stopStationarySec = Math.max(fuelTimeSec, tyreTimeSec) + repairTimeSec;
  const totalPitLossSec = Math.max(0, pitLaneLossSec) + stopStationarySec;

  const playerDriver = telemetry.drivers.find((d) => d.isPlayer);
  const playerClassId = playerDriver?.classId;
  const sameClass = telemetry.drivers
    .filter((d) => d.classId === playerClassId && !d.isInGarage)
    .sort((a, b) => a.classPosition - b.classPosition);

  if (!playerDriver || sameClass.length === 0) {
    return {
      fuelTimeSec: Number(fuelTimeSec.toFixed(1)),
      tyreTimeSec: Number(tyreTimeSec.toFixed(1)),
      repairTimeSec: Number(repairTimeSec.toFixed(1)),
      stopStationarySec: Number(stopStationarySec.toFixed(1)),
      totalPitLossSec: Number(totalPitLossSec.toFixed(1)),
      currentClassPos: p.classPosition,
      predictedClassPos: p.classPosition,
      positionsLost: 0,
      aheadOnExit: null,
      behindOnExit: null,
    };
  }

  const playerExitGap = playerDriver.gapToLeader + totalPitLossSec;
  const others = sameClass.filter((d) => !d.isPlayer);
  const carsStillAhead = others.filter((d) => d.gapToLeader <= playerExitGap);
  const carsBehind = others.filter((d) => d.gapToLeader > playerExitGap);

  const predictedClassPos = carsStillAhead.length + 1;
  const aheadDriver = carsStillAhead[carsStillAhead.length - 1] ?? null;
  const behindDriver = carsBehind[0] ?? null;

  return {
    fuelTimeSec: Number(fuelTimeSec.toFixed(1)),
    tyreTimeSec: Number(tyreTimeSec.toFixed(1)),
    repairTimeSec: Number(repairTimeSec.toFixed(1)),
    stopStationarySec: Number(stopStationarySec.toFixed(1)),
    totalPitLossSec: Number(totalPitLossSec.toFixed(1)),
    currentClassPos: playerDriver.classPosition,
    predictedClassPos,
    positionsLost: Math.max(0, predictedClassPos - playerDriver.classPosition),
    aheadOnExit: aheadDriver ? `#${aheadDriver.carNumber} ${aheadDriver.shortName}` : null,
    behindOnExit: behindDriver ? `#${behindDriver.carNumber} ${behindDriver.shortName}` : null,
  };
}
