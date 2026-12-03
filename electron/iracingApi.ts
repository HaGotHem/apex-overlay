import crypto from 'node:crypto';
import type { LicenseCategory, LicenseClass, LicenseProfile, RaceRecord } from '../src/types/dashboard';

export interface WeeklyScheduleEntry {
  seriesId: number;
  seriesName: string;
  category: LicenseCategory;
  licenseMin: LicenseClass;
  weekNum: number;
  trackName: string;
  trackConfig: string;
  carClass: string;
  raceLength: string;
  fixedSetup: boolean;
  official: boolean;
}

export interface IRacingApiSyncResult {
  ok: boolean;
  error?: string;
  driverName?: string;
  custId?: number;
  races: RaceRecord[];
  licensesPatch: Partial<Record<LicenseCategory, Partial<LicenseProfile>>>;
  schedule: WeeklyScheduleEntry[];
}

function encodeIRacingPassword(email: string, password: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(password + email.trim().toLowerCase(), 'utf8')
    .digest('base64');
  return hash;
}

function mapCategoryId(idOrName: unknown): LicenseCategory {
  if (typeof idOrName === 'number') {
    if (idOrName === 1) return 'oval';
    if (idOrName === 3) return 'dirt_oval';
    if (idOrName === 4) return 'dirt_road';
    if (idOrName === 6) return 'formula_car';
    return 'sports_car';
  }
  const s = String(idOrName ?? '').toLowerCase();
  if (s.includes('formula') || s.includes('open wheel')) return 'formula_car';
  if (s.includes('dirt_oval') || s.includes('dirt oval')) return 'dirt_oval';
  if (s.includes('dirt_road') || s.includes('dirt road')) return 'dirt_road';
  if (s.includes('oval')) return 'oval';
  return 'sports_car';
}

function mapLicenseLetter(groupNameOrLevel: unknown): LicenseClass {
  const s = String(groupNameOrLevel ?? '').toUpperCase();
  if (s.includes('PRO') || s.startsWith('P')) return 'P';
  if (s.startsWith('A') || s.includes('CLASS A')) return 'A';
  if (s.startsWith('B') || s.includes('CLASS B')) return 'B';
  if (s.startsWith('C') || s.includes('CLASS C')) return 'C';
  if (s.startsWith('D') || s.includes('CLASS D')) return 'D';
  return 'R';
}

function toDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function fetchIRacingDataEndpoint<T>(endpoint: string, cookieHeader: string): Promise<T | null> {
  const res = await fetch(`https://members-ng.iracing.com${endpoint}`, {
    headers: {
      Cookie: cookieHeader,
      Accept: 'application/json',
      'User-Agent': 'ApexOverlay/1.0',
    },
  });
  if (!res.ok) return null;
  const first = (await res.json()) as { link?: string } & T;
  if (first && typeof first.link === 'string') {
    const s3 = await fetch(first.link);
    if (!s3.ok) return null;
    return (await s3.json()) as T;
  }
  return first;
}

export async function syncWithIRacingApi(params: {
  email?: string;
  password?: string;
  cookieHeader?: string;
}): Promise<IRacingApiSyncResult> {
  try {
    let cookieHeader = (params.cookieHeader ?? '').trim();

    if (!cookieHeader) {
      const email = (params.email ?? '').trim();
      const password = params.password ?? '';
      if (!email || !password) {
        return {
          ok: false,
          error: 'Renseignez vos identifiants iRacing (ou un cookie de session) pour synchroniser.',
          races: [],
          licensesPatch: {},
          schedule: [],
        };
      }

      const authRes = await fetch('https://members-ng.iracing.com/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'ApexOverlay/1.0',
        },
        body: JSON.stringify({
          email,
          password: encodeIRacingPassword(email, password),
        }),
      });

      const rawSetCookies =
        typeof authRes.headers.getSetCookie === 'function'
          ? authRes.headers.getSetCookie()
          : [authRes.headers.get('set-cookie') ?? ''].filter(Boolean);

      cookieHeader = rawSetCookies
        .map((c) => c.split(';')[0]?.trim())
        .filter(Boolean)
        .join('; ');

      const authBody = (await authRes.json().catch(() => ({}))) as {
        authcode?: string | number;
        message?: string;
        verificationRequired?: boolean;
      };

      if (!authRes.ok || !cookieHeader || authBody.verificationRequired) {
        return {
          ok: false,
          error: authBody.verificationRequired
            ? 'Authentification 2FA / Legacy désactivée sur votre compte iRacing. Utilisez le mode Cookie de session ou l’import JSON.'
            : authBody.message || `Échec d’authentification iRacing (HTTP ${authRes.status}).`,
          races: [],
          licensesPatch: {},
          schedule: [],
        };
      }
    }

    // 1. Member info & licenses
    const info = await fetchIRacingDataEndpoint<{
      cust_id?: number;
      display_name?: string;
      licenses?: Record<
        string,
        {
          category_id?: number;
          category?: string;
          group_name?: string;
          safety_rating?: number;
          irating?: number;
        }
      >;
    }>('/data/member/info', cookieHeader);

    const licensesPatch: Partial<Record<LicenseCategory, Partial<LicenseProfile>>> = {};
    if (info?.licenses) {
      for (const lic of Object.values(info.licenses)) {
        const cat = mapCategoryId(lic.category_id ?? lic.category);
        licensesPatch[cat] = {
          licenseClass: mapLicenseLetter(lic.group_name),
          safetyRating: Number(lic.safety_rating ?? 2.5),
          iRating: Number(lic.irating ?? 1350),
          updatedAt: Date.now(),
        };
      }
    }

    // 2. Recent races
    const custParam = info?.cust_id ? `?cust_id=${info.cust_id}` : '';
    const recent = await fetchIRacingDataEndpoint<{
      races?: Array<{
        subsession_id?: number;
        session_start_time?: string;
        series_name?: string;
        track?: { track_name?: string; config_name?: string };
        car_name?: string;
        license_level?: number;
        finish_position?: number;
        finish_position_in_class?: number;
        start_position?: number;
        num_drivers?: number;
        laps?: number;
        strength_of_field?: number;
        old_irating?: number;
        new_irating?: number;
        old_sub_level?: number;
        new_sub_level?: number;
        incidents?: number;
        season_category_id?: number;
        category?: string;
      }>;
    }>(`/data/stats/member_recent_races${custParam}`, cookieHeader);

    const races: RaceRecord[] = (recent?.races ?? []).map((r, idx) => {
      const dateMs = r.session_start_time ? Date.parse(r.session_start_time) : Date.now() - idx * 3600_000;
      const oldIr = Number(r.old_irating ?? 1350);
      const newIr = Number(r.new_irating ?? oldIr);
      const oldSr = r.old_sub_level ? Number(r.old_sub_level) / 100 : undefined;
      const newSr = r.new_sub_level ? Number(r.new_sub_level) / 100 : undefined;
      const finishInClass = Number(r.finish_position_in_class ?? r.finish_position ?? 1) + 1;
      const overallFinish = Number(r.finish_position ?? 0) + 1;
      const total = Math.max(finishInClass, Number(r.num_drivers ?? 20));
      return {
        id: `irapi-${r.subsession_id ?? `${dateMs}-${idx}`}`,
        subSessionId: r.subsession_id,
        date: Number.isFinite(dateMs) ? dateMs : Date.now(),
        dayKey: toDayKey(Number.isFinite(dateMs) ? dateMs : Date.now()),
        category: mapCategoryId(r.season_category_id ?? r.category),
        seriesName: r.series_name || 'iRacing Official Series',
        trackName: r.track?.track_name || 'Circuit iRacing',
        trackConfig: r.track?.config_name || undefined,
        carName: r.car_name || 'Voiture iRacing',
        isOfficial: true,
        finishPosition: finishInClass,
        overallFinishPosition: overallFinish,
        startPosition: typeof r.start_position === 'number' ? r.start_position + 1 : undefined,
        totalClassCars: total,
        totalCars: total,
        lapsCompleted: Number(r.laps ?? 0),
        sof: Number(r.strength_of_field ?? 1500),
        bestLapSec: 0,
        sessionBestLapSec: 0,
        oldIRating: oldIr,
        newIRating: newIr,
        iRatingDelta: newIr - oldIr,
        iRatingVerified: true,
        oldSafetyRating: oldSr,
        newSafetyRating: newSr,
        srDelta: oldSr !== undefined && newSr !== undefined ? Number((newSr - oldSr).toFixed(2)) : undefined,
        incidents: Number(r.incidents ?? 0),
        incidentLimit: 17,
        source: 'iracing-import',
      };
    });

    // 3. Active season weekly schedule (top official series)
    const seasons = await fetchIRacingDataEndpoint<
      Array<{
        series_id?: number;
        season_name?: string;
        series_short_name?: string;
        race_week?: number;
        fixed_setup?: boolean;
        official?: boolean;
        license_group?: number;
        schedules?: Array<{
          race_week_num?: number;
          category_id?: number;
          category?: string;
          track?: { track_name?: string; config_name?: string };
          race_lap_limit?: number | null;
          race_time_limit?: number | null;
          car_restrictions?: Array<{ car_id?: number }>;
        }>;
      }>
    >('/data/series/seasons', cookieHeader);

    const licMap: Record<number, LicenseClass> = { 1: 'R', 2: 'D', 3: 'C', 4: 'B', 5: 'A', 6: 'P' };
    const schedule: WeeklyScheduleEntry[] = [];
    if (Array.isArray(seasons)) {
      for (const s of seasons.slice(0, 40)) {
        const week = Number(s.race_week ?? 0);
        const curWeek = s.schedules?.find((sc) => sc.race_week_num === week) ?? s.schedules?.[0];
        if (!curWeek?.track?.track_name) continue;
        const lengthLabel = curWeek.race_time_limit
          ? `${curWeek.race_time_limit} min`
          : curWeek.race_lap_limit
          ? `${curWeek.race_lap_limit} tours`
          : 'Sprint';
        schedule.push({
          seriesId: Number(s.series_id ?? 0),
          seriesName: s.series_short_name || s.season_name || 'Série iRacing',
          category: mapCategoryId(curWeek.category_id ?? curWeek.category),
          licenseMin: licMap[Number(s.license_group ?? 2)] ?? 'D',
          weekNum: week + 1,
          trackName: curWeek.track.track_name,
          trackConfig: curWeek.track.config_name || 'Grand Prix',
          carClass: s.fixed_setup ? 'Fixed' : 'Open',
          raceLength: lengthLabel,
          fixedSetup: Boolean(s.fixed_setup),
          official: s.official !== false,
        });
      }
    }

    return {
      ok: true,
      driverName: info?.display_name,
      custId: info?.cust_id,
      races,
      licensesPatch,
      schedule,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur réseau API iRacing',
      races: [],
      licensesPatch: {},
      schedule: [],
    };
  }
}
