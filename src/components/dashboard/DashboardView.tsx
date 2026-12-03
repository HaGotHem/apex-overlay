import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  CloudDownload,
  Eye,
  Radio,
  RotateCcw,
  Trophy,
  Upload,
} from 'lucide-react';
import { useDashboardData } from '../../hooks/useDashboardData';
import { LICENSE_CATEGORY_META, type LicenseCategory, type LicenseClass } from '../../types/dashboard';
import { ActivityCalendar } from './ActivityCalendar';
import { LicensesSection } from './LicensesSection';
import { RecentRacesSection } from './RecentRacesSection';

interface ScheduleRow {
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

const DEFAULT_WEEKLY_SCHEDULE: ScheduleRow[] = [
  {
    seriesId: 228,
    seriesName: 'GT Sprint Series (GT3)',
    category: 'sports_car',
    licenseMin: 'B',
    weekNum: 6,
    trackName: 'Circuit de Spa-Francorchamps',
    trackConfig: 'Grand Prix Pits',
    carClass: 'Open',
    raceLength: '40 min',
    fixedSetup: false,
    official: true,
  },
  {
    seriesId: 447,
    seriesName: 'IMSA iRacing Series',
    category: 'sports_car',
    licenseMin: 'A',
    weekNum: 6,
    trackName: 'Watkins Glen International',
    trackConfig: 'Boot',
    carClass: 'GTP / LMP2 / GT3',
    raceLength: '45 min',
    fixedSetup: false,
    official: true,
  },
  {
    seriesId: 431,
    seriesName: 'Porsche Cup Fixed',
    category: 'sports_car',
    licenseMin: 'C',
    weekNum: 6,
    trackName: 'Autodromo Nazionale Monza',
    trackConfig: 'Grand Prix',
    carClass: 'Fixed',
    raceLength: '25 min',
    fixedSetup: true,
    official: true,
  },
  {
    seriesId: 498,
    seriesName: 'FIA F4 Challenge Fixed',
    category: 'formula_car',
    licenseMin: 'D',
    weekNum: 6,
    trackName: 'Red Bull Ring',
    trackConfig: 'Grand Prix',
    carClass: 'Fixed',
    raceLength: '15 min',
    fixedSetup: true,
    official: true,
  },
  {
    seriesId: 530,
    seriesName: 'Super Formula Lights',
    category: 'formula_car',
    licenseMin: 'C',
    weekNum: 6,
    trackName: 'Silverstone Circuit',
    trackConfig: 'Grand Prix',
    carClass: 'Open',
    raceLength: '20 min',
    fixedSetup: false,
    official: true,
  },
  {
    seriesId: 191,
    seriesName: 'NASCAR Cup Series Fixed',
    category: 'oval',
    licenseMin: 'A',
    weekNum: 6,
    trackName: 'Daytona International Speedway',
    trackConfig: 'Oval',
    carClass: 'Fixed',
    raceLength: '35 tours',
    fixedSetup: true,
    official: true,
  },
];

interface DashboardViewProps {
  mode: 'auto' | 'demo';
  iracingConnected: boolean;
  onSwitchMode: (mode: 'auto' | 'demo') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  mode,
  iracingConnected,
  onSwitchMode,
}) => {
  const { data, isDemo, addRace, deleteRace, importFile, exportJson, resetLiveCareer } =
    useDashboardData(mode);
  const [selectedCategory, setSelectedCategory] = useState<LicenseCategory | 'all'>('all');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [showApiPanel, setShowApiPanel] = useState(false);
  const [apiAuthMode, setApiAuthMode] = useState<'credentials' | 'cookie'>('credentials');
  const [apiEmail, setApiEmail] = useState('');
  const [apiPassword, setApiPassword] = useState('');
  const [apiCookie, setApiCookie] = useState('');
  const [apiSyncing, setApiSyncing] = useState(false);
  const [apiStatus, setApiStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [weeklySchedule, setWeeklySchedule] = useState<ScheduleRow[]>(DEFAULT_WEEKLY_SCHEDULE);
  const [scheduleSynced, setScheduleSynced] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const summary = useMemo(() => {
    const totalRaces = data.races.length;
    const wins = data.races.filter((r) => r.finishPosition === 1).length;
    const podiums = data.races.filter((r) => r.finishPosition <= 3).length;
    const avgInc =
      totalRaces > 0
        ? (data.races.reduce((acc, r) => acc + r.incidents, 0) / totalRaces).toFixed(1)
        : '0.0';
    return { totalRaces, wins, podiums, avgInc };
  }, [data.races]);

  // Best Car / Track combos computed from career races
  const bestCombos = useMemo(() => {
    const map = new Map<
      string,
      {
        carName: string;
        trackName: string;
        races: number;
        wins: number;
        podiums: number;
        irNet: number;
        posSum: number;
        incSum: number;
      }
    >();
    const scoped =
      selectedCategory === 'all'
        ? data.races
        : data.races.filter((r) => r.category === selectedCategory);

    for (const r of scoped) {
      const key = `${r.carName}__${r.trackName}`;
      const cur = map.get(key) ?? {
        carName: r.carName,
        trackName: r.trackName,
        races: 0,
        wins: 0,
        podiums: 0,
        irNet: 0,
        posSum: 0,
        incSum: 0,
      };
      cur.races += 1;
      if (r.finishPosition === 1) cur.wins += 1;
      if (r.finishPosition <= 3) cur.podiums += 1;
      cur.irNet += r.iRatingDelta;
      cur.posSum += r.finishPosition;
      cur.incSum += r.incidents;
      map.set(key, cur);
    }

    return Array.from(map.values())
      .sort((a, b) => b.irNet - a.irNet || b.wins - a.wins)
      .slice(0, 6);
  }, [data.races, selectedCategory]);

  const filteredSchedule = useMemo(
    () =>
      selectedCategory === 'all'
        ? weeklySchedule
        : weeklySchedule.filter((s) => s.category === selectedCategory),
    [weeklySchedule, selectedCategory]
  );

  const handleQuickImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      await importFile(await f.text());
    } catch {
      // handled inside RecentRacesSection
    }
  };

  const handleSyncIRacingApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.apexAPI) {
      setApiStatus({ ok: false, text: 'La synchro API directe nécessite l’application Electron.' });
      return;
    }
    setApiSyncing(true);
    setApiStatus(null);
    const res = await window.apexAPI.syncIRacingApi(
      apiAuthMode === 'credentials'
        ? { email: apiEmail, password: apiPassword }
        : { cookieHeader: apiCookie }
    );
    setApiSyncing(false);
    setApiPassword(''); // never keep password in memory longer than needed

    if (res.ok) {
      if (res.schedule && res.schedule.length > 0) {
        setWeeklySchedule(res.schedule);
        setScheduleSynced(true);
      }
      setApiStatus({
        ok: true,
        text: `Synchronisé (${res.driverName ?? 'Pilote'}) : ${res.races.length} courses & ${res.schedule.length} séries de la semaine.`,
      });
    } else {
      setApiStatus({ ok: false, text: res.error || 'Échec de synchronisation API iRacing.' });
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#090a0d]">
      <div className="max-w-[1440px] mx-auto px-6 py-5 space-y-5">
        {/* Driver Header Card */}
        <div className="rounded-lg bg-[#111318] border border-white/[0.08] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-red-600/20 border border-red-500/40 flex items-center justify-center font-black text-red-400 text-sm shrink-0">
              {data.driverName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-base font-black text-white tracking-tight truncate">
                  {data.driverName}
                </h1>
                {data.custId && (
                  <span className="text-[11px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-white/[0.05]">
                    #{data.custId}
                  </span>
                )}
                {isDemo ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10.5px] font-semibold">
                    <Activity className="w-3 h-3" />
                    Données Démo
                  </span>
                ) : iracingConnected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10.5px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    Synchro auto iRacing active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-slate-400 text-[10.5px] font-semibold">
                    <Radio className="w-3 h-3" />
                    En attente de session iRacing
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-slate-400 mt-0.5">
                Suivi carrière automatique IRSDK + synchronisation officielle API iRacing (résultats, licences &amp; calendrier de la semaine).
              </p>
            </div>
          </div>

          {/* Career Global Counters + API Sync Toggle */}
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Courses</div>
              <div className="text-sm font-black font-mono text-white">{summary.totalRaces}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Victoires</div>
              <div className="text-sm font-black font-mono text-amber-300">{summary.wins}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Podiums</div>
              <div className="text-sm font-black font-mono text-emerald-300">{summary.podiums}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Inc / course</div>
              <div className="text-sm font-black font-mono text-slate-200">{summary.avgInc}x</div>
            </div>

            <button
              type="button"
              onClick={() => setShowApiPanel((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                showApiPanel
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-white/[0.05] hover:bg-white/10 border-white/15 text-slate-200'
              }`}
            >
              <CloudDownload className="w-3.5 h-3.5 text-cyan-400" />
              Synchro API iRacing
            </button>

            {isDemo ? (
              <button
                type="button"
                onClick={() => onSwitchMode('auto')}
                className="px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 transition-colors"
              >
                Passer en Live
              </button>
            ) : data.races.length > 0 ? (
              <button
                type="button"
                onClick={() => resetLiveCareer()}
                className="p-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-400 hover:text-white"
                title="Réinitialiser l’historique local"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Official iRacing Data API Sync Drawer */}
        {showApiPanel && (
          <form
            onSubmit={handleSyncIRacingApi}
            className="rounded-lg bg-[#11141c] border border-cyan-500/30 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Synchronisation API officielle iRacing (/data)
                </div>
                <p className="text-[11px] text-slate-400">
                  Vos identifiants transitent directement vers <code className="text-slate-300">members-ng.iracing.com</code> et ne sont jamais enregistrés sur disque.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded bg-black/40 border border-white/10 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setApiAuthMode('credentials')}
                  className={`px-2 py-1 rounded font-semibold ${
                    apiAuthMode === 'credentials' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400'
                  }`}
                >
                  Email + Mot de passe
                </button>
                <button
                  type="button"
                  onClick={() => setApiAuthMode('cookie')}
                  className={`px-2 py-1 rounded font-semibold ${
                    apiAuthMode === 'cookie' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400'
                  }`}
                >
                  Cookie de session (2FA)
                </button>
              </div>
            </div>

            {apiAuthMode === 'credentials' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <input
                  type="email"
                  required
                  value={apiEmail}
                  onChange={(e) => setApiEmail(e.target.value)}
                  placeholder="Email compte iRacing"
                  className="px-3 py-1.5 rounded-md bg-black/50 border border-white/15 text-xs text-white"
                />
                <input
                  type="password"
                  required
                  value={apiPassword}
                  onChange={(e) => setApiPassword(e.target.value)}
                  placeholder="Mot de passe iRacing"
                  className="px-3 py-1.5 rounded-md bg-black/50 border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={apiSyncing}
                  className="px-4 py-1.5 rounded-md bg-cyan-500/25 hover:bg-cyan-500/35 disabled:opacity-50 border border-cyan-400/50 text-cyan-200 text-xs font-bold"
                >
                  {apiSyncing ? 'Synchronisation...' : 'Importer Carrière & Calendrier'}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                <input
                  type="text"
                  required
                  value={apiCookie}
                  onChange={(e) => setApiCookie(e.target.value)}
                  placeholder="Collez le header Cookie (authtoken_members=...)"
                  className="flex-1 min-w-[260px] px-3 py-1.5 rounded-md bg-black/50 border border-white/15 text-xs font-mono text-white"
                />
                <button
                  type="submit"
                  disabled={apiSyncing}
                  className="px-4 py-1.5 rounded-md bg-cyan-500/25 hover:bg-cyan-500/35 disabled:opacity-50 border border-cyan-400/50 text-cyan-200 text-xs font-bold"
                >
                  {apiSyncing ? 'Synchronisation...' : 'Synchroniser via Cookie'}
                </button>
              </div>
            )}

            {apiStatus && (
              <div
                className={`text-xs font-semibold px-3 py-1.5 rounded border ${
                  apiStatus.ok
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                }`}
              >
                {apiStatus.text}
              </div>
            )}
          </form>
        )}

        {/* Empty Live Welcome Banner */}
        {!isDemo && data.races.length === 0 && (
          <div className="rounded-lg bg-[#111318] border border-dashed border-white/[0.15] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-300 space-y-0.5">
              <div className="font-bold text-white">Aucune course locale enregistrée pour le moment</div>
              <div className="text-slate-400">
                Lancez une course dans iRacing pour l’enregistrement automatique via IRSDK, synchronisez l’API iRacing ou importez un fichier CSV/JSON.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={importInputRef}
                type="file"
                accept=".json,.csv"
                onChange={handleQuickImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="px-3 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Importer CSV / JSON
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('demo')}
                className="px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-300 flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                Aperçu Démo
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Licenses */}
        <LicensesSection
          licenses={data.licenses}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        {/* Section 2: Yearly Activity Calendar */}
        <ActivityCalendar
          races={
            selectedCategory === 'all'
              ? data.races
              : data.races.filter((r) => r.category === selectedCategory)
          }
          selectedDayKey={selectedDayKey}
          onSelectDayKey={setSelectedDayKey}
        />

        {/* Section 2.5: Weekly Schedule + Best Car/Track Combos */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Weekly Series Schedule */}
          <div className="rounded-lg bg-[#111318] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                Calendrier de la semaine
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {scheduleSynced ? 'API Live iRacing' : 'Séries populaires (cliquez Synchro API pour MAJ)'}
              </span>
            </div>

            <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
              {filteredSchedule.map((item) => {
                const catMeta = LICENSE_CATEGORY_META[item.category];
                return (
                  <div
                    key={`${item.seriesId}-${item.seriesName}`}
                    className="rounded-lg bg-white/[0.025] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: catMeta.color }}
                        />
                        <span className="text-xs font-bold text-white truncate">
                          {item.seriesName}
                        </span>
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white/10 text-slate-300 shrink-0">
                          {item.licenseMin}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {item.trackName} · <span className="text-slate-500">{item.trackConfig}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <div className="text-[11px] font-bold text-cyan-300">W{item.weekNum} · {item.raceLength}</div>
                      <div className="text-[9.5px] text-slate-400">
                        {item.fixedSetup ? 'Fixed Setup' : 'Open Setup'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Best Car / Track Combos */}
          <div className="rounded-lg bg-[#111318] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                Meilleurs combos Voiture / Circuit
              </div>
              <span className="text-[10px] font-mono text-slate-500">Top gain iRating</span>
            </div>

            {bestCombos.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">
                Roulez quelques courses pour voir vos meilleurs combos.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                {bestCombos.map((c, idx) => (
                  <div
                    key={`${c.carName}-${c.trackName}`}
                    className="rounded-lg bg-white/[0.025] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        <span className="text-slate-500 font-mono mr-1.5">#{idx + 1}</span>
                        {c.trackName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{c.carName}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-right">
                      <div>
                        <div className="text-[11px] font-bold text-slate-200">
                          P{(c.posSum / c.races).toFixed(1)} moy
                        </div>
                        <div className="text-[9.5px] text-slate-500">
                          {c.races}C · {c.wins}V · {(c.incSum / c.races).toFixed(1)}x
                        </div>
                      </div>
                      <div
                        className={`text-xs font-black min-w-[52px] ${
                          c.irNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {c.irNet >= 0 ? '+' : ''}
                        {c.irNet} iR
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Recent Races */}
        <RecentRacesSection
          races={data.races}
          isDemo={isDemo}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          selectedDayKey={selectedDayKey}
          onClearDayKey={() => setSelectedDayKey(null)}
          onAddRace={addRace}
          onDeleteRace={deleteRace}
          onImportFile={importFile}
          onExportJson={exportJson}
        />
      </div>
    </div>
  );
};

export default DashboardView;
