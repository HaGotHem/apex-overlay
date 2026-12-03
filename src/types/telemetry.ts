import type { LicenseCategory, LicenseClass } from './dashboard';

export type TelemetrySource = 'iracing' | 'demo' | 'disconnected';

export type SessionType = 'Practice' | 'Qualify' | 'Race' | 'Warmup' | 'Lone Qualify' | 'Offline Testing';

export type FlagType =
  | 'none'
  | 'green'
  | 'yellow'
  | 'yellowWaving'
  | 'blue'
  | 'white'
  | 'checkered'
  | 'black'
  | 'furled'
  | 'repair'
  | 'debris'
  | 'caution'
  | 'red';

export type CarLeftRightState =
  | 'off'
  | 'clear'
  | 'carLeft'
  | 'carRight'
  | 'carLeftRight'
  | 'twoCarsLeft'
  | 'twoCarsRight';

export interface DriverEntry {
  carIdx: number;
  userName: string;
  shortName: string;
  carNumber: string;
  carName: string;
  classId: number;
  className: string;
  classColor: string;
  position: number;
  classPosition: number;
  iRating: number;
  iRatingDelta: number;
  licenseLevel: string; // e.g., "A 4.21", "B 3.12"
  licenseColor: string;
  lap: number;
  lapDistPct: number; // 0..1
  gapToLeader: number; // seconds
  interval: number; // seconds to car ahead in class
  relativeGap: number; // seconds relative to player (+ ahead, - behind)
  lapDeltaToPlayer: number; // +1 lap ahead, -1 lap behind, 0 same lap
  lastLapTime: number; // seconds, <=0 if invalid
  bestLapTime: number; // seconds, <=0 if invalid
  onPitRoad: boolean;
  isInGarage: boolean;
  isPlayer: boolean;
  isPaceCar: boolean;
  pitStops: number;
  tyreCompound: string; // "S", "M", "H", "W", "D"
  incidents: number;
  speedKmh: number;
  estTime: number;
  offTrack: boolean;
}

export interface TyreCorner {
  tempL: number; // °C
  tempM: number; // °C
  tempR: number; // °C
  wear: number; // 0..100 % remaining
  pressureKpa: number;
  coldPressureKpa: number;
}

export interface LapRecord {
  lap: number;
  time: number; // seconds
  sectors: number[]; // sector times in seconds
  fuelUsed: number; // liters
  valid: boolean;
  isBest: boolean;
  deltaToBest: number;
}

export interface RadarCar {
  carIdx: number;
  carNumber: string;
  classColor: string;
  /** Lateral offset in meters (+ right, - left) */
  x: number;
  /** Longitudinal offset in meters (+ ahead, - behind) */
  y: number;
  /** Relative speed in m/s */
  relSpeed: number;
  distanceMeters: number;
  isFasterClass: boolean;
}

export interface TelemetryState {
  timestamp: number;
  source: TelemetrySource;
  connected: boolean;

  session: {
    trackName: string;
    trackConfig: string;
    trackLengthKm: number;
    trackId: number;
    subSessionId?: number;
    seriesId?: number;
    category?: LicenseCategory;
    isOfficial?: boolean;
    sessionBestLapTime?: number;
    sessionType: SessionType;
    sessionState: string;
    sessionTime: number; // elapsed seconds
    sessionTimeRemain: number; // seconds remaining (-1 if unlimited)
    sessionTimeTotal: number;
    sessionLapsRemain: number; // -1 if timed only
    sessionLapsTotal: number;
    sof: number; // Strength of Field
    splits: number;
    timeOfDaySec: number;
    isInGarage: boolean;
    isOnTrack: boolean;
    isReplay: boolean;
    flags: FlagType[];
    activeFlag: FlagType;
  };

  weather: {
    trackTempC: number;
    airTempC: number;
    humidityPct: number;
    windSpeedMs: number;
    windDirRad: number; // world radians
    carYawRad: number; // player heading radians
    skies: 'Clear' | 'Partly Cloudy' | 'Mostly Cloudy' | 'Overcast';
    trackWetness: string; // Dry, Mostly Dry, Very Lightly Wet, etc.
    precipitationPct: number;
    trackUsagePct: number; // rubbering %
    fogLevelPct: number;
  };

  player: {
    carIdx: number;
    userId?: number;
    userName?: string;
    carName: string;
    carNumber: string;
    className: string;
    classColor: string;
    position: number;
    classPosition: number;
    totalCars: number;
    totalClassCars: number;
    lap: number;
    lapDistPct: number;
    lapCurrentTime: number;
    lapBestTime: number;
    lapLastTime: number;
    lapDeltaBest: number; // seconds
    lapDeltaOptimal: number;
    lapDeltaSessionBest: number;
    incidents: number;
    incidentLimit: number;
    iRating: number;
    iRatingGain: number;
    licenseLevel: string;
    licenseClass?: LicenseClass;
    safetyRating?: number;
    licenseColor: string;

    // Speed / Engine / Inputs
    speedKmh: number;
    rpm: number;
    shiftRpm: number;
    redlineRpm: number;
    maxRpm: number;
    gear: number; // -1=R, 0=N, 1..8
    throttle: number; // 0..1
    brake: number; // 0..1
    clutch: number; // 0..1 (1 = released in raw irsdk, normalized here: 0 = released, 1 = pressed)
    steeringRad: number; // radians
    steeringMaxRad: number;
    absActive: boolean;
    tcActive: boolean;
    brakeBias: number; // % front
    tcLevel: number;
    tc2Level: number;
    absLevel: number;
    engineMap: number;
    brakeMigration?: number | null;
    diffPreload?: number | null;
    arbFront?: number | null;
    arbRear?: number | null;

    // G-Forces
    latG: number;
    longG: number;
    vertG: number;

    // Boost / Hybrid / ERS / DRS / P2P
    hasHybrid: boolean;
    batteryPct: number; // 0..100
    ersDeployMode: string;
    ersDeployPct: number;
    p2pCount: number;
    p2pActive: boolean;
    drsStatus: 'inactive' | 'available' | 'active';

    // Fuel
    fuelLevelL: number;
    fuelMaxL: number;
    fuelPct: number;
    fuelUsePerLapL: number;
    fuelUseLastLapL: number;
    fuelUseAvg5L: number;
    fuelLapsRemain: number;
    fuelToFinishL: number;
    fuelToAddL: number;
    fuelDeltaL: number; // + surplus, - deficit
    pitWindowOpenLap: number;
    pitWindowCloseLap: number;
    pitStopsRemaining: number;

    // Pit & Stall
    onPitRoad: boolean;
    pitLimiterOn: boolean;
    pitSpeedLimitKmh: number;
    pitStallDistPct: number; // 0..1
    pitStallDistMeters: number; // signed meters to box (+ ahead, - overshot)
    pitServiceActive: boolean;
    pitFuelFillL: number;
    pitChangeTyres: { fl: boolean; fr: boolean; rl: boolean; rr: boolean };
    pitOptRepairSec: number;
    pitReqRepairSec: number;

    // Damage (0..1 severity per zone)
    damage: {
      front: number;
      rear: number;
      left: number;
      right: number;
      engine: number;
      aero: number;
    };

    // Tyres
    tyres: {
      fl: TyreCorner;
      fr: TyreCorner;
      rl: TyreCorner;
      rr: TyreCorner;
      compound: string;
      stintLaps: number;
    };

    // Spotter / Surroundings
    carLeftRight: CarLeftRightState;
    nearestAheadSec: number | null;
    nearestBehindSec: number | null;

    // Suspension & Bottoming (Talonnage)
    bottoming: BottomingTelemetry;

    // Handling / Balance & Shock Velocities
    yawRateRad: number;
    rakeMm: number;
    understeerDeg: number; // + = sous-virage, - = sur-virage
    shockVelMmS: { fl: number; fr: number; rl: number; rr: number };
  };

  drivers: DriverEntry[];
  relative: DriverEntry[];
  radarCars: RadarCar[];
  lapHistory: LapRecord[];
  /** Custom telemetry map for Custom Readout widget */
  rawValues: Record<string, { value: number | string; unit: string; label: string }>;
}

export interface BottomingEvent {
  speedKmh: number;
  zone: 'front' | 'rear' | 'both';
  minHeightMm: number;
  lap: number;
  lapDistPct: number;
}

export interface BottomingTelemetry {
  isBottoming: boolean;
  frontBottoming: boolean;
  rearBottoming: boolean;
  /** 'rideHeight' si LFrideHeight/CFSRrideHeight sont fournis par iRacing, sinon 'suspension' (fallback shock deflection + vertG) */
  source: 'rideHeight' | 'suspension';
  frontRideHeightMm: number;
  rearRideHeightMm: number;
  splitterRideHeightMm: number | null;
  cornersMm: { fl: number; fr: number; rl: number; rr: number };
  shockDeflMm: { fl: number; fr: number; rl: number; rr: number };
  onsetSpeedKmh: number | null;
  frontOnsetSpeedKmh: number | null;
  rearOnsetSpeedKmh: number | null;
  lastBottomingSpeedKmh: number | null;
  maxSpeedObservedKmh: number;
  eventCount: number;
  severityPct: number; // 0..100
  recentEvents: BottomingEvent[];
}

export interface InputSample {
  t: number;
  throttle: number;
  brake: number;
  clutch: number;
  steering: number; // -1..1
  abs: boolean;
  speedKmh: number;
}
