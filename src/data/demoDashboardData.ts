import type {
  CareerDashboardData,
  LicenseCategory,
  LicenseProfile,
  RaceRecord,
} from '../types/dashboard';
import { toLocalDayKey } from '../utils/format';

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

interface TrackPreset {
  track: string;
  config?: string;
  baseLap: number;
  laps: number;
  series: string;
  cars: string[];
  className: string;
  classColor: string;
}

const CATEGORY_PRESETS: Record<LicenseCategory, TrackPreset[]> = {
  sports_car: [
    {
      track: 'Circuit de Spa-Francorchamps',
      config: 'Grand Prix Pits',
      baseLap: 137.42,
      laps: 20,
      series: 'GT Sprint Series by Simucube',
      cars: ['Porsche 911 GT3 R (992)', 'Ferrari 296 GT3', 'BMW M4 GT3'],
      className: 'GT3',
      classColor: '#22c55e',
    },
    {
      track: 'Autodromo Nazionale Monza',
      config: 'Grand Prix',
      baseLap: 106.85,
      laps: 24,
      series: 'IMSA iRacing Series',
      cars: ['Porsche 911 GT3 R (992)', 'Mercedes-AMG GT3 2020'],
      className: 'GT3',
      classColor: '#22c55e',
    },
    {
      track: 'Watkins Glen International',
      config: 'Boot',
      baseLap: 103.64,
      laps: 22,
      series: 'GT Endurance VRS Series',
      cars: ['Ferrari 296 GT3', 'McLaren 720S GT3 EVO'],
      className: 'GT3',
      classColor: '#22c55e',
    },
    {
      track: 'Nürburgring Grand-Prix-Strecke',
      config: 'BES/WEC',
      baseLap: 114.21,
      laps: 19,
      series: 'GT Sprint Series by Simucube',
      cars: ['Porsche 911 GT3 R (992)', 'Audi R8 LMS EVO II'],
      className: 'GT3',
      classColor: '#22c55e',
    },
    {
      track: 'Road Atlanta',
      config: 'Full Course',
      baseLap: 78.92,
      laps: 28,
      series: 'IMSA iRacing Series',
      cars: ['Porsche 963', 'Porsche 911 GT3 R (992)'],
      className: 'GTP',
      classColor: '#ef4444',
    },
    {
      track: 'Circuit de Barcelona-Catalunya',
      config: 'Historic',
      baseLap: 104.35,
      laps: 21,
      series: 'Falken Tyre Sports Car Challenge',
      cars: ['Porsche 718 Cayman GT4 RS', 'BMW M4 G82 GT4'],
      className: 'GT4',
      classColor: '#3b82f6',
    },
  ],
  formula_car: [
    {
      track: 'Silverstone Circuit',
      config: 'Grand Prix',
      baseLap: 111.18,
      laps: 18,
      series: 'Super Formula Lights Championship',
      cars: ['Super Formula Lights 324'],
      className: 'SFL',
      classColor: '#3b82f6',
    },
    {
      track: 'Suzuka International Racing Course',
      config: 'Grand Prix',
      baseLap: 112.9,
      laps: 17,
      series: 'FIA Formula 4 Challenge',
      cars: ['FIA F4'],
      className: 'F4',
      classColor: '#3b82f6',
    },
    {
      track: 'Autodromo Enzo e Dino Ferrari',
      config: 'Grand Prix',
      baseLap: 98.42,
      laps: 20,
      series: 'Super Formula Lights Championship',
      cars: ['Super Formula Lights 324'],
      className: 'SFL',
      classColor: '#3b82f6',
    },
    {
      track: 'Red Bull Ring',
      config: 'Grand Prix',
      baseLap: 84.15,
      laps: 22,
      series: 'Dallara F3 Championship',
      cars: ['Dallara F3'],
      className: 'F3',
      classColor: '#3b82f6',
    },
  ],
  oval: [
    {
      track: 'Charlotte Motor Speedway',
      config: 'Oval',
      baseLap: 29.45,
      laps: 45,
      series: 'NASCAR iRacing Class C Open',
      cars: ['NASCAR Craftsman Truck Ford F150'],
      className: 'Trucks',
      classColor: '#f59e0b',
    },
    {
      track: 'Daytona International Speedway',
      config: 'Oval',
      baseLap: 46.82,
      laps: 35,
      series: 'ARCA Menards Series',
      cars: ['ARCA Chevrolet Impala'],
      className: 'ARCA',
      classColor: '#f59e0b',
    },
  ],
  dirt_road: [
    {
      track: 'Brands Hatch Circuit',
      config: 'Rallycross',
      baseLap: 39.84,
      laps: 6,
      series: 'iRX Volkswagen Beetle Lite',
      cars: ['VW Beetle Lite'],
      className: 'iRX',
      classColor: '#a855f7',
    },
    {
      track: 'Daytona International Speedway',
      config: 'Rallycross Short',
      baseLap: 42.15,
      laps: 6,
      series: 'Rallycross Series',
      cars: ['Ford Fiesta RS WRC'],
      className: 'iRX',
      classColor: '#a855f7',
    },
  ],
  dirt_oval: [
    {
      track: 'Eldora Speedway',
      config: 'Dirt Oval',
      baseLap: 15.22,
      laps: 25,
      series: 'DIRTcar Street Stock Series',
      cars: ['Dirt Street Stock'],
      className: 'Dirt',
      classColor: '#ef4444',
    },
  ],
};

export function createDemoDashboardData(referenceDate: Date = new Date()): CareerDashboardData {
  const year = referenceDate.getFullYear();
  const rng = createSeededRng(20260412);

  // Build candidate race dates across the year up to today, favoring weekend clusters & a recent streak
  const jan1 = new Date(year, 0, 1, 14, 0, 0, 0);
  const todayEnd = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    22,
    0,
    0,
    0
  );
  const totalDays = Math.max(
    14,
    Math.floor((todayEnd.getTime() - jan1.getTime()) / 86_400_000)
  );

  const raceTimestamps: number[] = [];
  for (let d = 1; d < totalDays; d++) {
    const dt = new Date(jan1.getTime() + d * 86_400_000);
    const dow = dt.getDay();
    const isWeekend = dow === 0 || dow === 6 || dow === 5;
    const daysFromToday = totalDays - d;

    const prob = daysFromToday <= 10 ? 0.72 : isWeekend ? 0.56 : 0.22;
    if (rng() < prob) {
      const racesToday = daysFromToday <= 3 ? 2 : rng() < 0.34 ? 2 : 1;
      for (let k = 0; k < racesToday; k++) {
        const hour = 17 + k * 2 + Math.floor(rng() * 2);
        const min = Math.floor(rng() * 55);
        const ts = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), hour, min, 0, 0).getTime();
        if (ts <= referenceDate.getTime()) {
          raceTimestamps.push(ts);
        }
      }
    }
  }

  // Ensure exact ~86 historical races + 1 latest Spa race = 87 total
  while (raceTimestamps.length > 86) {
    const removeIdx = Math.floor(rng() * (raceTimestamps.length - 5));
    raceTimestamps.splice(removeIdx, 1);
  }
  while (raceTimestamps.length < 86) {
    const d = Math.max(1, Math.floor(rng() * totalDays));
    const dt = new Date(jan1.getTime() + d * 86_400_000);
    const ts = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 20, 15, 0, 0).getTime();
    if (ts <= referenceDate.getTime()) {
      raceTimestamps.push(ts);
    } else {
      break;
    }
  }

  raceTimestamps.sort((a, b) => a - b);

  // Category distribution matching 46 Sports Car, 21 Formula, 11 Oval, 6 Dirt Road, 3 Dirt Oval
  const pool: LicenseCategory[] = [];
  const pushCat = (cat: LicenseCategory, count: number) => {
    for (let i = 0; i < count; i++) pool.push(cat);
  };
  pushCat('sports_car', 45);
  pushCat('formula_car', 21);
  pushCat('oval', 11);
  pushCat('dirt_road', 6);
  pushCat('dirt_oval', 3);

  // Shuffle category pool deterministically
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const runningIR: Record<LicenseCategory, number> = {
    sports_car: 2240,
    formula_car: 1960,
    oval: 1620,
    dirt_road: 1380,
    dirt_oval: 1310,
  };
  const runningSR: Record<LicenseCategory, number> = {
    sports_car: 3.12,
    formula_car: 2.88,
    oval: 2.74,
    dirt_road: 2.95,
    dirt_oval: 2.52,
  };
  const irHistories: Record<LicenseCategory, number[]> = {
    sports_car: [2240],
    formula_car: [1960],
    oval: [1620],
    dirt_road: [1380],
    dirt_oval: [1310],
  };

  const races: RaceRecord[] = [];
  for (let i = 0; i < raceTimestamps.length; i++) {
    const ts = raceTimestamps[i];
    const cat = pool[i % pool.length];
    const presets = CATEGORY_PRESETS[cat];
    const preset = presets[Math.floor(rng() * presets.length)];
    const carName = preset.cars[Math.floor(rng() * preset.cars.length)];
    const totalClassCars = cat === 'sports_car' ? 18 : cat === 'formula_car' ? 20 : 14;
    const startPosition = Math.max(1, Math.min(totalClassCars, Math.round(2 + rng() * (totalClassCars - 3))));

    // Realistic slightly positive skill trajectory
    const perfRoll = rng();
    const finishPosition =
      perfRoll < 0.14
        ? 1
        : perfRoll < 0.36
        ? Math.max(2, Math.min(3, Math.round(2 + rng())))
        : Math.max(2, Math.min(totalClassCars, Math.round(startPosition + (rng() - 0.56) * 7)));

    const oldIR = runningIR[cat];
    const expectedPos = totalClassCars * 0.48;
    const rawDelta = Math.round((expectedPos - finishPosition) * 6.5 + (rng() - 0.45) * 14);
    const irDelta = Math.max(-78, Math.min(92, rawDelta));
    const newIR = Math.max(850, oldIR + irDelta);
    runningIR[cat] = newIR;
    irHistories[cat].push(newIR);

    const inc = finishPosition <= 3 ? Math.floor(rng() * 5) : Math.floor(rng() * 11);
    const oldSr = runningSR[cat];
    const srDelta = Number((((4 - inc) * 0.025) + (rng() - 0.48) * 0.04).toFixed(2));
    const newSr = Number(Math.max(1.2, Math.min(4.99, oldSr + srDelta)).toFixed(2));
    runningSR[cat] = newSr;

    const sessionBest = Number((preset.baseLap + (rng() - 0.5) * 0.45).toFixed(3));
    const gapToSessionBest =
      finishPosition === 1
        ? rng() < 0.55
          ? 0
          : Number((rng() * 0.28).toFixed(3))
        : Number((0.18 + (finishPosition / totalClassCars) * 1.65 + rng() * 0.45).toFixed(3));
    const bestLap = Number((sessionBest + gapToSessionBest).toFixed(3));

    const sof = Math.round(oldIR + (rng() - 0.35) * 420);

    races.push({
      id: `demo-race-${i + 1}`,
      subSessionId: 74820000 + i * 137,
      date: ts,
      dayKey: toLocalDayKey(ts),
      category: cat,
      seriesName: preset.series,
      trackName: preset.track,
      trackConfig: preset.config,
      carName,
      className: preset.className,
      classColor: preset.classColor,
      isOfficial: true,
      finishPosition,
      overallFinishPosition: cat === 'sports_car' && preset.className === 'GT3' ? finishPosition + 6 : finishPosition,
      startPosition,
      totalClassCars,
      totalCars: cat === 'sports_car' ? 28 : totalClassCars,
      lapsCompleted: preset.laps,
      sof,
      bestLapSec: bestLap,
      sessionBestLapSec: sessionBest,
      oldIRating: oldIR,
      newIRating: newIR,
      iRatingDelta: irDelta,
      iRatingVerified: true,
      oldSafetyRating: oldSr,
      newSafetyRating: newSr,
      srDelta,
      licenseClass:
        cat === 'sports_car'
          ? 'A'
          : cat === 'formula_car'
          ? 'B'
          : cat === 'oval'
          ? 'C'
          : cat === 'dirt_road'
          ? 'D'
          : 'R',
      incidents: inc,
      incidentLimit: 17,
      source: 'demo',
    });
  }

  // Latest headline race matching the Spa GT3 demo scenario
  const latestTs = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    Math.max(0, referenceDate.getHours() - 1),
    24,
    0,
    0
  ).getTime();

  const latestRace: RaceRecord = {
    id: 'demo-race-latest-spa',
    subSessionId: 74829105,
    date: latestTs,
    dayKey: toLocalDayKey(latestTs),
    category: 'sports_car',
    seriesName: 'GT Sprint Series by Simucube',
    trackName: 'Circuit de Spa-Francorchamps',
    trackConfig: 'Grand Prix Pits',
    carName: 'Porsche 911 GT3 R (992)',
    className: 'GT3',
    classColor: '#22c55e',
    isOfficial: true,
    finishPosition: 3,
    overallFinishPosition: 11,
    startPosition: 6,
    totalClassCars: 18,
    totalCars: 28,
    lapsCompleted: 20,
    sof: 2740,
    bestLapSec: 137.912,
    sessionBestLapSec: 137.42,
    oldIRating: 2806,
    newIRating: 2840,
    iRatingDelta: 34,
    iRatingVerified: true,
    oldSafetyRating: 3.81,
    newSafetyRating: 3.94,
    srDelta: 0.13,
    licenseClass: 'A',
    incidents: 2,
    incidentLimit: 17,
    source: 'demo',
  };

  races.push(latestRace);
  races.sort((a, b) => b.date - a.date);

  const countFor = (cat: LicenseCategory) => {
    const list = races.filter((r) => r.category === cat);
    return {
      racesCount: list.length,
      winsCount: list.filter((r) => r.finishPosition === 1).length,
      podiumsCount: list.filter((r) => r.finishPosition >= 1 && r.finishPosition <= 3).length,
    };
  };

  const scHist = [...irHistories.sports_car.slice(-11), 2806, 2840];
  const fcHist = [...irHistories.formula_car.slice(-11), 2293, 2315];
  const ovHist = [...irHistories.oval.slice(-11), 1754, 1740];
  const drHist = [...irHistories.dirt_road.slice(-11), 1491, 1510];
  const doHist = [...irHistories.dirt_oval.slice(-11), 1350];

  const licenses: Record<LicenseCategory, LicenseProfile> = {
    sports_car: {
      category: 'sports_car',
      licenseClass: 'A',
      safetyRating: 3.94,
      srDelta: 0.13,
      iRating: 2840,
      iRatingDelta: 34,
      iRatingHistory: scHist,
      ...countFor('sports_car'),
      updatedAt: latestTs,
    },
    formula_car: {
      category: 'formula_car',
      licenseClass: 'B',
      safetyRating: 3.42,
      srDelta: 0.08,
      iRating: 2315,
      iRatingDelta: 22,
      iRatingHistory: fcHist,
      ...countFor('formula_car'),
      updatedAt: latestTs - 86_400_000,
    },
    oval: {
      category: 'oval',
      licenseClass: 'C',
      safetyRating: 2.86,
      srDelta: -0.06,
      iRating: 1740,
      iRatingDelta: -14,
      iRatingHistory: ovHist,
      ...countFor('oval'),
      updatedAt: latestTs - 3 * 86_400_000,
    },
    dirt_road: {
      category: 'dirt_road',
      licenseClass: 'D',
      safetyRating: 3.18,
      srDelta: 0.11,
      iRating: 1510,
      iRatingDelta: 19,
      iRatingHistory: drHist,
      ...countFor('dirt_road'),
      updatedAt: latestTs - 6 * 86_400_000,
    },
    dirt_oval: {
      category: 'dirt_oval',
      licenseClass: 'R',
      safetyRating: 2.64,
      srDelta: 0.04,
      iRating: 1350,
      iRatingDelta: 0,
      iRatingHistory: doHist,
      ...countFor('dirt_oval'),
      updatedAt: latestTs - 14 * 86_400_000,
    },
  };

  return {
    version: 1,
    driverName: 'Thomas Mercier',
    custId: 482910,
    lastSyncedAt: latestTs,
    licenses,
    races,
  };
}
