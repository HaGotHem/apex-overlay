import type {
  CareerDashboardData,
  LicenseCategory,
  LicenseClass,
  LicenseProfile,
  RaceRecord,
} from '../types/dashboard';
import { toLocalDayKey } from './format';

export interface ParsedImportResult {
  races: RaceRecord[];
  licensesPatch?: Partial<Record<LicenseCategory, Partial<LicenseProfile>>>;
  driverInfo?: { driverName?: string; custId?: number };
}

function mapCategory(raw: unknown): LicenseCategory {
  const s = String(raw ?? '')
    .toLowerCase()
    .replace(/[_-\s]/g, '');
  if (s.includes('formulacar') || s === 'formula' || s === 'openwheel') return 'formula_car';
  if (s.includes('dirtroad')) return 'dirt_road';
  if (s.includes('dirtoval')) return 'dirt_oval';
  if (s === 'oval') return 'oval';
  return 'sports_car';
}

function mapLicenseClass(raw: unknown): LicenseClass | undefined {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return undefined;
  if (s.startsWith('PRO') || s === 'P') return 'P';
  const ch = s.charAt(0);
  if (ch === 'A' || ch === 'B' || ch === 'C' || ch === 'D' || ch === 'R') return ch;
  return undefined;
}

function parseLapSeconds(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw <= 0) return 0;
    // iRacing Data API encodes lap times in 1/10000th of a second
    if (raw > 10000) return Number((raw / 10000).toFixed(3));
    return Number(raw.toFixed(3));
  }
  const s = String(raw ?? '').trim();
  if (!s) return 0;
  if (/^\d+:\d+(\.\d+)?$/.test(s)) {
    const [mStr, secStr] = s.split(':');
    return Number((Number(mStr) * 60 + Number(secStr)).toFixed(3));
  }
  const num = Number(s.replace(',', '.'));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num > 10000 ? Number((num / 10000).toFixed(3)) : Number(num.toFixed(3));
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvContent(text: string): ParsedImportResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('Fichier CSV vide ou sans lignes de courses.');
  }
  const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = parseCsvLine(lines[0], delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, '')
  );

  const idxOf = (...keys: string[]) => {
    for (const k of keys) {
      const idx = headers.indexOf(k);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const colSubId = idxOf('subsessionid', 'subsession');
  const colDate = idxOf('sessionstarttime', 'date', 'starttime', 'timestamp');
  const colTrack = idxOf('trackname', 'track', 'circuit');
  const colSeries = idxOf('seriesname', 'series', 'serie');
  const colCar = idxOf('carname', 'car', 'voiture');
  const colCat = idxOf('category', 'licensecategory', 'discipline');
  const colFinish = idxOf('finishposition', 'finishpos', 'pos', 'position', 'fin');
  const colStart = idxOf('startposition', 'startpos', 'start');
  const colTotal = idxOf('totalcars', 'fieldsize', 'cars', 'totalclasscars');
  const colLaps = idxOf('laps', 'lapscompleted');
  const colSof = idxOf('sof', 'strengthoffield');
  const colBest = idxOf('bestlap', 'bestlaptime', 'bestlapsec');
  const colSessionBest = idxOf('sessionbestlap', 'sessionbestlaptime', 'sessionbestlapsec');
  const colOldIr = idxOf('oldirating', 'oldir');
  const colNewIr = idxOf('newirating', 'newir', 'irating');
  const colDeltaIr = idxOf('iratingdelta', 'irdelta', 'irgain');
  const colInc = idxOf('incidents', 'inc');

  const races: RaceRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i], delimiter);
    if (cols.length < 3) continue;

    const get = (idx: number) => (idx >= 0 && idx < cols.length ? cols[idx] : '');
    const rawDate = get(colDate);
    const parsedTs = rawDate ? Date.parse(rawDate) : NaN;
    const date = Number.isFinite(parsedTs) ? parsedTs : Date.now() - i * 86_400_000;

    const subSessionId = Number(get(colSubId)) || undefined;
    const oldIR = Number(get(colOldIr)) || 0;
    const newIR = Number(get(colNewIr)) || 0;
    const explicitDelta = Number(get(colDeltaIr));
    const iRatingDelta = Number.isFinite(explicitDelta)
      ? explicitDelta
      : newIR > 0 && oldIR > 0
      ? newIR - oldIR
      : 0;

    const bestLapSec = parseLapSeconds(get(colBest));
    const sessionBestLapSec = parseLapSeconds(get(colSessionBest)) || bestLapSec;

    races.push({
      id: subSessionId ? `imp-${subSessionId}` : `imp-csv-${date}-${i}`,
      subSessionId,
      date,
      dayKey: toLocalDayKey(date),
      category: mapCategory(get(colCat)),
      seriesName: get(colSeries) || 'iRacing Official Series',
      trackName: get(colTrack) || 'Circuit iRacing',
      carName: get(colCar) || 'iRacing Car',
      isOfficial: true,
      finishPosition: Math.max(1, Number(get(colFinish)) || 1),
      startPosition: Number(get(colStart)) || undefined,
      totalClassCars: Math.max(1, Number(get(colTotal)) || 20),
      lapsCompleted: Math.max(1, Number(get(colLaps)) || 10),
      sof: Math.max(0, Number(get(colSof)) || 1800),
      bestLapSec,
      sessionBestLapSec,
      oldIRating: oldIR,
      newIRating: newIR || (oldIR > 0 ? oldIR + iRatingDelta : 0),
      iRatingDelta,
      iRatingVerified: true,
      incidents: Math.max(0, Number(get(colInc)) || 0),
      incidentLimit: 17,
      source: 'iracing-import',
    });
  }

  if (races.length === 0) {
    throw new Error('Aucune course valide détectée dans le fichier CSV.');
  }
  return { races };
}

export function parseIRacingImportFile(content: string): ParsedImportResult {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Le fichier importé est vide.');
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as Partial<CareerDashboardData> & {
      races?: Array<Record<string, unknown>>;
    };

    // 1. Native ApexOverlay export format
    if (!Array.isArray(parsed) && Array.isArray(parsed.races) && parsed.licenses) {
      return {
        races: (parsed.races as RaceRecord[]).map((r) => ({
          ...r,
          dayKey: r.dayKey || toLocalDayKey(r.date),
        })),
        licensesPatch: parsed.licenses,
        driverInfo: {
          driverName: parsed.driverName,
          custId: parsed.custId,
        },
      };
    }

    // 2. iRacing Data API member_recent_races JSON ({ races: [...] } or [...])
    const rawList: Array<Record<string, unknown>> = Array.isArray(parsed)
      ? (parsed as Array<Record<string, unknown>>)
      : Array.isArray(parsed.races)
      ? parsed.races
      : [];

    if (rawList.length === 0) {
      throw new Error('Aucune course trouvée dans le JSON.');
    }

    const races: RaceRecord[] = rawList.map((item, idx) => {
      const subId = Number(item.subsession_id ?? item.subSessionId ?? 0) || undefined;
      const trackObj =
        item.track && typeof item.track === 'object'
          ? (item.track as Record<string, unknown>)
          : undefined;
      const rawDate = item.session_start_time ?? item.date ?? item.start_time;
      const parsedTs =
        typeof rawDate === 'number'
          ? rawDate
          : rawDate
          ? Date.parse(String(rawDate))
          : NaN;
      const date = Number.isFinite(parsedTs) ? parsedTs : Date.now() - idx * 86_400_000;

      const oldIR = Number(item.oldi_rating ?? item.oldIRating ?? 0);
      const newIR = Number(item.newi_rating ?? item.newIRating ?? 0);
      const iRatingDelta =
        item.iRatingDelta !== undefined
          ? Number(item.iRatingDelta)
          : newIR > 0 && oldIR > 0
          ? newIR - oldIR
          : 0;

      const oldSub = Number(item.old_sub_level ?? 0);
      const newSub = Number(item.new_sub_level ?? 0);
      const oldSR = oldSub > 0 ? Number((oldSub / 100).toFixed(2)) : undefined;
      const newSR = newSub > 0 ? Number((newSub / 100).toFixed(2)) : undefined;
      const srDelta =
        oldSR !== undefined && newSR !== undefined
          ? Number((newSR - oldSR).toFixed(2))
          : undefined;

      const bestLapSec = parseLapSeconds(item.best_lap_time ?? item.bestLapSec);
      const sessionBestLapSec =
        parseLapSeconds(item.session_best_lap_time ?? item.sessionBestLapSec) || bestLapSec;

      const finishRaw = Number(item.finish_position_in_class ?? item.finish_position ?? item.finishPosition ?? 1);
      const startRaw = Number(item.start_position_in_class ?? item.start_position ?? item.startPosition ?? 0);

      return {
        id: subId ? `ir-${subId}` : `imp-json-${date}-${idx}`,
        subSessionId: subId,
        date,
        dayKey: toLocalDayKey(date),
        category: mapCategory(item.license_category ?? item.category),
        seriesName: String(item.series_name ?? item.seriesName ?? 'iRacing Official Series'),
        trackName: String(trackObj?.track_name ?? item.track_name ?? item.trackName ?? 'Circuit iRacing'),
        trackConfig: trackObj?.config_name ? String(trackObj.config_name) : undefined,
        carName: String(item.car_name ?? item.carName ?? 'iRacing Car'),
        className: item.car_class_name ? String(item.car_class_name) : undefined,
        isOfficial: item.official_session !== false,
        finishPosition: Math.max(1, finishRaw),
        overallFinishPosition: item.finish_position ? Number(item.finish_position) : undefined,
        startPosition: startRaw > 0 ? startRaw : undefined,
        totalClassCars: Math.max(1, Number(item.num_drivers ?? item.totalClassCars ?? 20)),
        lapsCompleted: Math.max(1, Number(item.laps ?? item.lapsCompleted ?? 10)),
        sof: Math.max(0, Number(item.strength_of_field ?? item.sof ?? 1800)),
        bestLapSec,
        sessionBestLapSec,
        oldIRating: oldIR,
        newIRating: newIR,
        iRatingDelta,
        iRatingVerified: true,
        oldSafetyRating: oldSR,
        newSafetyRating: newSR,
        srDelta,
        licenseClass: mapLicenseClass(item.license_level ?? item.licenseClass),
        incidents: Math.max(0, Number(item.incidents ?? 0)),
        incidentLimit: Number(item.incident_limit ?? item.incidentLimit ?? 17),
        source: 'iracing-import',
      };
    });

    return { races };
  }

  return parseCsvContent(trimmed);
}
