import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  LICENSE_CATEGORY_META,
  LICENSE_CATEGORY_ORDER,
  type LicenseCategory,
  type RaceRecord,
} from '../../types/dashboard';
import { formatLapTime, toLocalDayKey } from '../../utils/format';

interface RecentRacesSectionProps {
  races: RaceRecord[];
  isDemo: boolean;
  selectedCategory: LicenseCategory | 'all';
  onSelectCategory: (cat: LicenseCategory | 'all') => void;
  selectedDayKey: string | null;
  onClearDayKey: () => void;
  onAddRace: (race: RaceRecord) => Promise<unknown>;
  onDeleteRace: (id: string) => Promise<unknown>;
  onImportFile: (content: string) => Promise<{ count: number }>;
  onExportJson: () => void;
}

function getFinishBadgeStyle(pos: number): string {
  if (pos === 1) return 'bg-amber-400 text-slate-950';
  if (pos === 2) return 'bg-slate-200 text-slate-950';
  if (pos === 3) return 'bg-orange-400 text-slate-950';
  return 'bg-white/[0.08] text-slate-100';
}

function getIncidentBadgeStyle(inc: number): string {
  if (inc === 0) return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  if (inc <= 3) return 'bg-white/[0.06] text-slate-200 border-white/[0.1]';
  if (inc <= 7) return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
}

export const RecentRacesSection: React.FC<RecentRacesSectionProps> = ({
  races,
  isDemo,
  selectedCategory,
  onSelectCategory,
  selectedDayKey,
  onClearDayKey,
  onAddRace,
  onDeleteRace,
  onImportFile,
  onExportJson,
}) => {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(15);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Manual add modal fields
  const [mCategory, setMCategory] = useState<LicenseCategory>('sports_car');
  const [mTrack, setMTrack] = useState('Circuit de Spa-Francorchamps');
  const [mCar, setMCar] = useState('Porsche 911 GT3 R (992)');
  const [mSeries, setMSeries] = useState('GT Sprint Series');
  const [mFinish, setMFinish] = useState(3);
  const [mTotal, setMTotal] = useState(20);
  const [mBestLap, setMBestLap] = useState('2:17.912');
  const [mSessBest, setMSessBest] = useState('2:17.420');
  const [mIrDelta, setMIrDelta] = useState(34);
  const [mIncidents, setMIncidents] = useState(2);

  const filteredRaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return races.filter((r) => {
      if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
      if (selectedDayKey && r.dayKey !== selectedDayKey) return false;
      if (!q) return true;
      return (
        r.trackName.toLowerCase().includes(q) ||
        r.carName.toLowerCase().includes(q) ||
        r.seriesName.toLowerCase().includes(q)
      );
    });
  }, [races, selectedCategory, selectedDayKey, search]);

  const visibleRaces = filteredRaces.slice(0, visibleCount);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      const res = await onImportFile(content);
      setImportFeedback({
        ok: true,
        msg: `${res.count} course${res.count > 1 ? 's' : ''} importée${res.count > 1 ? 's' : ''}.`,
      });
    } catch (err) {
      setImportFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Erreur lors de l’importation.',
      });
    }
    setTimeout(() => setImportFeedback(null), 4000);
  };

  const parseLapInput = (str: string): number => {
    const clean = str.trim();
    if (/^\d+:\d+(\.\d+)?$/.test(clean)) {
      const [m, s] = clean.split(':');
      return Number((Number(m) * 60 + Number(s)).toFixed(3));
    }
    const n = Number(clean);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const handleCreateManualRace = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    const best = parseLapInput(mBestLap);
    const sessBest = parseLapInput(mSessBest) || best;
    await onAddRace({
      id: `manual-${now}`,
      date: now,
      dayKey: toLocalDayKey(now),
      category: mCategory,
      seriesName: mSeries.trim() || 'Course iRacing',
      trackName: mTrack.trim() || 'Circuit iRacing',
      carName: mCar.trim() || 'Voiture iRacing',
      isOfficial: true,
      finishPosition: Math.max(1, Number(mFinish) || 1),
      totalClassCars: Math.max(1, Number(mTotal) || 20),
      lapsCompleted: 15,
      sof: 2000,
      bestLapSec: best,
      sessionBestLapSec: sessBest,
      oldIRating: 0,
      newIRating: 0,
      iRatingDelta: Number(mIrDelta) || 0,
      iRatingVerified: true,
      incidents: Math.max(0, Number(mIncidents) || 0),
      incidentLimit: 17,
      source: 'manual',
    });
    setShowAddModal(false);
  };

  return (
    <section className="rounded-lg bg-[#111318] border border-white/[0.08] overflow-hidden">
      {/* Header & Controls */}
      <div className="p-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded-md bg-red-600 text-white text-xs font-black flex items-center justify-center shrink-0">
            3
          </span>
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">
              Courses récentes ({filteredRaces.length})
            </h2>
            <p className="text-[11px] text-slate-400">
              Résultat, meilleur tour vs meilleur de la session, gain d’iRating et incidents
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter Pills */}
          <div className="flex items-center rounded-md bg-black/40 border border-white/[0.08] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-2 py-1 rounded font-semibold transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Toutes
            </button>
            {LICENSE_CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(selectedCategory === cat ? 'all' : cat)}
                className={`px-2 py-1 rounded font-semibold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-white/[0.12] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {LICENSE_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Circuit, voiture, série..."
              className="pl-8 pr-2.5 py-1.5 rounded-md bg-black/40 border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-white/25 w-44"
            />
          </div>

          {/* Selected Day Chip */}
          {selectedDayKey && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[11px]">
              {selectedDayKey}
              <button type="button" onClick={onClearDayKey} className="hover:text-white">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {/* Import / Add / Export Actions */}
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          {!isDemo && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-semibold text-slate-200 flex items-center gap-1.5"
                title="Importer historique CSV ou JSON iRacing (member_recent_races)"
              >
                <Upload className="w-3.5 h-3.5" />
                Importer CSV/JSON
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-semibold text-slate-200 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Course
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onExportJson}
            className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-semibold text-slate-200 flex items-center gap-1.5"
            title="Exporter le journal des courses en JSON"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter
          </button>
        </div>
      </div>

      {importFeedback && (
        <div
          className={`px-4 py-2 text-xs font-medium border-b border-white/[0.08] ${
            importFeedback.ok
              ? 'bg-emerald-500/10 text-emerald-300'
              : 'bg-rose-500/10 text-rose-300'
          }`}
        >
          {importFeedback.msg}
        </div>
      )}

      {/* Races Table */}
      {visibleRaces.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-500">
          Aucune course enregistrée pour ces critères.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-white/[0.08] bg-black/25 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3 w-[125px]">Résultat</th>
                <th className="py-2.5 px-3">Circuit &amp; Voiture</th>
                <th className="py-2.5 px-3 w-[220px]">Meilleur tour vs Session</th>
                <th className="py-2.5 px-3 w-[140px] text-right">Gain iRating</th>
                <th className="py-2.5 px-3 w-[105px] text-center">Incidents</th>
                <th className="py-2.5 pl-3 pr-4 w-[130px] text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {visibleRaces.map((r) => {
                const isExpanded = expandedId === r.id;
                const posGain =
                  r.startPosition && r.startPosition > 0
                    ? r.startPosition - r.finishPosition
                    : 0;
                const catMeta = LICENSE_CATEGORY_META[r.category];
                const hasBest = r.bestLapSec > 0 && r.sessionBestLapSec > 0;
                const lapGap = hasBest ? r.bestLapSec - r.sessionBestLapSec : 0;
                const isSessionBest = hasBest && lapGap <= 0.002;
                const paceRatio = hasBest
                  ? Math.max(0, Math.min(100, (1 - Math.max(0, lapGap) / 2.5) * 100))
                  : 0;

                const dtStr = new Date(r.date).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                });
                const tmStr = new Date(r.date).toLocaleTimeString('fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <React.Fragment key={r.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : r.id)}
                      className="cursor-pointer hover:bg-white/[0.03] transition-colors"
                    >
                      {/* 1. Result */}
                      <td className="py-2.5 pl-4 pr-3 tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500">
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-xs font-black ${getFinishBadgeStyle(
                              r.finishPosition
                            )}`}
                          >
                            P{r.finishPosition}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            /{r.totalClassCars}
                          </span>
                          {posGain !== 0 && (
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                posGain > 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {posGain > 0 ? `▲${posGain}` : `▼${Math.abs(posGain)}`}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 2. Circuit & Car */}
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white truncate max-w-[340px]">
                          {r.trackName}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 truncate max-w-[360px]">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: catMeta.color }}
                          />
                          <span className="truncate">{r.carName}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-500 truncate">{r.seriesName}</span>
                          {r.sof > 0 && (
                            <span className="ml-1 px-1.5 py-[1px] rounded bg-white/[0.06] text-[9.5px] font-mono text-slate-300 shrink-0">
                              SOF {(r.sof / 1000).toFixed(1)}k
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 3. Best Lap vs Session Best */}
                      <td className="py-2.5 px-3 tabular-nums">
                        {r.bestLapSec > 0 ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 font-mono">
                              <span className="font-bold text-white">
                                {formatLapTime(r.bestLapSec)}
                              </span>
                              {hasBest &&
                                (isSessionBest ? (
                                  <span className="px-1.5 py-[1px] rounded bg-purple-500/20 border border-purple-400/40 text-purple-300 text-[9.5px] font-extrabold">
                                    ★ SESSION
                                  </span>
                                ) : (
                                  <span className="text-[10.5px] text-slate-400">
                                    +{lapGap.toFixed(3)}s
                                  </span>
                                ))}
                            </div>
                            {hasBest && (
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono text-slate-500">
                                  Sess {formatLapTime(r.sessionBestLapSec)}
                                </span>
                                <div className="flex-1 h-1 rounded-full bg-white/[0.06] overflow-hidden max-w-[68px]">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${paceRatio}%`,
                                      backgroundColor: isSessionBest
                                        ? '#c084fc'
                                        : lapGap < 0.6
                                        ? '#22c55e'
                                        : '#f59e0b',
                                    }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono text-slate-500">--:--.---</span>
                        )}
                      </td>

                      {/* 4. iRating Delta */}
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        <div className="flex items-center justify-end gap-1 font-mono">
                          {r.iRatingVerified === false && (
                            <span
                              className="text-[9px] px-1 rounded bg-white/[0.06] text-slate-400"
                              title="Estimation Elo en attente de réconciliation à la session suivante"
                            >
                              Est.
                            </span>
                          )}
                          <span
                            className={`text-sm font-black ${
                              r.iRatingDelta > 0
                                ? 'text-emerald-400'
                                : r.iRatingDelta < 0
                                ? 'text-rose-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {r.iRatingDelta > 0 ? `+${r.iRatingDelta}` : r.iRatingDelta}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                          {r.newIRating > 0 ? `${r.newIRating.toLocaleString('fr-FR')} iR` : '—'}
                          {r.srDelta !== undefined && r.srDelta !== 0
                            ? ` · ${r.srDelta > 0 ? '+' : ''}${r.srDelta.toFixed(2)} SR`
                            : ''}
                        </div>
                      </td>

                      {/* 5. Incidents */}
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded border font-mono text-[11px] font-bold ${getIncidentBadgeStyle(
                            r.incidents
                          )}`}
                        >
                          {r.incidents}x
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 ml-1">
                          /{r.incidentLimit || '∞'}
                        </span>
                      </td>

                      {/* 6. Date */}
                      <td className="py-2.5 pl-3 pr-4 text-right font-mono tabular-nums">
                        <div className="text-slate-200">{dtStr}</div>
                        <div className="text-[10px] text-slate-500">{tmStr}</div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-black/30">
                        <td colSpan={6} className="px-6 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono">
                            <div className="flex flex-wrap items-center gap-5 text-slate-300">
                              <span>
                                Départ → Arrivée :{' '}
                                <strong className="text-white">
                                  P{r.startPosition ?? '?'} → P{r.finishPosition}
                                </strong>
                                {r.overallFinishPosition
                                  ? ` (Général P${r.overallFinishPosition}/${r.totalCars ?? r.totalClassCars})`
                                  : ''}
                              </span>
                              <span>
                                Tours : <strong className="text-white">{r.lapsCompleted}</strong>
                              </span>
                              {r.oldIRating > 0 && (
                                <span>
                                  iRating :{' '}
                                  <strong className="text-white">
                                    {r.oldIRating} → {r.newIRating}
                                  </strong>
                                </span>
                              )}
                              {r.oldSafetyRating !== undefined && r.newSafetyRating !== undefined && (
                                <span>
                                  SR :{' '}
                                  <strong className="text-white">
                                    {r.oldSafetyRating.toFixed(2)} → {r.newSafetyRating.toFixed(2)}
                                  </strong>
                                </span>
                              )}
                              {r.subSessionId && (
                                <span className="text-slate-500">Sub #{r.subSessionId}</span>
                              )}
                              <span className="text-slate-500 uppercase">Source : {r.source}</span>
                            </div>

                            {!isDemo && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteRace(r.id);
                                }}
                                className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                Supprimer
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {filteredRaces.length > visibleCount && (
        <div className="p-3 border-t border-white/[0.06] flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 15)}
            className="px-4 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-slate-200"
          >
            Afficher plus ({filteredRaces.length - visibleCount} restantes)
          </button>
        </div>
      )}

      {/* Manual Race Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManualRace}
            className="w-full max-w-md rounded-xl bg-[#111318] border border-white/[0.12] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Ajouter une course manuellement</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="flex flex-col gap-1 col-span-2">
                <span className="text-slate-400">Catégorie</span>
                <select
                  value={mCategory}
                  onChange={(e) => setMCategory(e.target.value as LicenseCategory)}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                >
                  {LICENSE_CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#0b0e14]">
                      {LICENSE_CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 col-span-2">
                <span className="text-slate-400">Circuit</span>
                <input
                  type="text"
                  required
                  value={mTrack}
                  onChange={(e) => setMTrack(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Voiture</span>
                <input
                  type="text"
                  required
                  value={mCar}
                  onChange={(e) => setMCar(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Série</span>
                <input
                  type="text"
                  value={mSeries}
                  onChange={(e) => setMSeries(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Résultat (P)</span>
                <input
                  type="number"
                  min={1}
                  value={mFinish}
                  onChange={(e) => setMFinish(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Pilotes en classe</span>
                <input
                  type="number"
                  min={1}
                  value={mTotal}
                  onChange={(e) => setMTotal(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Votre meilleur tour</span>
                <input
                  type="text"
                  value={mBestLap}
                  onChange={(e) => setMBestLap(e.target.value)}
                  placeholder="2:17.912"
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Meilleur tour session</span>
                <input
                  type="text"
                  value={mSessBest}
                  onChange={(e) => setMSessBest(e.target.value)}
                  placeholder="2:17.420"
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Gain iRating</span>
                <input
                  type="number"
                  value={mIrDelta}
                  onChange={(e) => setMIrDelta(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-400">Incidents (x)</span>
                <input
                  type="number"
                  min={0}
                  value={mIncidents}
                  onChange={(e) => setMIncidents(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-black/50 border border-white/10 text-white font-mono"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 rounded-md bg-white/[0.06] text-xs font-semibold text-slate-300 hover:text-white"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-xs font-bold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
