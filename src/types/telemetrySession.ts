export interface TyreSample {
  i: number;
  m: number;
  o: number;
  pressureKpa: number;
  wear: number;
}

export interface TelemetrySample {
  distPct: number;
  distMeters: number;
  timeSec: number;
  speedKmh: number;
  gear: number;
  rpm: number;
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1
  steeringDeg: number;
  yawRateRad: number;
  understeerDeg: number; // + = sous-virage, - = sur-virage
  latG: number;
  longG: number;
  vertG: number;
  absActive: boolean;
  tcActive: boolean;
  frontRhMm: number;
  rearRhMm: number;
  rakeMm: number;
  frontBottoming: boolean;
  rearBottoming: boolean;
  shockVelFrontMmS: number;
  shockVelRearMmS: number;
  elevationM: number;
  tyres: {
    fl: TyreSample;
    fr: TyreSample;
    rl: TyreSample;
    rr: TyreSample;
  };
}

export interface RecordedLap {
  lapNumber: number;
  lapTimeSec: number;
  valid: boolean;
  samples: TelemetrySample[];
}

export interface RecordedSessionMeta {
  id: string;
  createdAt: number;
  trackName: string;
  carName: string;
  sessionType: string;
  trackLengthKm: number;
  lapCount: number;
  bestLapSec: number;
  isDemo?: boolean;
}

export interface RecordedSession extends RecordedSessionMeta {
  laps: RecordedLap[];
}
