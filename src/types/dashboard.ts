export type LicenseCategory = 'sports_car' | 'formula_car' | 'oval' | 'dirt_road' | 'dirt_oval';

export type LicenseClass = 'R' | 'D' | 'C' | 'B' | 'A' | 'P';

export interface LicenseProfile {
  category: LicenseCategory;
  licenseClass: LicenseClass;
  safetyRating: number;
  srDelta?: number;
  iRating: number;
  iRatingDelta?: number;
  iRatingHistory: number[];
  racesCount: number;
  winsCount: number;
  podiumsCount: number;
  updatedAt: number;
}

export interface RaceRecord {
  id: string;
  subSessionId?: number;
  date: number; // timestamp ms
  dayKey: string; // local YYYY-MM-DD
  category: LicenseCategory;
  seriesName: string;
  trackName: string;
  trackConfig?: string;
  carName: string;
  className?: string;
  classColor?: string;
  isOfficial: boolean;
  finishPosition: number;
  overallFinishPosition?: number;
  startPosition?: number;
  totalClassCars: number;
  totalCars?: number;
  lapsCompleted: number;
  sof: number;
  bestLapSec: number;
  sessionBestLapSec: number;
  oldIRating: number;
  newIRating: number;
  iRatingDelta: number;
  iRatingVerified?: boolean;
  oldSafetyRating?: number;
  newSafetyRating?: number;
  srDelta?: number;
  licenseClass?: LicenseClass;
  incidents: number;
  incidentLimit: number;
  source: 'iracing-live' | 'iracing-import' | 'manual' | 'demo';
}

export interface CareerDashboardData {
  version: number;
  driverName: string;
  custId?: number;
  lastSyncedAt?: number;
  licenses: Record<LicenseCategory, LicenseProfile>;
  races: RaceRecord[];
}

export const LICENSE_CATEGORY_ORDER: LicenseCategory[] = [
  'sports_car',
  'formula_car',
  'oval',
  'dirt_road',
  'dirt_oval',
];

export const LICENSE_CATEGORY_META: Record<
  LicenseCategory,
  {
    label: string;
    shortLabel: string;
    color: string;
    description: string;
  }
> = {
  sports_car: {
    label: 'Sports Car',
    shortLabel: 'GT / Proto',
    color: '#22c55e',
    description: 'GT3, GT4, GTE, LMP2, GTP & Touring',
  },
  formula_car: {
    label: 'Formula Car',
    shortLabel: 'Monoplace',
    color: '#3b82f6',
    description: 'F4, F3, Super Formula, IndyCar & Vee',
  },
  oval: {
    label: 'Oval',
    shortLabel: 'Oval',
    color: '#f59e0b',
    description: 'NASCAR, ARCA, Late Model & Indy Oval',
  },
  dirt_road: {
    label: 'Dirt Road',
    shortLabel: 'Rallycross',
    color: '#a855f7',
    description: 'Rallycross, Pro Trucks & Off-Road',
  },
  dirt_oval: {
    label: 'Dirt Oval',
    shortLabel: 'Dirt Oval',
    color: '#ef4444',
    description: 'Sprint Cars, Midgets & Dirt Late Model',
  },
};

export const LICENSE_CLASS_COLORS: Record<LicenseClass, string> = {
  R: '#dc2626',
  D: '#f97316',
  C: '#eab308',
  B: '#16a34a',
  A: '#2563eb',
  P: '#18181b',
};
