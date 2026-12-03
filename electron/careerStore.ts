import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import {
  LICENSE_CATEGORY_ORDER,
  type CareerDashboardData,
  type LicenseCategory,
  type LicenseClass,
  type LicenseProfile,
  type RaceRecord,
} from '../src/types/dashboard';
import type { DriverEntry, TelemetryState } from '../src/types/telemetry';
import { toLocalDayKey } from '../src/utils/format';

export function computeEloIRatingDelta(
  drivers: DriverEntry[],
  playerCarIdx: number,
  isOfficial: boolean
): number {
  if (!isOfficial) return 0;
  const player = drivers.find((d) => d.carIdx === playerCarIdx);
  if (!player) return 0;

  const classDrivers = drivers.filter(
    (d) => d.classId === player.classId && d.iRating > 0 && d.classPosition > 0
  );
  const n = classDrivers.length;
  if (n < 2 || player.iRating <= 0 || player.classPosition <= 0) return 0;

  const c = 1600 / Math.LN2;
  let expected = 0;
  for (const opp of classDrivers) {
    if (opp.carIdx === player.carIdx) continue;
    expected += 1 / (1 + Math.exp((opp.iRating - player.iRating) / c));
  }
  const actual = n - player.classPosition;
  return Math.round(((actual - expected) * 200) / n);
}

function createDefaultLicenseProfile(category: LicenseCategory): LicenseProfile {
  return {
    category,
    licenseClass: 'R',
    safetyRating: 2.5,
    srDelta: 0,
    iRating: 0,
    iRatingDelta: 0,
    iRatingHistory: [],
    racesCount: 0,
    winsCount: 0,
    podiumsCount: 0,
    updatedAt: 0,
  };
}

export function createEmptyCareerData(): CareerDashboardData {
  const licenses = {} as Record<LicenseCategory, LicenseProfile>;
  for (const cat of LICENSE_CATEGORY_ORDER) {
    licenses[cat] = createDefaultLicenseProfile(cat);
  }
  return {
    version: 1,
    driverName: 'Pilote iRacing',
    licenses,
    races: [],
  };
}

function parseLicenseFromTelemetry(state: TelemetryState): {
  licenseClass: LicenseClass;
  safetyRating: number;
} {
  if (state.player.licenseClass && typeof state.player.safetyRating === 'number') {
    return {
      licenseClass: state.player.licenseClass,
      safetyRating: Number(state.player.safetyRating.toFixed(2)),
    };
  }
  const str = (state.player.licenseLevel || 'R 2.50').trim();
  const m = str.match(/^([A-Za-z]+)\s*([0-9]+(?:\.[0-9]+)?)?/);
  let letter = (m?.[1] || 'R').toUpperCase();
  if (letter.startsWith('PRO')) letter = 'P';
  const validClass: LicenseClass =
    letter === 'P' || letter === 'A' || letter === 'B' || letter === 'C' || letter === 'D' || letter === 'R'
      ? letter
      : 'R';
  const srNum = m?.[2] ? Number(m[2]) : 2.5;
  return {
    licenseClass: validClass,
    safetyRating: Number.isFinite(srNum) ? Number(srNum.toFixed(2)) : 2.5,
  };
}

function normalizeCategory(raw?: string): LicenseCategory {
  if (
    raw === 'sports_car' ||
    raw === 'formula_car' ||
    raw === 'oval' ||
    raw === 'dirt_road' ||
    raw === 'dirt_oval'
  ) {
    return raw;
  }
  return 'sports_car';
}

export class CareerStore {
  private filePath: string;
  private data: CareerDashboardData;

  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'career-dashboard.json');
    this.data = this.load();
  }

  private load(): CareerDashboardData {
    const empty = createEmptyCareerData();
    try {
      if (!fs.existsSync(this.filePath)) {
        return empty;
      }
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as Partial<CareerDashboardData>;
      const merged: CareerDashboardData = {
        version: 1,
        driverName: raw.driverName || empty.driverName,
        custId: raw.custId,
        lastSyncedAt: raw.lastSyncedAt,
        licenses: { ...empty.licenses },
        races: Array.isArray(raw.races) ? raw.races : [],
      };
      for (const cat of LICENSE_CATEGORY_ORDER) {
        if (raw.licenses?.[cat]) {
          merged.licenses[cat] = {
            ...empty.licenses[cat],
            ...raw.licenses[cat],
            category: cat,
            iRatingHistory: Array.isArray(raw.licenses[cat].iRatingHistory)
              ? raw.licenses[cat].iRatingHistory.slice(-24)
              : [],
          };
        }
      }
      merged.races.sort((a, b) => b.date - a.date);
      return merged;
    } catch {
      return empty;
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[CareerStore] Save failed:', err);
    }
  }

  public getData(): CareerDashboardData {
    return this.data;
  }

  public updateDriverProfile(name: string, custId?: number): CareerDashboardData {
    const trimmed = name.trim();
    const changed =
      (trimmed && trimmed !== this.data.driverName) ||
      (custId && custId > 0 && custId !== this.data.custId);
    if (!changed) return this.data;

    this.data = {
      ...this.data,
      driverName: trimmed || this.data.driverName,
      custId: custId && custId > 0 ? custId : this.data.custId,
      lastSyncedAt: Date.now(),
    };
    this.save();
    return this.data;
  }

  public upsertLicense(category: LicenseCategory, patch: Partial<LicenseProfile>): CareerDashboardData {
    const cur = this.data.licenses[category] ?? createDefaultLicenseProfile(category);
    const nextHistory = [...cur.iRatingHistory];
    if (typeof patch.iRating === 'number' && patch.iRating > 0) {
      const last = nextHistory[nextHistory.length - 1];
      if (last !== patch.iRating) {
        nextHistory.push(patch.iRating);
        if (nextHistory.length > 24) nextHistory.shift();
      }
    }
    this.data = {
      ...this.data,
      lastSyncedAt: Date.now(),
      licenses: {
        ...this.data.licenses,
        [category]: {
          ...cur,
          ...patch,
          category,
          iRatingHistory: patch.iRatingHistory ?? nextHistory,
          updatedAt: Date.now(),
        },
      },
    };
    this.save();
    return this.data;
  }

  private recomputeCategoryStats(category: LicenseCategory): void {
    const catRaces = this.data.races.filter((r) => r.category === category);
    const cur = this.data.licenses[category] ?? createDefaultLicenseProfile(category);
    const winsCount = catRaces.filter((r) => r.finishPosition === 1).length;
    const podiumsCount = catRaces.filter((r) => r.finishPosition >= 1 && r.finishPosition <= 3).length;

    const latest = catRaces[0];
    const nextHistory = [...cur.iRatingHistory];
    if (latest && latest.newIRating > 0) {
      const last = nextHistory[nextHistory.length - 1];
      if (last !== latest.newIRating) {
        nextHistory.push(latest.newIRating);
        if (nextHistory.length > 24) nextHistory.shift();
      }
    }

    this.data.licenses[category] = {
      ...cur,
      racesCount: catRaces.length,
      winsCount,
      podiumsCount,
      iRating: latest && latest.newIRating > 0 ? latest.newIRating : cur.iRating,
      iRatingDelta: latest ? latest.iRatingDelta : cur.iRatingDelta,
      safetyRating: latest && latest.newSafetyRating ? latest.newSafetyRating : cur.safetyRating,
      srDelta: latest && latest.srDelta !== undefined ? latest.srDelta : cur.srDelta,
      licenseClass: latest?.licenseClass ?? cur.licenseClass,
      iRatingHistory: nextHistory.slice(-24),
      updatedAt: Date.now(),
    };
  }

  public recordRace(race: RaceRecord): CareerDashboardData {
    const dayKey = race.dayKey || toLocalDayKey(race.date);
    const clean: RaceRecord = { ...race, dayKey };

    const existingIdx = this.data.races.findIndex(
      (r) =>
        r.id === clean.id ||
        (clean.subSessionId && clean.subSessionId > 0 && r.subSessionId === clean.subSessionId)
    );

    const nextRaces = [...this.data.races];
    if (existingIdx >= 0) {
      nextRaces[existingIdx] = { ...nextRaces[existingIdx], ...clean };
    } else {
      nextRaces.push(clean);
    }
    nextRaces.sort((a, b) => b.date - a.date);

    this.data = {
      ...this.data,
      lastSyncedAt: Date.now(),
      races: nextRaces,
    };
    this.recomputeCategoryStats(clean.category);
    this.save();
    return this.data;
  }

  public deleteRace(id: string): CareerDashboardData {
    const target = this.data.races.find((r) => r.id === id);
    if (!target) return this.data;

    this.data = {
      ...this.data,
      lastSyncedAt: Date.now(),
      races: this.data.races.filter((r) => r.id !== id),
    };
    this.recomputeCategoryStats(target.category);
    this.save();
    return this.data;
  }

  public importRaces(
    races: RaceRecord[],
    licensesPatch?: Partial<Record<LicenseCategory, Partial<LicenseProfile>>>,
    driverInfo?: { driverName?: string; custId?: number }
  ): CareerDashboardData {
    if (driverInfo?.driverName || driverInfo?.custId) {
      this.data.driverName = driverInfo.driverName || this.data.driverName;
      this.data.custId = driverInfo.custId || this.data.custId;
    }

    const touchedCategories = new Set<LicenseCategory>();
    const mapByKey = new Map<string, RaceRecord>();

    for (const existing of this.data.races) {
      const key =
        existing.subSessionId && existing.subSessionId > 0
          ? `sub:${existing.subSessionId}`
          : `id:${existing.id}`;
      mapByKey.set(key, existing);
    }

    for (const incoming of races) {
      const key =
        incoming.subSessionId && incoming.subSessionId > 0
          ? `sub:${incoming.subSessionId}`
          : `id:${incoming.id}`;
      const prev = mapByKey.get(key);
      mapByKey.set(key, {
        ...(prev ?? {}),
        ...incoming,
        dayKey: incoming.dayKey || toLocalDayKey(incoming.date),
      });
      touchedCategories.add(incoming.category);
    }

    const nextRaces = Array.from(mapByKey.values()).sort((a, b) => b.date - a.date);
    this.data = {
      ...this.data,
      lastSyncedAt: Date.now(),
      races: nextRaces,
    };

    if (licensesPatch) {
      for (const cat of LICENSE_CATEGORY_ORDER) {
        if (licensesPatch[cat]) {
          this.data.licenses[cat] = {
            ...this.data.licenses[cat],
            ...licensesPatch[cat],
            category: cat,
            updatedAt: Date.now(),
          };
        }
      }
    }

    for (const cat of touchedCategories) {
      this.recomputeCategoryStats(cat);
    }
    this.save();
    return this.data;
  }

  public resetData(): CareerDashboardData {
    this.data = createEmptyCareerData();
    this.save();
    return this.data;
  }
}

interface ActiveRaceSnapshot {
  key: string;
  subSessionId: number;
  startedAt: number;
  category: LicenseCategory;
  trackName: string;
  trackConfig: string;
  carName: string;
  className: string;
  classColor: string;
  isOfficial: boolean;
  startPosition: number;
  finishPosition: number;
  overallFinishPosition: number;
  totalClassCars: number;
  totalCars: number;
  lapsCompleted: number;
  sof: number;
  bestLapSec: number;
  sessionBestLapSec: number;
  oldIRating: number;
  oldSafetyRating: number;
  licenseClass: LicenseClass;
  incidents: number;
  incidentLimit: number;
  estimatedIRatingDelta: number;
  finalized: boolean;
}

export class CareerTracker {
  private store: CareerStore;
  private onUpdated: (data: CareerDashboardData) => void;
  private activeRace: ActiveRaceSnapshot | null = null;
  private lastLicenseSyncAt = 0;
  private lastLicenseKey = '';

  constructor(store: CareerStore, onUpdated: (data: CareerDashboardData) => void) {
    this.store = store;
    this.onUpdated = onUpdated;
  }

  public ingest(state: TelemetryState): void {
    if (state.source !== 'iracing' || !state.connected) return;

    // 1. Update driver identity
    if (state.player.userName || state.player.userId) {
      const prevData = this.store.getData();
      if (
        (state.player.userName && state.player.userName !== prevData.driverName) ||
        (state.player.userId && state.player.userId !== prevData.custId)
      ) {
        const updated = this.store.updateDriverProfile(
          state.player.userName || prevData.driverName,
          state.player.userId
        );
        this.onUpdated(updated);
      }
    }

    const category = normalizeCategory(state.session.category);
    const { licenseClass, safetyRating } = parseLicenseFromTelemetry(state);
    const currentIR = state.player.iRating || 0;

    // 2. Sync active category license & reconcile any pending unverified race from the same category
    const licKey = `${category}:${licenseClass}:${safetyRating}:${currentIR}`;
    const now = Date.now();
    if (
      (currentIR > 0 || safetyRating > 0) &&
      (licKey !== this.lastLicenseKey || now - this.lastLicenseSyncAt > 15000)
    ) {
      this.lastLicenseKey = licKey;
      this.lastLicenseSyncAt = now;

      const curLic = this.store.getData().licenses[category];
      const srDelta =
        curLic && curLic.safetyRating > 0
          ? Number((safetyRating - curLic.safetyRating).toFixed(2))
          : curLic?.srDelta ?? 0;

      // Reconcile last unverified race in same category within 24h when new subSession has updated iRating
      const subId = state.session.subSessionId ?? 0;
      const pending = this.store.getData().races.find(
        (r) =>
          r.category === category &&
          r.iRatingVerified === false &&
          now - r.date < 86_400_000 &&
          (!subId || r.subSessionId !== subId) &&
          currentIR > 0 &&
          r.oldIRating > 0 &&
          currentIR !== r.oldIRating
      );

      if (pending) {
        const exactDelta = currentIR - pending.oldIRating;
        const exactSrDelta =
          pending.oldSafetyRating !== undefined
            ? Number((safetyRating - pending.oldSafetyRating).toFixed(2))
            : pending.srDelta;
        const reconciled = this.store.recordRace({
          ...pending,
          newIRating: currentIR,
          iRatingDelta: exactDelta,
          iRatingVerified: true,
          newSafetyRating: safetyRating,
          srDelta: exactSrDelta,
          licenseClass,
        });
        this.onUpdated(reconciled);
      } else {
        const updated = this.store.upsertLicense(category, {
          licenseClass,
          safetyRating,
          srDelta: srDelta !== 0 ? srDelta : curLic?.srDelta,
          iRating: currentIR > 0 ? currentIR : curLic?.iRating ?? 0,
        });
        this.onUpdated(updated);
      }
    }

    // 3. Track live Race session
    if (state.session.isReplay) return;
    const isRace = state.session.sessionType.toLowerCase().includes('race');
    const subId = state.session.subSessionId ?? 0;
    const sessionKey = `${subId}-${state.session.trackId}-${state.session.sessionType}`;

    if (this.activeRace && this.activeRace.key !== sessionKey) {
      this.flushActiveRace();
    }

    if (!isRace) return;

    if (!this.activeRace) {
      this.activeRace = {
        key: sessionKey,
        subSessionId: subId,
        startedAt: now,
        category,
        trackName: state.session.trackName,
        trackConfig: state.session.trackConfig || '',
        carName: state.player.carName,
        className: state.player.className,
        classColor: state.player.classColor,
        isOfficial: state.session.isOfficial !== false,
        startPosition: Math.max(1, state.player.classPosition || state.player.position || 1),
        finishPosition: Math.max(1, state.player.classPosition || state.player.position || 1),
        overallFinishPosition: Math.max(1, state.player.position || 1),
        totalClassCars: Math.max(1, state.player.totalClassCars || state.player.totalCars || 1),
        totalCars: Math.max(1, state.player.totalCars || 1),
        lapsCompleted: Math.max(0, state.player.lap - 1),
        sof: state.session.sof || currentIR || 0,
        bestLapSec: state.player.lapBestTime > 5 ? state.player.lapBestTime : 0,
        sessionBestLapSec:
          state.session.sessionBestLapTime && state.session.sessionBestLapTime > 5
            ? state.session.sessionBestLapTime
            : 0,
        oldIRating: currentIR,
        oldSafetyRating: safetyRating,
        licenseClass,
        incidents: state.player.incidents || 0,
        incidentLimit: state.player.incidentLimit || 17,
        estimatedIRatingDelta: 0,
        finalized: false,
      };
    }

    const snap = this.activeRace;
    snap.finishPosition = Math.max(1, state.player.classPosition || snap.finishPosition);
    snap.overallFinishPosition = Math.max(1, state.player.position || snap.overallFinishPosition);
    snap.totalClassCars = Math.max(1, state.player.totalClassCars || snap.totalClassCars);
    snap.totalCars = Math.max(1, state.player.totalCars || snap.totalCars);
    snap.lapsCompleted = Math.max(snap.lapsCompleted, Math.max(0, state.player.lap - 1));
    if (state.session.sof > 0) snap.sof = state.session.sof;
    if (state.player.lapBestTime > 5) {
      snap.bestLapSec =
        snap.bestLapSec > 0 ? Math.min(snap.bestLapSec, state.player.lapBestTime) : state.player.lapBestTime;
    }
    const sessBest = state.session.sessionBestLapTime ?? 0;
    if (sessBest > 5) {
      snap.sessionBestLapSec =
        snap.sessionBestLapSec > 0 ? Math.min(snap.sessionBestLapSec, sessBest) : sessBest;
    }
    snap.incidents = Math.max(snap.incidents, state.player.incidents || 0);
    snap.estimatedIRatingDelta =
      state.player.iRatingGain !== 0
        ? state.player.iRatingGain
        : computeEloIRatingDelta(state.drivers, state.player.carIdx, snap.isOfficial);

    const checkered =
      state.session.activeFlag === 'checkered' ||
      state.session.flags.includes('checkered') ||
      state.session.sessionState === '5' ||
      state.session.sessionState === '6';

    if (checkered && !snap.finalized && (snap.lapsCompleted >= 1 || snap.bestLapSec > 0)) {
      this.commitActiveRace();
    }
  }

  private commitActiveRace(): void {
    const snap = this.activeRace;
    if (!snap || snap.finalized) return;
    snap.finalized = true;

    const now = Date.now();
    const delta = snap.isOfficial ? snap.estimatedIRatingDelta : 0;
    const newIR = snap.oldIRating > 0 ? Math.max(1, snap.oldIRating + delta) : 0;
    const recordId =
      snap.subSessionId > 0 ? `ir-${snap.subSessionId}` : `ir-${snap.startedAt}`;

    const record: RaceRecord = {
      id: recordId,
      subSessionId: snap.subSessionId > 0 ? snap.subSessionId : undefined,
      date: now,
      dayKey: toLocalDayKey(now),
      category: snap.category,
      seriesName: `${snap.className || 'Official'} · ${snap.trackName}`,
      trackName: snap.trackName,
      trackConfig: snap.trackConfig || undefined,
      carName: snap.carName,
      className: snap.className,
      classColor: snap.classColor,
      isOfficial: snap.isOfficial,
      finishPosition: snap.finishPosition,
      overallFinishPosition: snap.overallFinishPosition,
      startPosition: snap.startPosition,
      totalClassCars: snap.totalClassCars,
      totalCars: snap.totalCars,
      lapsCompleted: Math.max(1, snap.lapsCompleted),
      sof: snap.sof,
      bestLapSec: Number((snap.bestLapSec || 0).toFixed(3)),
      sessionBestLapSec: Number((snap.sessionBestLapSec || snap.bestLapSec || 0).toFixed(3)),
      oldIRating: snap.oldIRating,
      newIRating: newIR,
      iRatingDelta: delta,
      iRatingVerified: false,
      oldSafetyRating: snap.oldSafetyRating,
      newSafetyRating: snap.oldSafetyRating,
      srDelta: 0,
      licenseClass: snap.licenseClass,
      incidents: snap.incidents,
      incidentLimit: snap.incidentLimit,
      source: 'iracing-live',
    };

    const updated = this.store.recordRace(record);
    this.onUpdated(updated);
  }

  public flushActiveRace(): void {
    const snap = this.activeRace;
    if (snap && !snap.finalized) {
      const elapsedSec = (Date.now() - snap.startedAt) / 1000;
      if (snap.lapsCompleted >= 1 || elapsedSec > 90) {
        this.commitActiveRace();
      }
    }
    this.activeRace = null;
  }
}
