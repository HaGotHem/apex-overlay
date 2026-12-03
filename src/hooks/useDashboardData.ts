import { useCallback, useEffect, useMemo, useState } from 'react';
import { createDemoDashboardData } from '../data/demoDashboardData';
import {
  LICENSE_CATEGORY_ORDER,
  type CareerDashboardData,
  type LicenseCategory,
  type LicenseProfile,
  type RaceRecord,
} from '../types/dashboard';
import { toLocalDayKey } from '../utils/format';
import { parseIRacingImportFile } from '../utils/iracingImport';

const STORAGE_KEY = 'apex-overlay-career-dashboard-v1';

function createEmptyLocalCareer(): CareerDashboardData {
  const licenses = {} as Record<LicenseCategory, LicenseProfile>;
  for (const cat of LICENSE_CATEGORY_ORDER) {
    licenses[cat] = {
      category: cat,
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
  return {
    version: 1,
    driverName: 'Pilote iRacing',
    licenses,
    races: [],
  };
}

function readLocalFallback(): CareerDashboardData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyLocalCareer();
    return JSON.parse(raw) as CareerDashboardData;
  } catch {
    return createEmptyLocalCareer();
  }
}

function writeLocalFallback(data: CareerDashboardData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function useDashboardData(mode: 'auto' | 'demo') {
  const demoData = useMemo(() => createDemoDashboardData(), []);
  const [liveData, setLiveData] = useState<CareerDashboardData>(() => readLocalFallback());

  useEffect(() => {
    const api = window.apexAPI;
    if (!api) return;
    api.getDashboardData().then(setLiveData).catch(() => {});
    const unsub = api.onDashboardUpdated(setLiveData);
    return unsub;
  }, []);

  const data = mode === 'demo' ? demoData : liveData;

  const addRace = useCallback(async (race: RaceRecord) => {
    const clean: RaceRecord = {
      ...race,
      dayKey: race.dayKey || toLocalDayKey(race.date),
    };
    if (window.apexAPI) {
      const updated = await window.apexAPI.addDashboardRace(clean);
      setLiveData(updated);
      return updated;
    }
    setLiveData((prev) => {
      const races = [clean, ...prev.races.filter((r) => r.id !== clean.id)].sort(
        (a, b) => b.date - a.date
      );
      const catRaces = races.filter((r) => r.category === clean.category);
      const curLic = prev.licenses[clean.category];
      const next: CareerDashboardData = {
        ...prev,
        lastSyncedAt: Date.now(),
        races,
        licenses: {
          ...prev.licenses,
          [clean.category]: {
            ...curLic,
            racesCount: catRaces.length,
            winsCount: catRaces.filter((r) => r.finishPosition === 1).length,
            podiumsCount: catRaces.filter(
              (r) => r.finishPosition >= 1 && r.finishPosition <= 3
            ).length,
            iRating: clean.newIRating > 0 ? clean.newIRating : curLic.iRating,
            iRatingDelta: clean.iRatingDelta,
            updatedAt: Date.now(),
          },
        },
      };
      writeLocalFallback(next);
      return next;
    });
    return null;
  }, []);

  const deleteRace = useCallback(async (id: string) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.deleteDashboardRace(id);
      setLiveData(updated);
      return updated;
    }
    setLiveData((prev) => {
      const next: CareerDashboardData = {
        ...prev,
        lastSyncedAt: Date.now(),
        races: prev.races.filter((r) => r.id !== id),
      };
      writeLocalFallback(next);
      return next;
    });
    return null;
  }, []);

  const importFile = useCallback(async (content: string) => {
    const parsed = parseIRacingImportFile(content);
    if (window.apexAPI) {
      const updated = await window.apexAPI.importDashboardRaces(
        parsed.races,
        parsed.licensesPatch,
        parsed.driverInfo
      );
      setLiveData(updated);
      return { count: parsed.races.length, data: updated };
    }
    setLiveData((prev) => {
      const mergedMap = new Map<string, RaceRecord>();
      for (const r of prev.races) mergedMap.set(r.id, r);
      for (const r of parsed.races) mergedMap.set(r.id, r);
      const races = Array.from(mergedMap.values()).sort((a, b) => b.date - a.date);
      const next: CareerDashboardData = {
        ...prev,
        driverName: parsed.driverInfo?.driverName || prev.driverName,
        custId: parsed.driverInfo?.custId || prev.custId,
        lastSyncedAt: Date.now(),
        races,
      };
      writeLocalFallback(next);
      return next;
    });
    return { count: parsed.races.length };
  }, []);

  const resetLiveCareer = useCallback(async () => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.resetDashboardData();
      setLiveData(updated);
      return updated;
    }
    const empty = createEmptyLocalCareer();
    writeLocalFallback(empty);
    setLiveData(empty);
    return empty;
  }, []);

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-career-${toLocalDayKey(Date.now())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  return {
    data,
    isDemo: mode === 'demo',
    addRace,
    deleteRace,
    importFile,
    exportJson,
    resetLiveCareer,
  };
}
