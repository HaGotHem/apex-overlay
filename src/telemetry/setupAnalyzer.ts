import type { RecordedLap, TelemetrySample } from '../types/telemetrySession';
import { SPA_CORNERS } from './demoSessionGenerator';

export interface BalanceBucket {
  samples: number;
  understeerPct: number;
  oversteerPct: number;
  neutralPct: number;
  avgDeg: number;
}

export interface CornerAnalysis {
  name: string;
  startIdx: number;
  apexIdx: number;
  endIdx: number;
  distPct: number;
  entrySpeedKmh: number;
  minSpeedKmh: number;
  maxUndersteerDeg: number;
  maxOversteerDeg: number;
  dominantIssue: 'understeer' | 'oversteer' | 'bottoming' | 'neutral';
  absPct: number;
  tcPct: number;
  bottomed: boolean;
}

export interface TyreDiag {
  corner: 'FL' | 'FR' | 'RL' | 'RR';
  avgI: number;
  avgM: number;
  avgO: number;
  ioDelta: number; // + inner hotter (too much neg camber), - outer hotter
  avgPressureKpa: number;
  wearPct: number;
  camberHint: string;
}

export interface SetupRecommendation {
  priority: 'P1' | 'P2' | 'P3' | 'P4' | 'P5';
  category: string;
  title: string;
  severity: 'critical' | 'warn' | 'info' | 'good';
  finding: string;
  action: string;
  caution?: string;
}

export interface LapSetupAnalysis {
  dominantBalance: 'understeer' | 'oversteer' | 'neutral';
  understeerPct: number;
  oversteerPct: number;
  neutralPct: number;
  byPhase: {
    entry: BalanceBucket;
    mid: BalanceBucket;
    exit: BalanceBucket;
  };
  bySpeed: {
    low: BalanceBucket;
    mid: BalanceBucket;
    high: BalanceBucket;
  };
  bottoming: {
    hasBottoming: boolean;
    frontOnsetKmh: number | null;
    rearOnsetKmh: number | null;
    onsetKmh: number | null;
    minFrontRhMm: number;
    minRearRhMm: number;
    avgRakeLowSpeedMm: number;
    avgRakeHighSpeedMm: number;
    bottomingLapPct: number;
    bottomingZones: string[];
  };
  dampers: {
    frontLowSpeedPct: number;
    frontHighSpeedPct: number;
    rearLowSpeedPct: number;
    rearHighSpeedPct: number;
    frontPeakMmS: number;
    rearPeakMmS: number;
  };
  electronics: {
    absTriggerPct: number;
    tcTriggerPct: number;
  };
  tyres: TyreDiag[];
  corners: CornerAnalysis[];
  recommendations: SetupRecommendation[];
}

function summarizeBucket(list: TelemetrySample[]): BalanceBucket {
  if (list.length === 0) {
    return { samples: 0, understeerPct: 0, oversteerPct: 0, neutralPct: 100, avgDeg: 0 };
  }
  let us = 0;
  let os = 0;
  let neu = 0;
  let sum = 0;
  for (const s of list) {
    sum += s.understeerDeg;
    if (s.understeerDeg > 1.2) us++;
    else if (s.understeerDeg < -1.2) os++;
    else neu++;
  }
  const n = list.length;
  return {
    samples: n,
    understeerPct: Math.round((us / n) * 100),
    oversteerPct: Math.round((os / n) * 100),
    neutralPct: Math.round((neu / n) * 100),
    avgDeg: Number((sum / n).toFixed(2)),
  };
}

function detectGenericCorners(samples: TelemetrySample[]): Array<{ name: string; startIdx: number; apexIdx: number; endIdx: number }> {
  const result: Array<{ name: string; startIdx: number; apexIdx: number; endIdx: number }> = [];
  let inCorner = false;
  let start = 0;
  let cornerNum = 1;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const turning = Math.abs(s.steeringDeg) > 14 || Math.abs(s.latG) > 0.75;
    if (turning && !inCorner) {
      inCorner = true;
      start = Math.max(0, i - 3);
    } else if (!turning && inCorner) {
      inCorner = false;
      const end = Math.min(samples.length - 1, i + 2);
      if (end - start >= 5) {
        let apexIdx = start;
        let minSpd = Infinity;
        for (let j = start; j <= end; j++) {
          if (samples[j].speedKmh < minSpd) {
            minSpd = samples[j].speedKmh;
            apexIdx = j;
          }
        }
        result.push({ name: `Virage T${cornerNum++}`, startIdx: start, apexIdx, endIdx: end });
      }
    }
  }
  return result.slice(0, 14);
}

export function analyzeLapForSetup(
  lap: RecordedLap,
  trackName: string,
  thresholdMm = 2.5
): LapSetupAnalysis {
  const samples = lap.samples;
  const cornerSamples = samples.filter(
    (s) => s.speedKmh > 35 && (Math.abs(s.steeringDeg) > 10 || Math.abs(s.latG) > 0.6)
  );

  const overall = summarizeBucket(cornerSamples);
  const dominantBalance =
    overall.understeerPct > overall.oversteerPct + 8
      ? 'understeer'
      : overall.oversteerPct > overall.understeerPct + 8
      ? 'oversteer'
      : 'neutral';

  const entrySamples = cornerSamples.filter((s) => s.brake > 0.12);
  const exitSamples = cornerSamples.filter((s) => s.brake <= 0.05 && s.throttle > 0.65);
  const midSamples = cornerSamples.filter((s) => s.brake <= 0.12 && s.throttle <= 0.65);

  const lowSpeedCorners = cornerSamples.filter((s) => s.speedKmh < 120);
  const midSpeedCorners = cornerSamples.filter((s) => s.speedKmh >= 120 && s.speedKmh <= 185);
  const highSpeedCorners = cornerSamples.filter((s) => s.speedKmh > 185);

  const byPhase = {
    entry: summarizeBucket(entrySamples),
    mid: summarizeBucket(midSamples),
    exit: summarizeBucket(exitSamples),
  };
  const bySpeed = {
    low: summarizeBucket(lowSpeedCorners),
    mid: summarizeBucket(midSpeedCorners),
    high: summarizeBucket(highSpeedCorners),
  };

  // Bottoming & Rake analysis
  let frontOnsetKmh: number | null = null;
  let rearOnsetKmh: number | null = null;
  let minFrontRhMm = 999;
  let minRearRhMm = 999;
  let botCount = 0;

  const lowSpeedRh = samples.filter((s) => s.speedKmh >= 70 && s.speedKmh <= 130);
  const highSpeedRh = samples.filter((s) => s.speedKmh >= 200);
  const avgRakeLowSpeedMm = lowSpeedRh.length
    ? Number((lowSpeedRh.reduce((acc, s) => acc + s.rakeMm, 0) / lowSpeedRh.length).toFixed(1))
    : 0;
  const avgRakeHighSpeedMm = highSpeedRh.length
    ? Number((highSpeedRh.reduce((acc, s) => acc + s.rakeMm, 0) / highSpeedRh.length).toFixed(1))
    : 0;

  for (const s of samples) {
    if (s.frontRhMm < minFrontRhMm) minFrontRhMm = s.frontRhMm;
    if (s.rearRhMm < minRearRhMm) minRearRhMm = s.rearRhMm;
    const fHit = s.speedKmh >= 120 && (s.frontRhMm <= thresholdMm || s.frontBottoming);
    const rHit = s.speedKmh >= 120 && (s.rearRhMm <= thresholdMm || s.rearBottoming);
    if (fHit || rHit) {
      botCount++;
      if (fHit && (frontOnsetKmh === null || s.speedKmh < frontOnsetKmh)) frontOnsetKmh = Math.round(s.speedKmh);
      if (rHit && (rearOnsetKmh === null || s.speedKmh < rearOnsetKmh)) rearOnsetKmh = Math.round(s.speedKmh);
    }
  }
  if (minFrontRhMm === 999) minFrontRhMm = 0;
  if (minRearRhMm === 999) minRearRhMm = 0;

  const onsetKmh =
    frontOnsetKmh !== null && rearOnsetKmh !== null
      ? Math.min(frontOnsetKmh, rearOnsetKmh)
      : frontOnsetKmh ?? rearOnsetKmh;

  // Damper histogram (Low < 50 mm/s vs High >= 50 mm/s)
  let fLow = 0, fHigh = 0, rLow = 0, rHigh = 0, fPeak = 0, rPeak = 0;
  for (const s of samples) {
    if (s.shockVelFrontMmS < 50) fLow++;
    else fHigh++;
    if (s.shockVelRearMmS < 50) rLow++;
    else rHigh++;
    if (s.shockVelFrontMmS > fPeak) fPeak = s.shockVelFrontMmS;
    if (s.shockVelRearMmS > rPeak) rPeak = s.shockVelRearMmS;
  }
  const nTotal = Math.max(1, samples.length);

  // Electronics ABS/TC
  const brakingSamples = samples.filter((s) => s.brake > 0.2);
  const absTriggerPct = brakingSamples.length
    ? Math.round((brakingSamples.filter((s) => s.absActive).length / brakingSamples.length) * 100)
    : 0;
  const accelSamples = samples.filter((s) => s.throttle > 0.7 && Math.abs(s.latG) > 0.4);
  const tcTriggerPct = accelSamples.length
    ? Math.round((accelSamples.filter((s) => s.tcActive).length / accelSamples.length) * 100)
    : 0;

  // Tyres average I/M/O
  const calcTyre = (corner: 'FL' | 'FR' | 'RL' | 'RR', key: 'fl' | 'fr' | 'rl' | 'rr'): TyreDiag => {
    const avgI = Math.round(samples.reduce((a, s) => a + s.tyres[key].i, 0) / nTotal);
    const avgM = Math.round(samples.reduce((a, s) => a + s.tyres[key].m, 0) / nTotal);
    const avgO = Math.round(samples.reduce((a, s) => a + s.tyres[key].o, 0) / nTotal);
    const ioDelta = avgI - avgO;
    const avgPressureKpa = Number((samples.reduce((a, s) => a + s.tyres[key].pressureKpa, 0) / nTotal).toFixed(1));
    const wearPct = Math.round(samples[samples.length - 1]?.tyres[key].wear ?? 100);
    let camberHint = 'Carrossage équilibré';
    if (ioDelta > 9) camberHint = `Intérieur +${ioDelta}°C → réduire carrossage négatif`;
    else if (ioDelta < -5) camberHint = `Extérieur plus chaud → ajouter carrossage négatif`;
    return { corner, avgI, avgM, avgO, ioDelta, avgPressureKpa, wearPct, camberHint };
  };
  const tyres: TyreDiag[] = [
    calcTyre('FL', 'fl'),
    calcTyre('FR', 'fr'),
    calcTyre('RL', 'rl'),
    calcTyre('RR', 'rr'),
  ];

  // Corner-by-corner breakdown
  const useSpa = /spa|francorchamps/i.test(trackName);
  const rawCorners = useSpa
    ? SPA_CORNERS.map((c) => {
        const startIdx = Math.max(0, Math.floor(c.startPct * samples.length));
        const endIdx = Math.min(samples.length - 1, Math.floor(c.endPct * samples.length));
        let apexIdx = Math.min(endIdx, Math.floor(c.apexPct * samples.length));
        let minSpd = Infinity;
        for (let j = startIdx; j <= endIdx; j++) {
          if (samples[j].speedKmh < minSpd) {
            minSpd = samples[j].speedKmh;
            apexIdx = j;
          }
        }
        return { name: c.name, startIdx, apexIdx, endIdx };
      })
    : detectGenericCorners(samples);

  const bottomingZones: string[] = [];
  const corners: CornerAnalysis[] = rawCorners.map((c) => {
    const slice = samples.slice(c.startIdx, c.endIdx + 1);
    const entrySpeedKmh = Math.round(slice[0]?.speedKmh ?? 0);
    const minSpeedKmh = Math.round(Math.min(...slice.map((s) => s.speedKmh)));
    const maxUndersteerDeg = Number(Math.max(0, ...slice.map((s) => s.understeerDeg)).toFixed(1));
    const maxOversteerDeg = Number(Math.max(0, ...slice.map((s) => -s.understeerDeg)).toFixed(1));
    const bottomed = slice.some(
      (s) => s.speedKmh >= 120 && (s.frontRhMm <= thresholdMm || s.rearRhMm <= thresholdMm || s.frontBottoming || s.rearBottoming)
    );
    if (bottomed) bottomingZones.push(c.name);
    const absPct = Math.round((slice.filter((s) => s.absActive).length / Math.max(1, slice.length)) * 100);
    const tcPct = Math.round((slice.filter((s) => s.tcActive).length / Math.max(1, slice.length)) * 100);

    let dominantIssue: CornerAnalysis['dominantIssue'] = 'neutral';
    if (bottomed && Math.max(maxUndersteerDeg, maxOversteerDeg) < 2.2) dominantIssue = 'bottoming';
    else if (maxUndersteerDeg > maxOversteerDeg + 0.6 && maxUndersteerDeg > 1.6) dominantIssue = 'understeer';
    else if (maxOversteerDeg > maxUndersteerDeg + 0.6 && maxOversteerDeg > 1.6) dominantIssue = 'oversteer';
    else if (bottomed) dominantIssue = 'bottoming';

    return {
      name: c.name,
      startIdx: c.startIdx,
      apexIdx: c.apexIdx,
      endIdx: c.endIdx,
      distPct: samples[c.apexIdx]?.distPct ?? 0,
      entrySpeedKmh,
      minSpeedKmh,
      maxUndersteerDeg,
      maxOversteerDeg,
      dominantIssue,
      absPct,
      tcPct,
      bottomed,
    };
  });

  // Prioritized Setup Recommendations (Yuri Kasdorp iRacing priority order: P1 -> P5)
  const recommendations: SetupRecommendation[] = [];

  // P1: Rake, Ride Height & Bump Rubber Gap
  if (onsetKmh !== null) {
    const frontHit = frontOnsetKmh !== null;
    recommendations.push({
      priority: 'P1',
      category: 'Rake, Hauteurs & Bump Rubber',
      title: `Talonnage ${frontHit ? 'avant' : 'arrière'} dès ${onsetKmh} km/h`,
      severity: 'critical',
      finding: `Garde au sol min AV ${minFrontRhMm.toFixed(1)}mm / AR ${minRearRhMm.toFixed(1)}mm (${bottomingZones.slice(0, 3).join(', ') || 'hautes vitesses'}).`,
      action: frontHit
        ? 'Réduire le Bump Rubber Gap avant (ou monter la hauteur AV de +1 à +2 mm) pour empêcher le splitter de frotter sans perdre trop d’appui.'
        : 'Monter la hauteur arrière de +1 à +2 mm ou durcir le Bump Rubber arrière.',
      caution: 'Après tout changement de hauteur de caisse, recalez le carrossage et le parallélisme arrière (toe).',
    });
  } else {
    recommendations.push({
      priority: 'P1',
      category: 'Rake & Hauteurs de caisse',
      title: 'Garde au sol & Rake sans talonnage',
      severity: 'good',
      finding: `Min AV ${minFrontRhMm.toFixed(1)}mm / AR ${minRearRhMm.toFixed(1)}mm (Rake moyen ${avgRakeHighSpeedMm}mm à haute vitesse).`,
      action: 'Vous pouvez abaisser l’avant de 1 mm ou monter légèrement l’arrière (+rake) si vous cherchez plus d’appui avant à haute vitesse.',
    });
  }

  // High-speed aero balance check
  if (bySpeed.high.oversteerPct > 28) {
    recommendations.push({
      priority: 'P1',
      category: 'Balance Aéro Haute Vitesse',
      title: 'Sur-virage haute vitesse (>185 km/h)',
      severity: 'warn',
      finding: `${bySpeed.high.oversteerPct}% de sur-virage dans les courbes rapides (moy. ${bySpeed.high.avgDeg}°).`,
      action: 'Baisser légèrement la hauteur arrière (réduire le rake) ou ajouter +1 clic d’aileron arrière pour stabiliser le train arrière.',
    });
  } else if (bySpeed.high.understeerPct > 32) {
    recommendations.push({
      priority: 'P1',
      category: 'Balance Aéro Haute Vitesse',
      title: 'Sous-virage haute vitesse (>185 km/h)',
      severity: 'warn',
      finding: `${bySpeed.high.understeerPct}% de sous-virage à haute vitesse.`,
      action: 'Augmenter le rake (monter la hauteur arrière de +1–2 mm) ou retirer 1 clic d’aileron arrière.',
    });
  }

  // P2: ARBs (Low-speed mechanical balance)
  if (bySpeed.low.understeerPct > bySpeed.low.oversteerPct + 12) {
    recommendations.push({
      priority: 'P2',
      category: 'Barres Antiroulis (ARB)',
      title: 'Sous-virage basse vitesse (<120 km/h)',
      severity: 'warn',
      finding: `${bySpeed.low.understeerPct}% de sous-virage en virages lents (ex: épingles).`,
      action: 'Assouplir la barre antiroulis avant (-1 clic ARB AV) ou durcir l’ARB arrière (+1 clic ARB AR).',
    });
  } else if (bySpeed.low.oversteerPct > bySpeed.low.understeerPct + 12) {
    recommendations.push({
      priority: 'P2',
      category: 'Barres Antiroulis (ARB)',
      title: 'Sur-virage basse vitesse (<120 km/h)',
      severity: 'warn',
      finding: `${bySpeed.low.oversteerPct}% de sur-virage en virages lents.`,
      action: 'Durcir l’ARB avant (+1 clic) ou assouplir l’ARB arrière (-1 clic) pour calmer la rotation.',
    });
  }

  // P3: Differential Preload (Entry & Exit)
  if (byPhase.entry.understeerPct > 35) {
    recommendations.push({
      priority: 'P3',
      category: 'Différentiel Preload',
      title: 'Manque de rotation en entrée (Entry Understeer)',
      severity: 'info',
      finding: `${byPhase.entry.understeerPct}% de sous-virage au freinage en entrée de virage.`,
      action: 'Réduire le Diff Preload (-10 à -20 Nm) pour libérer le train arrière au lever de pied / trail braking (ex: Eau Rouge / épingle).',
    });
  } else if (byPhase.exit.oversteerPct > 28 || tcTriggerPct > 18) {
    recommendations.push({
      priority: 'P3',
      category: 'Différentiel Preload & TC',
      title: 'Survitesse de patinage / sur-virage en sortie',
      severity: 'warn',
      finding: `${byPhase.exit.oversteerPct}% sur-virage à l’accélération (TC actif ${tcTriggerPct}%).`,
      action: 'Réduire légèrement le Diff Preload pour améliorer le grip en sortie, ou monter +1 cran de Traction Control.',
    });
  }

  // P4: Springs (Base mechanical balance)
  if (dominantBalance !== 'neutral') {
    recommendations.push({
      priority: 'P4',
      category: 'Ressorts (Springs)',
      title: `Équilibre de base : tendance ${dominantBalance === 'understeer' ? 'sous-vireuse' : 'sur-vireuse'}`,
      severity: 'info',
      finding: `Tour global : ${overall.understeerPct}% sous-virage / ${overall.oversteerPct}% sur-virage.`,
      action:
        dominantBalance === 'understeer'
          ? 'Garder les ressorts proches mais assouplir légèrement l’avant (ou monter l’arrière d’un cran) si le sous-virage persiste sur tout le tour.'
          : 'Assouplir légèrement les ressorts arrière d’un cran par rapport à l’avant pour gagner en traction et stabilité.',
    });
  }

  // P5: Dampers, Brakes & Tyres
  const frontHsPct = Math.round((fHigh / nTotal) * 100);
  if (frontHsPct > 18) {
    recommendations.push({
      priority: 'P5',
      category: 'Amortisseurs & Vibreurs',
      title: `Chocs High-Speed fréquents sur vibreurs (${frontHsPct}%)`,
      severity: 'info',
      finding: `Pics jusqu’à ${Math.round(fPeak)} mm/s à l’avant et ${Math.round(rPeak)} mm/s à l’arrière.`,
      action: 'Assouplir la compression High-Speed (-1 à -2 clics) si la voiture rebondit sur les vibreurs (Les Combes / Bus Stop).',
    });
  }

  const hotInner = tyres.find((t) => t.ioDelta > 9);
  if (hotInner) {
    recommendations.push({
      priority: 'P5',
      category: 'Pneus (Pression & Carrossage)',
      title: `Écart thermique I/O élevé sur ${hotInner.corner} (+${hotInner.ioDelta}°C)`,
      severity: 'info',
      finding: `${hotInner.corner} : Int ${hotInner.avgI}°C / Mil ${hotInner.avgM}°C / Ext ${hotInner.avgO}°C (Pression ${hotInner.avgPressureKpa} kPa).`,
      action: 'Réduire légèrement le carrossage négatif avant (+0.2°) pour homogénéiser la chauffe, et toujours laisser la pression à froid au minimum iRacing.',
    });
  }

  return {
    dominantBalance,
    understeerPct: overall.understeerPct,
    oversteerPct: overall.oversteerPct,
    neutralPct: overall.neutralPct,
    byPhase,
    bySpeed,
    bottoming: {
      hasBottoming: onsetKmh !== null,
      frontOnsetKmh,
      rearOnsetKmh,
      onsetKmh,
      minFrontRhMm: Number(minFrontRhMm.toFixed(1)),
      minRearRhMm: Number(minRearRhMm.toFixed(1)),
      avgRakeLowSpeedMm,
      avgRakeHighSpeedMm,
      bottomingLapPct: Math.round((botCount / nTotal) * 100),
      bottomingZones: Array.from(new Set(bottomingZones)),
    },
    dampers: {
      frontLowSpeedPct: Math.round((fLow / nTotal) * 100),
      frontHighSpeedPct: frontHsPct,
      rearLowSpeedPct: Math.round((rLow / nTotal) * 100),
      rearHighSpeedPct: Math.round((rHigh / nTotal) * 100),
      frontPeakMmS: Math.round(fPeak),
      rearPeakMmS: Math.round(rPeak),
    },
    electronics: {
      absTriggerPct,
      tcTriggerPct,
    },
    tyres,
    corners,
    recommendations,
  };
}
