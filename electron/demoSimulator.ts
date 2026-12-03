import type {
  CarLeftRightState,
  DriverEntry,
  FlagType,
  LapRecord,
  RadarCar,
  TelemetryState,
} from '../src/types/telemetry';

interface SimDriver {
  carIdx: number;
  userName: string;
  shortName: string;
  carNumber: string;
  carName: string;
  classId: number;
  className: string;
  classColor: string;
  iRating: number;
  iRatingDelta: number;
  licenseLevel: string;
  licenseColor: string;
  baseLapTime: number;
  lapProgress: number; // continuous laps (e.g. 8.42)
  bestLap: number;
  lastLap: number;
  onPitRoad: boolean;
  pitStops: number;
  tyreCompound: string;
  incidents: number;
  isPlayer: boolean;
}

const TRACK_LENGTH_KM = 7.004; // Spa-Francorchamps

export class DemoTelemetrySimulator {
  private drivers: SimDriver[];
  private startTime = Date.now();
  private lastTick = Date.now();
  private sessionElapsed = 1245; // 20m45s elapsed
  private sessionTotal = 2700; // 45m race
  private fuelLevelL = 34.8;
  private lapHistory: LapRecord[] = [
    { lap: 1, time: 141.824, sectors: [42.6, 59.1, 40.1], fuelUsed: 3.12, valid: true, isBest: false, deltaToBest: 3.912 },
    { lap: 2, time: 139.215, sectors: [41.5, 58.0, 39.7], fuelUsed: 3.31, valid: true, isBest: false, deltaToBest: 1.303 },
    { lap: 3, time: 138.642, sectors: [41.3, 57.7, 39.6], fuelUsed: 3.29, valid: true, isBest: false, deltaToBest: 0.73 },
    { lap: 4, time: 138.198, sectors: [41.1, 57.6, 39.5], fuelUsed: 3.27, valid: true, isBest: false, deltaToBest: 0.286 },
    { lap: 5, time: 137.912, sectors: [41.0, 57.4, 39.5], fuelUsed: 3.28, valid: true, isBest: true, deltaToBest: 0.0 },
    { lap: 6, time: 138.084, sectors: [41.1, 57.5, 39.5], fuelUsed: 3.26, valid: true, isBest: false, deltaToBest: 0.172 },
    { lap: 7, time: 138.311, sectors: [41.2, 57.6, 39.5], fuelUsed: 3.25, valid: true, isBest: false, deltaToBest: 0.399 },
    { lap: 8, time: 138.046, sectors: [41.0, 57.5, 39.5], fuelUsed: 3.27, valid: true, isBest: false, deltaToBest: 0.134 },
  ];

  constructor() {
    this.drivers = [
      // GTP Class (Class 1)
      this.makeDriver(1, 'Maxime Laurent', 'M. Laurent', '07', 'Porsche 963', 1, 'GTP', '#ef4444', 4850, 42, 'A 4.99', '#2563eb', 124.2, 10.22, 1, 'M', 1),
      this.makeDriver(2, 'Lukas Weber', 'L. Weber', '18', 'Cadillac V-Series.R', 1, 'GTP', '#ef4444', 4420, 18, 'A 4.65', '#2563eb', 124.5, 10.19, 1, 'M', 2),
      this.makeDriver(3, 'Kaito Sato', 'K. Sato', '99', 'BMW M Hybrid V8', 1, 'GTP', '#ef4444', 4110, -12, 'A 3.82', '#2563eb', 124.9, 10.14, 1, 'S', 0),
      this.makeDriver(4, 'Alexei Volkov', 'A. Volkov', '24', 'Acura ARX-06', 1, 'GTP', '#ef4444', 3920, -24, 'A 3.15', '#2563eb', 125.4, 9.98, 1, 'M', 3),
      // LMP2 Class (Class 2)
      this.makeDriver(5, 'Julien Moreau', 'J. Moreau', '31', 'Dallara P217', 2, 'LMP2', '#3b82f6', 3680, 31, 'A 4.44', '#2563eb', 130.6, 9.64, 1, 'M', 1),
      this.makeDriver(6, 'Liam O’Connor', 'L. O’Connor', '55', 'Dallara P217', 2, 'LMP2', '#3b82f6', 3510, 14, 'B 4.12', '#16a34a', 130.9, 9.61, 1, 'M', 2),
      this.makeDriver(7, 'Sofia Rossi', 'S. Rossi', '11', 'Dallara P217', 2, 'LMP2', '#3b82f6', 3290, -8, 'A 3.91', '#2563eb', 131.3, 9.52, 1, 'S', 0),
      this.makeDriver(8, 'Noah Van Dijk', 'N. Van Dijk', '88', 'Dallara P217', 2, 'LMP2', '#3b82f6', 3180, -19, 'B 3.40', '#16a34a', 131.8, 9.38, 0, 'M', 4),
      // GT3 Class (Class 3 — Player is here!)
      this.makeDriver(9, 'Marco Bellini', 'M. Bellini', '51', 'Ferrari 296 GT3', 3, 'GT3', '#22c55e', 3420, 56, 'A 4.88', '#2563eb', 137.5, 9.32, 0, 'M', 1),
      this.makeDriver(10, 'Daniel Lindqvist', 'D. Lindqvist', '77', 'BMW M4 GT3', 3, 'GT3', '#22c55e', 3210, 29, 'A 4.21', '#2563eb', 137.7, 9.29, 0, 'M', 2),
      this.makeDriver(11, 'Carlos Mendez', 'C. Mendez', '14', 'Mercedes-AMG GT3', 3, 'GT3', '#22c55e', 2980, 14, 'B 3.87', '#16a34a', 137.9, 9.265, 0, 'M', 3),
      this.makeDriver(12, 'Thomas Mercier', 'T. Mercier', '42', 'Porsche 911 GT3 R', 3, 'GT3', '#22c55e', 2840, 34, 'A 3.94', '#2563eb', 137.85, 9.256, 0, 'M', 2, true),
      this.makeDriver(13, 'Oliver Wright', 'O. Wright', '63', 'McLaren 720S GT3', 3, 'GT3', '#22c55e', 2790, -11, 'B 3.55', '#16a34a', 138.05, 9.248, 0, 'M', 4),
      this.makeDriver(14, 'Hugo Bernard', 'H. Bernard', '21', 'Audi R8 LMS GT3', 3, 'GT3', '#22c55e', 2610, -22, 'B 2.91', '#16a34a', 138.4, 9.21, 0, 'S', 5),
      this.makeDriver(15, 'Felix Schneider', 'F. Schneider', '92', 'Porsche 911 GT3 R', 3, 'GT3', '#22c55e', 2520, -28, 'C 3.60', '#eab308', 138.8, 9.16, 0, 'M', 3),
      this.makeDriver(16, 'Ethan Carter', 'E. Carter', '04', 'Ford Mustang GT3', 3, 'GT3', '#22c55e', 2390, -35, 'C 2.84', '#eab308', 139.2, 9.09, 1, 'H', 6),
      this.makeDriver(17, 'Kenji Takahashi', 'K. Takahashi', '38', 'Corvette Z06 GT3.R', 3, 'GT3', '#22c55e', 2280, -41, 'B 3.10', '#16a34a', 139.6, 8.98, 0, 'M', 2),
      this.makeDriver(18, 'Antoine Girard', 'A. Girard', '83', 'Lamborghini Huracán', 3, 'GT3', '#22c55e', 2150, -49, 'C 2.45', '#eab308', 140.1, 8.42, 1, 'M', 7),
    ];
  }

  private makeDriver(
    carIdx: number,
    userName: string,
    shortName: string,
    carNumber: string,
    carName: string,
    classId: number,
    className: string,
    classColor: string,
    iRating: number,
    iRatingDelta: number,
    licenseLevel: string,
    licenseColor: string,
    baseLapTime: number,
    lapProgress: number,
    pitStops: number,
    tyreCompound: string,
    incidents: number,
    isPlayer = false
  ): SimDriver {
    return {
      carIdx,
      userName,
      shortName,
      carNumber,
      carName,
      classId,
      className,
      classColor,
      iRating,
      iRatingDelta,
      licenseLevel,
      licenseColor,
      baseLapTime,
      lapProgress,
      bestLap: baseLapTime - 0.12 + (carIdx % 3) * 0.08,
      lastLap: baseLapTime + ((carIdx % 5) - 2) * 0.14,
      onPitRoad: carIdx === 16,
      pitStops,
      tyreCompound,
      incidents,
      isPlayer,
    };
  }

  public tick(): TelemetryState {
    const now = Date.now();
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    const t = (now - this.startTime) / 1000;

    this.sessionElapsed += dt;
    if (this.sessionElapsed >= this.sessionTotal - 10) {
      this.sessionElapsed = 1200;
    }

    // Advance all cars smoothly
    for (const d of this.drivers) {
      const paceVariation = 1 + Math.sin(t * 0.25 + d.carIdx * 1.7) * 0.012;
      const speedLapsPerSec = (1 / d.baseLapTime) * paceVariation;
      d.lapProgress += speedLapsPerSec * dt;
    }

    const playerSim = this.drivers.find((d) => d.isPlayer)!;
    const playerLap = Math.floor(playerSim.lapProgress) + 1;
    const playerPct = playerSim.lapProgress % 1;

    // Burn fuel smoothly and reset if empty in demo
    this.fuelLevelL -= (3.27 / playerSim.baseLapTime) * dt;
    if (this.fuelLevelL < 4.0) this.fuelLevelL = 42.0;

    // Synthesize realistic driving cornering/braking/straight profile along the lap
    const phase = (t * 0.42) % (Math.PI * 2);
    const cornerCycle = Math.sin(phase);
    const brakeWave = Math.max(0, Math.sin(phase * 2.0 + 1.1) - 0.58) / 0.42;
    const trailBrake = Math.pow(brakeWave, 1.35);
    const brake = Math.min(1, trailBrake * 0.92);
    const throttle = brake > 0.08 ? Math.max(0, 0.12 - brake * 0.2) : Math.min(1, 0.45 + Math.max(0, Math.cos(phase * 1.5)) * 0.65);
    const clutch = 0;
    const absActive = brake > 0.78 && Math.sin(t * 38) > 0.1;
    const tcActive = throttle > 0.85 && Math.abs(cornerCycle) > 0.65 && Math.sin(t * 25) > 0.3;

    // Speed, gear, RPM correlated with throttle & brake
    const speedKmh = Math.max(68, Math.min(276, 175 + throttle * 98 - brake * 102 + Math.sin(t * 0.7) * 14));
    const gear = speedKmh < 82 ? 1 : speedKmh < 118 ? 2 : speedKmh < 156 ? 3 : speedKmh < 194 ? 4 : speedKmh < 234 ? 5 : 6;
    const gearMinSpeed = [0, 0, 75, 112, 148, 186, 224][gear];
    const gearMaxSpeed = [0, 88, 126, 165, 204, 244, 285][gear];
    const gearRatio = Math.max(0, Math.min(1, (speedKmh - gearMinSpeed) / Math.max(1, gearMaxSpeed - gearMinSpeed)));
    const rpm = Math.round(4400 + gearRatio * 4100 + (throttle > 0.8 ? 180 : 0));
    const shiftRpm = 8150;
    const redlineRpm = 8500;
    const maxRpm = 9000;

    const steeringRad = Math.sin(phase * 1.5) * 1.45 + Math.cos(t * 1.9) * 0.22;
    const latG = Math.sin(phase * 1.5) * 1.85;
    const longG = throttle * 0.78 - brake * 1.95;

    // Build DriverEntry list sorted by overall progress
    const sortedSim = [...this.drivers].sort((a, b) => b.lapProgress - a.lapProgress);
    const leaderProgress = sortedSim[0].lapProgress;
    const classLeaders = new Map<number, number>();
    const classCounts = new Map<number, number>();

    for (const d of sortedSim) {
      if (!classLeaders.has(d.classId)) classLeaders.set(d.classId, d.lapProgress);
      classCounts.set(d.classId, (classCounts.get(d.classId) ?? 0) + 1);
    }

    const classPosCounter = new Map<number, number>();
    const prevGapByClass = new Map<number, number>();

    const entries: DriverEntry[] = sortedSim.map((d, idx) => {
      const cPos = (classPosCounter.get(d.classId) ?? 0) + 1;
      classPosCounter.set(d.classId, cPos);

      const classLeaderProg = classLeaders.get(d.classId) ?? leaderProgress;
      const gapToClassLeader = Math.max(0, (classLeaderProg - d.lapProgress) * d.baseLapTime);
      const prevGap = prevGapByClass.get(d.classId);
      const interval = prevGap !== undefined ? Math.max(0, gapToClassLeader - prevGap) : 0;
      prevGapByClass.set(d.classId, gapToClassLeader);

      const dPct = d.lapProgress % 1;
      let relDiff = dPct - playerPct;
      if (relDiff > 0.5) relDiff -= 1;
      if (relDiff < -0.5) relDiff += 1;
      const relativeGap = d.isPlayer ? 0 : relDiff * playerSim.baseLapTime;
      const lapDeltaToPlayer = Math.floor(d.lapProgress) - Math.floor(playerSim.lapProgress);

      return {
        carIdx: d.carIdx,
        userName: d.userName,
        shortName: d.shortName,
        carNumber: d.carNumber,
        carName: d.carName,
        classId: d.classId,
        className: d.className,
        classColor: d.classColor,
        position: idx + 1,
        classPosition: cPos,
        iRating: d.iRating,
        iRatingDelta: d.iRatingDelta,
        licenseLevel: d.licenseLevel,
        licenseColor: d.licenseColor,
        lap: Math.floor(d.lapProgress) + 1,
        lapDistPct: dPct,
        gapToLeader: Number(gapToClassLeader.toFixed(3)),
        interval: Number(interval.toFixed(3)),
        relativeGap: Number(relativeGap.toFixed(3)),
        lapDeltaToPlayer,
        lastLapTime: d.lastLap,
        bestLapTime: d.bestLap,
        onPitRoad: d.onPitRoad,
        isInGarage: false,
        isPlayer: d.isPlayer,
        isPaceCar: false,
        pitStops: d.pitStops,
        tyreCompound: d.tyreCompound,
        incidents: d.incidents,
        speedKmh: d.isPlayer ? speedKmh : 210 + (d.carIdx % 5) * 9,
        estTime: dPct * d.baseLapTime,
        offTrack: false,
      };
    });

    const relative = [...entries].sort((a, b) => b.relativeGap - a.relativeGap);
    const playerEntry = entries.find((e) => e.isPlayer)!;

    // Animated radar cars so Radar, Side Bars, Car Alongside & Traffic Warning are alive in Demo mode
    const sideCycle = Math.sin(t * 0.55);
    const radarCars: RadarCar[] = [
      {
        carIdx: 11,
        carNumber: '14',
        classColor: '#22c55e',
        x: Number((sideCycle > 0.15 ? 2.45 : -2.65).toFixed(2)),
        y: Number((Math.sin(t * 0.4) * 9.5 + 3.2).toFixed(2)),
        relSpeed: 1.4,
        distanceMeters: 0,
        isFasterClass: false,
      },
      {
        carIdx: 13,
        carNumber: '63',
        classColor: '#22c55e',
        x: Number((-2.55 + Math.cos(t * 0.35) * 0.6).toFixed(2)),
        y: Number((-7.5 + Math.cos(t * 0.5) * 6.0).toFixed(2)),
        relSpeed: -0.9,
        distanceMeters: 0,
        isFasterClass: false,
      },
      {
        carIdx: 1,
        carNumber: '07',
        classColor: '#ef4444',
        x: 2.8,
        y: Number((-16 + ((t * 4.5) % 34)).toFixed(2)),
        relSpeed: 11.2,
        distanceMeters: 0,
        isFasterClass: true,
      },
    ].map((c) => ({ ...c, distanceMeters: Number(Math.hypot(c.x, c.y).toFixed(1)) }));

    // Determine spotter state from radar cars
    const leftClose = radarCars.some((c) => c.x < -0.8 && Math.abs(c.y) < 4.8);
    const rightClose = radarCars.some((c) => c.x > 0.8 && Math.abs(c.y) < 4.8);
    let carLeftRight: CarLeftRightState = 'clear';
    if (leftClose && rightClose) carLeftRight = 'carLeftRight';
    else if (leftClose) carLeftRight = 'carLeft';
    else if (rightClose) carLeftRight = 'carRight';

    // Occasional flag cycle for visual testing
    const flagSlot = Math.floor(t / 14) % 5;
    const activeFlag: FlagType =
      flagSlot === 2 ? 'blue' : flagSlot === 4 ? 'yellow' : 'green';
    const flags: FlagType[] = activeFlag === 'green' ? ['green'] : [activeFlag];

    const timeRemain = Math.max(0, this.sessionTotal - this.sessionElapsed);
    const estLapsLeft = Math.ceil(timeRemain / playerSim.baseLapTime);
    const fuelUsePerLap = 3.27;
    const fuelLapsRemain = this.fuelLevelL / fuelUsePerLap;
    const fuelToFinish = estLapsLeft * fuelUsePerLap;
    const fuelToAdd = Math.max(0, fuelToFinish - this.fuelLevelL);

    const sof = Math.round(this.drivers.reduce((s, d) => s + d.iRating, 0) / this.drivers.length);
    const aheadGaps = relative.filter((r) => r.relativeGap > 0).map((r) => r.relativeGap);
    const behindGaps = relative.filter((r) => r.relativeGap < 0).map((r) => Math.abs(r.relativeGap));

    const deltaBest = Number((Math.sin(t * 0.31) * 0.48 - 0.14).toFixed(3));
    const pitStallDistMeters = Number((Math.max(-5, 110 - ((t * 14) % 120))).toFixed(1));
    const batteryPct = Number((62 + Math.sin(t * 0.28) * 28).toFixed(1));

    // Aerodynamic downforce ride-height compression & bottoming simulation
    const aeroLoad = Math.pow(speedKmh / 240, 2);
    const frontRideHeightMm = Number(
      Math.max(
        0.4,
        42 - aeroLoad * 40.2 - Math.max(0, -longG) * 4.5 + Math.sin(t * 7.5) * 1.4
      ).toFixed(1)
    );
    const rearRideHeightMm = Number(
      Math.max(
        3.5,
        58 - aeroLoad * 44.5 + Math.max(0, -longG) * 3.5 + Math.cos(t * 6.8) * 1.6
      ).toFixed(1)
    );
    const frontBottoming = speedKmh >= 235 && frontRideHeightMm <= 2.5;
    const rearBottoming = speedKmh >= 258 && rearRideHeightMm <= 3.8;
    const isBottoming = frontBottoming || rearBottoming;
    const minRhDemo = Math.min(frontRideHeightMm, rearRideHeightMm);
    const bottomingSeverityPct = isBottoming
      ? 100
      : Math.round(Math.max(0, Math.min(95, ((12 - minRhDemo) / 11.5) * 95)));

    const speedMs = speedKmh / 3.6;
    const yawRateRad = Number(((latG * 9.80665) / Math.max(12, speedMs)).toFixed(4));
    const rakeMm = Number((rearRideHeightMm - frontRideHeightMm).toFixed(1));
    const understeerDeg =
      Math.abs(steeringRad) > 0.15
        ? Number((Math.sin(t * 0.9) * 2.4 + (brake > 0.2 ? 1.4 : throttle > 0.85 ? -1.8 : 0.3)).toFixed(2))
        : 0;
    const shockVelMmS = {
      fl: Number((Math.cos(t * 7.5) * 42 + (longG < -0.5 ? 24 : 0)).toFixed(1)),
      fr: Number((Math.sin(t * 7.2) * 38 + (longG < -0.5 ? 22 : 0)).toFixed(1)),
      rl: Number((Math.cos(t * 6.8) * 36 - (longG < -0.5 ? 18 : 0)).toFixed(1)),
      rr: Number((Math.sin(t * 6.4) * 34 - (longG < -0.5 ? 16 : 0)).toFixed(1)),
    };

    return {
      timestamp: now,
      source: 'demo',
      connected: true,
      session: {
        trackName: 'Circuit de Spa-Francorchamps',
        trackConfig: 'Grand Prix Pits',
        trackLengthKm: TRACK_LENGTH_KM,
        trackId: 163,
        subSessionId: 74829105,
        seriesId: 228,
        category: 'sports_car',
        isOfficial: true,
        sessionBestLapTime: 137.42,
        sessionType: 'Race',
        sessionState: 'Racing',
        sessionTime: Number(this.sessionElapsed.toFixed(1)),
        sessionTimeRemain: Number(timeRemain.toFixed(1)),
        sessionTimeTotal: this.sessionTotal,
        sessionLapsRemain: estLapsLeft,
        sessionLapsTotal: 20,
        sof,
        splits: 1,
        timeOfDaySec: 52200 + Math.floor(this.sessionElapsed),
        isInGarage: false,
        isOnTrack: true,
        isReplay: false,
        flags,
        activeFlag,
      },
      weather: {
        trackTempC: 31.4,
        airTempC: 21.8,
        humidityPct: 54,
        windSpeedMs: 4.8,
        windDirRad: 1.12,
        carYawRad: (playerPct * Math.PI * 2) % (Math.PI * 2),
        skies: 'Partly Cloudy',
        trackWetness: 'Dry',
        precipitationPct: 12,
        trackUsagePct: 68,
        fogLevelPct: 0,
      },
      player: {
        carIdx: playerEntry.carIdx,
        userId: 482910,
        userName: 'Thomas Mercier',
        carName: playerEntry.carName,
        carNumber: playerEntry.carNumber,
        className: playerEntry.className,
        classColor: playerEntry.classColor,
        position: playerEntry.position,
        classPosition: playerEntry.classPosition,
        totalCars: entries.length,
        totalClassCars: classCounts.get(playerEntry.classId) ?? 10,
        lap: playerLap,
        lapDistPct: playerPct,
        lapCurrentTime: Number((playerPct * playerSim.baseLapTime).toFixed(3)),
        lapBestTime: 137.912,
        lapLastTime: 138.046,
        lapDeltaBest: deltaBest,
        lapDeltaOptimal: Number((deltaBest + 0.19).toFixed(3)),
        lapDeltaSessionBest: Number((deltaBest + 0.42).toFixed(3)),
        incidents: 2,
        incidentLimit: 17,
        iRating: 2840,
        iRatingGain: 34,
        licenseLevel: 'A 3.94',
        licenseClass: 'A',
        safetyRating: 3.94,
        licenseColor: '#2563eb',
        speedKmh: Number(speedKmh.toFixed(1)),
        rpm,
        shiftRpm,
        redlineRpm,
        maxRpm,
        gear,
        throttle: Number(throttle.toFixed(4)),
        brake: Number(brake.toFixed(4)),
        clutch,
        steeringRad: Number(steeringRad.toFixed(4)),
        steeringMaxRad: 4.71,
        absActive,
        tcActive,
        brakeBias: 53.6,
        tcLevel: 4,
        tc2Level: 3,
        absLevel: 3,
        engineMap: 1,
        brakeMigration: 2.0,
        diffPreload: 4,
        arbFront: 3,
        arbRear: 2,
        latG: Number(latG.toFixed(3)),
        longG: Number(longG.toFixed(3)),
        vertG: 1.02,
        hasHybrid: true,
        batteryPct,
        ersDeployMode: 'Balanced',
        ersDeployPct: Number((48 + Math.cos(t * 0.4) * 30).toFixed(1)),
        p2pCount: 6,
        p2pActive: throttle > 0.9 && speedKmh > 230,
        drsStatus: speedKmh > 225 ? 'active' : speedKmh > 180 ? 'available' : 'inactive',
        fuelLevelL: Number(this.fuelLevelL.toFixed(2)),
        fuelMaxL: 90.0,
        fuelPct: Number(((this.fuelLevelL / 90) * 100).toFixed(1)),
        fuelUsePerLapL: fuelUsePerLap,
        fuelUseLastLapL: 3.26,
        fuelUseAvg5L: 3.27,
        fuelLapsRemain: Number(fuelLapsRemain.toFixed(2)),
        fuelToFinishL: Number(fuelToFinish.toFixed(2)),
        fuelToAddL: Number(fuelToAdd.toFixed(2)),
        fuelDeltaL: Number((this.fuelLevelL - fuelToFinish).toFixed(2)),
        pitWindowOpenLap: 11,
        pitWindowCloseLap: 15,
        pitStopsRemaining: fuelToAdd > 0.5 ? 1 : 0,
        onPitRoad: false,
        pitLimiterOn: false,
        pitSpeedLimitKmh: 80,
        pitStallDistPct: 0.985,
        pitStallDistMeters,
        pitServiceActive: false,
        pitFuelFillL: Number((fuelToAdd + fuelUsePerLap).toFixed(1)),
        pitChangeTyres: { fl: true, fr: true, rl: true, rr: true },
        pitOptRepairSec: 8.5,
        pitReqRepairSec: 0,
        damage: {
          front: 0.22,
          rear: 0.0,
          left: 0.08,
          right: 0.0,
          engine: 0.0,
          aero: 0.14,
        },
        tyres: {
          fl: { tempL: 88, tempM: 86, tempR: 92, wear: 81, pressureKpa: 168, coldPressureKpa: 152 },
          fr: { tempL: 84, tempM: 82, tempR: 81, wear: 84, pressureKpa: 166, coldPressureKpa: 152 },
          rl: { tempL: 82, tempM: 80, tempR: 83, wear: 86, pressureKpa: 164, coldPressureKpa: 150 },
          rr: { tempL: 79, tempM: 78, tempR: 77, wear: 88, pressureKpa: 163, coldPressureKpa: 150 },
          compound: 'M',
          stintLaps: playerLap,
        },
        carLeftRight,
        nearestAheadSec: aheadGaps.length ? Number(Math.min(...aheadGaps).toFixed(2)) : null,
        nearestBehindSec: behindGaps.length ? Number(Math.min(...behindGaps).toFixed(2)) : null,
        bottoming: {
          isBottoming,
          frontBottoming,
          rearBottoming,
          source: 'rideHeight',
          frontRideHeightMm,
          rearRideHeightMm,
          splitterRideHeightMm: frontRideHeightMm,
          cornersMm: {
            fl: frontRideHeightMm,
            fr: Number((frontRideHeightMm + 0.4).toFixed(1)),
            rl: rearRideHeightMm,
            rr: Number((rearRideHeightMm + 0.5).toFixed(1)),
          },
          shockDeflMm: {
            fl: Number((Math.max(0, 46 - frontRideHeightMm)).toFixed(1)),
            fr: Number((Math.max(0, 46 - frontRideHeightMm - 0.3)).toFixed(1)),
            rl: Number((Math.max(0, 62 - rearRideHeightMm)).toFixed(1)),
            rr: Number((Math.max(0, 62 - rearRideHeightMm - 0.4)).toFixed(1)),
          },
          onsetSpeedKmh: 236,
          frontOnsetSpeedKmh: 236,
          rearOnsetSpeedKmh: 259,
          lastBottomingSpeedKmh: isBottoming ? Number(speedKmh.toFixed(1)) : 244,
          maxSpeedObservedKmh: 274,
          eventCount: 7,
          severityPct: bottomingSeverityPct,
          recentEvents: [
            { speedKmh: 238, zone: 'front', minHeightMm: 1.4, lap: Math.max(1, playerLap - 2), lapDistPct: 0.24 },
            { speedKmh: 244, zone: 'front', minHeightMm: 0.9, lap: Math.max(1, playerLap - 1), lapDistPct: 0.72 },
            { speedKmh: 236, zone: 'front', minHeightMm: 1.9, lap: playerLap, lapDistPct: 0.23 },
          ],
        },
        yawRateRad,
        rakeMm,
        understeerDeg,
        shockVelMmS,
      },
      drivers: entries,
      relative,
      radarCars,
      lapHistory: this.lapHistory,
      rawValues: {
        brakeBias: { label: 'Brake Bias', value: 53.6, unit: '%' },
        tcLevel: { label: 'TC 1', value: 4, unit: '' },
        absLevel: { label: 'ABS', value: 3, unit: '' },
        brakeMigration: { label: 'Brake Mig', value: 2.0, unit: '' },
        diffPreload: { label: 'Diff Preload', value: 4, unit: '' },
        arbFront: { label: 'ARB Front', value: 3, unit: '' },
        arbRear: { label: 'ARB Rear', value: 2, unit: '' },
        oilTemp: { label: 'Oil Temp', value: 98.4, unit: '°C' },
        waterTemp: { label: 'Water Temp', value: 89.2, unit: '°C' },
        fuelPress: { label: 'Fuel Press', value: 3.48, unit: 'bar' },
        engineMap: { label: 'Eng Map', value: 1, unit: '' },
        rpm: { label: 'RPM', value: rpm, unit: '' },
        voltage: { label: 'Battery', value: 13.9, unit: 'V' },
      },
    };
  }
}
