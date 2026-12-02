import type {
  RecordedLap,
  RecordedSession,
  TelemetrySample,
} from '../types/telemetrySession';

export interface TrackCornerDef {
  name: string;
  startPct: number;
  apexPct: number;
  endPct: number;
}

export const SPA_CORNERS: TrackCornerDef[] = [
  { name: 'La Source (T1)', startPct: 0.015, apexPct: 0.062, endPct: 0.105 },
  { name: 'Eau Rouge / Raidillon', startPct: 0.135, apexPct: 0.175, endPct: 0.215 },
  { name: 'Kemmel (Aéro)', startPct: 0.22, apexPct: 0.275, endPct: 0.315 },
  { name: 'Les Combes', startPct: 0.32, apexPct: 0.355, endPct: 0.395 },
  { name: 'Bruxelles', startPct: 0.425, apexPct: 0.462, endPct: 0.50 },
  { name: 'Pouhon', startPct: 0.545, apexPct: 0.585, endPct: 0.628 },
  { name: 'Fagnes', startPct: 0.65, apexPct: 0.688, endPct: 0.725 },
  { name: 'Stavelot', startPct: 0.745, apexPct: 0.785, endPct: 0.825 },
  { name: 'Blanchimont', startPct: 0.845, apexPct: 0.882, endPct: 0.915 },
  { name: 'Bus Stop', startPct: 0.922, apexPct: 0.956, endPct: 0.985 },
];

function smoothPulse(x: number, center: number, width: number): number {
  const d = (x - center) / Math.max(0.001, width);
  return Math.exp(-d * d);
}

function generateSpaLap(
  lapNumber: number,
  lapTimeSec: number,
  paceScale: number,
  wearOffset: number
): RecordedLap {
  const N = 420;
  const trackLengthM = 7004;
  const samples: TelemetrySample[] = [];
  let elapsed = 0;

  for (let i = 0; i < N; i++) {
    const p = i / N;
    const distMeters = Math.round(p * trackLengthM);

    // Elevation profile of Spa (meters relative to S/F)
    const elevationM =
      -14 * smoothPulse(p, 0.155, 0.04) + // Eau Rouge dip
      38 * smoothPulse(p, 0.24, 0.09) + // Raidillon -> Kemmel crest
      28 * smoothPulse(p, 0.35, 0.07) - // Les Combes plateau
      12 * smoothPulse(p, 0.49, 0.09) - // Bruxelles -> Pouhon valley
      18 * smoothPulse(p, 0.66, 0.08) - // Fagnes / Stavelot low point
      4 * smoothPulse(p, 0.84, 0.07);

    // Base speed curve around Spa GT3 lap
    let speedKmh = 238;
    // Braking & slow corners
    speedKmh -= 168 * smoothPulse(p, 0.062, 0.032); // La Source (~70 km/h)
    speedKmh += 34 * smoothPulse(p, 0.27, 0.06); // Kemmel (~272 km/h)
    speedKmh -= 126 * smoothPulse(p, 0.355, 0.028); // Les Combes (~112 km/h)
    speedKmh -= 152 * smoothPulse(p, 0.462, 0.03); // Bruxelles (~86 km/h)
    speedKmh -= 46 * smoothPulse(p, 0.585, 0.034); // Pouhon (~192 km/h)
    speedKmh -= 114 * smoothPulse(p, 0.688, 0.028); // Fagnes (~124 km/h)
    speedKmh -= 86 * smoothPulse(p, 0.785, 0.03); // Stavelot (~152 km/h)
    speedKmh += 32 * smoothPulse(p, 0.882, 0.045); // Blanchimont (~270 km/h)
    speedKmh -= 174 * smoothPulse(p, 0.956, 0.026); // Bus Stop (~64 km/h)
    speedKmh = Math.max(62, Math.min(276, speedKmh * paceScale));

    // Estimate longitudinal acceleration from finite difference later -> synthetic brake/throttle now
    const brakingZone =
      smoothPulse(p, 0.034, 0.018) +
      smoothPulse(p, 0.328, 0.016) +
      smoothPulse(p, 0.434, 0.017) +
      smoothPulse(p, 0.662, 0.015) +
      smoothPulse(p, 0.928, 0.018);
    const brake = Math.min(1, brakingZone * 0.95);
    const cornerLift =
      smoothPulse(p, 0.062, 0.015) * 0.7 +
      smoothPulse(p, 0.462, 0.018) * 0.55 +
      smoothPulse(p, 0.585, 0.022) * 0.38 +
      smoothPulse(p, 0.956, 0.015) * 0.75;
    const throttle =
      brake > 0.15
        ? Math.max(0, 0.12 - brake * 0.2)
        : Math.max(0.15, Math.min(1, 1.0 - cornerLift));

    const gear =
      speedKmh < 82 ? 1 : speedKmh < 120 ? 2 : speedKmh < 158 ? 3 : speedKmh < 196 ? 4 : speedKmh < 234 ? 5 : 6;
    const rpm = Math.round(5200 + ((speedKmh % 40) / 40) * 3100);

    // Steering angle (deg, + right, - left)
    const steeringDeg =
      118 * smoothPulse(p, 0.062, 0.024) -
      34 * smoothPulse(p, 0.155, 0.015) +
      42 * smoothPulse(p, 0.185, 0.018) +
      72 * smoothPulse(p, 0.355, 0.02) -
      48 * smoothPulse(p, 0.38, 0.015) +
      104 * smoothPulse(p, 0.462, 0.024) -
      66 * smoothPulse(p, 0.585, 0.028) +
      68 * smoothPulse(p, 0.688, 0.02) +
      58 * smoothPulse(p, 0.785, 0.022) -
      36 * smoothPulse(p, 0.882, 0.024) +
      88 * smoothPulse(p, 0.946, 0.015) -
      82 * smoothPulse(p, 0.966, 0.014);

    // Lateral & Longitudinal Gs
    const latG = Number(
      Math.max(
        -2.25,
        Math.min(2.25, (steeringDeg / 55) * (speedKmh / 145) * 1.15)
      ).toFixed(3)
    );
    const longG = Number((throttle * 0.72 - brake * 1.88).toFixed(3));
    const vertG = Number(
      (
        1.0 +
        1.45 * smoothPulse(p, 0.162, 0.015) + // Eau Rouge vertical compression
        0.35 * smoothPulse(p, 0.355, 0.012) +
        0.4 * smoothPulse(p, 0.958, 0.012)
      ).toFixed(3)
    );

    const yawRateRad = Number(((latG * 9.80665) / Math.max(12, speedKmh / 3.6)).toFixed(4));

    // Intentional realistic balance signature for Setup Analyzer:
    // - Low-speed understeer in La Source & Bruxelles (+3.2 to +4.1 deg)
    // - High-speed entry/mid oversteer in Pouhon (-3.4 deg)
    // - Slight power oversteer on La Source & Bus Stop exits (-2.2 deg)
    let understeerDeg = 0;
    if (Math.abs(steeringDeg) > 10) {
      understeerDeg =
        3.4 * smoothPulse(p, 0.06, 0.02) +
        1.4 * smoothPulse(p, 0.355, 0.02) +
        3.9 * smoothPulse(p, 0.462, 0.022) -
        3.6 * smoothPulse(p, 0.585, 0.025) -
        2.1 * smoothPulse(p, 0.088, 0.015) -
        2.4 * smoothPulse(p, 0.975, 0.012) +
        Math.sin(p * 42) * 0.35;
    }

    // Ride height & Aero bottoming
    const aeroLoad = Math.pow(speedKmh / 240, 2);
    const frontRhMm = Number(
      Math.max(
        0.6,
        42.5 -
          aeroLoad * 40.4 -
          Math.max(0, -longG) * 4.2 -
          (vertG - 1.0) * 6.0 +
          Math.sin(p * 85) * 0.9
      ).toFixed(1)
    );
    const rearRhMm = Number(
      Math.max(
        3.2,
        59.0 -
          aeroLoad * 45.2 +
          Math.max(0, -longG) * 3.8 -
          (vertG - 1.0) * 4.5 +
          Math.cos(p * 78) * 1.1
      ).toFixed(1)
    );
    const rakeMm = Number((rearRhMm - frontRhMm).toFixed(1));
    const frontBottoming = speedKmh >= 160 && frontRhMm <= 2.5;
    const rearBottoming = speedKmh >= 160 && rearRhMm <= 2.5;

    // Shock velocities (mm/s) spike over Eau Rouge & Les Combes/Fagnes/Bus Stop curbs
    const curbSpike =
      smoothPulse(p, 0.162, 0.012) * 95 +
      smoothPulse(p, 0.358, 0.014) * 125 +
      smoothPulse(p, 0.688, 0.014) * 135 +
      smoothPulse(p, 0.958, 0.015) * 155;
    const shockVelFrontMmS = Number(
      (Math.abs(Math.sin(p * 110)) * 32 + Math.abs(longG) * 14 + curbSpike).toFixed(1)
    );
    const shockVelRearMmS = Number(
      (Math.abs(Math.cos(p * 95)) * 28 + Math.abs(longG) * 11 + curbSpike * 0.88).toFixed(1)
    );

    const absActive = brake > 0.74 && (smoothPulse(p, 0.036, 0.012) > 0.4 || smoothPulse(p, 0.33, 0.012) > 0.4 || smoothPulse(p, 0.93, 0.012) > 0.4);
    const tcActive = throttle > 0.88 && (smoothPulse(p, 0.09, 0.012) > 0.45 || smoothPulse(p, 0.976, 0.01) > 0.45);

    const dt = (trackLengthM / N) / Math.max(15, speedKmh / 3.6);
    elapsed += dt;

    // Slight excessive negative camber on Front Left (inner 96°C vs outer 83°C)
    samples.push({
      distPct: Number(p.toFixed(5)),
      distMeters,
      timeSec: Number(elapsed.toFixed(3)),
      speedKmh: Number(speedKmh.toFixed(1)),
      gear,
      rpm,
      throttle: Number(throttle.toFixed(3)),
      brake: Number(brake.toFixed(3)),
      clutch: 0,
      steeringDeg: Number(steeringDeg.toFixed(1)),
      yawRateRad,
      understeerDeg: Number(understeerDeg.toFixed(2)),
      latG,
      longG,
      vertG,
      absActive,
      tcActive,
      frontRhMm,
      rearRhMm,
      rakeMm,
      frontBottoming,
      rearBottoming,
      shockVelFrontMmS,
      shockVelRearMmS,
      elevationM: Number(elevationM.toFixed(1)),
      tyres: {
        fl: { i: 96 + Math.round(wearOffset * 0.4), m: 89, o: 83, pressureKpa: 168, wear: 86 - wearOffset },
        fr: { i: 89, m: 85, o: 82, pressureKpa: 166, wear: 89 - wearOffset },
        rl: { i: 87, m: 84, o: 81, pressureKpa: 164, wear: 88 - wearOffset },
        rr: { i: 83, m: 81, o: 79, pressureKpa: 163, wear: 90 - wearOffset },
      },
    });
  }

  // Normalize elapsed time to match exact lapTimeSec
  const scaleT = lapTimeSec / Math.max(1, elapsed);
  for (const s of samples) {
    s.timeSec = Number((s.timeSec * scaleT).toFixed(3));
  }

  return {
    lapNumber,
    lapTimeSec,
    valid: true,
    samples,
  };
}

let cachedDemoSession: RecordedSession | null = null;

export function createDemoTelemetrySession(): RecordedSession {
  if (cachedDemoSession) return cachedDemoSession;
  const laps: RecordedLap[] = [
    generateSpaLap(1, 138.42, 0.994, 0),
    generateSpaLap(2, 137.912, 1.002, 2),
    generateSpaLap(3, 138.185, 0.998, 4),
  ];
  cachedDemoSession = {
    id: 'demo-spa-gt3',
    createdAt: Date.now() - 120000,
    trackName: 'Circuit de Spa-Francorchamps',
    carName: 'Porsche 911 GT3 R (992)',
    sessionType: 'Race',
    trackLengthKm: 7.004,
    lapCount: laps.length,
    bestLapSec: 137.912,
    isDemo: true,
    laps,
  };
  return cachedDemoSession;
}
