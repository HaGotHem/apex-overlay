import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Pause,
  Play,
  Sliders,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import type { RecordedSession, RecordedSessionMeta } from '../../types/telemetrySession';
import { createDemoTelemetrySession } from '../../telemetry/demoSessionGenerator';
import { parseIbtFile } from '../../telemetry/ibtParser';
import { analyzeLapForSetup, type BalanceBucket } from '../../telemetry/setupAnalyzer';
import { formatLapTime } from '../../utils/format';
import { Telemetry3DViewport } from './Telemetry3DViewport';
import { TelemetryTracesPanel } from './TelemetryTracesPanel';

const PRIORITY_STYLE: Record<string, string> = {
  P1: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  P2: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  P3: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  P4: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  P5: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
};

const BalanceBar: React.FC<{ label: string; bucket: BalanceBucket }> = ({ label, bucket }) => (
  <div className="space-y-1 text-[10px] font-mono">
    <div className="flex justify-between">
      <span className="text-slate-300">{label}</span>
      <span className="text-slate-400">
        <strong className="text-sky-300">{bucket.understeerPct}% US</strong> ·{' '}
        <strong className="text-rose-400">{bucket.oversteerPct}% OS</strong>
      </span>
    </div>
    <div className="h-2 w-full rounded-full overflow-hidden flex bg-white/10">
      <div className="bg-sky-400" style={{ width: `${bucket.understeerPct}%` }} />
      <div className="bg-emerald-500/70" style={{ width: `${bucket.neutralPct}%` }} />
      <div className="bg-red-500" style={{ width: `${bucket.oversteerPct}%` }} />
    </div>
  </div>
);

export const TelemetryStudio: React.FC = () => {
  const demoSession = useMemo(() => createDemoTelemetrySession(), []);
  const [savedMetas, setSavedMetas] = useState<RecordedSessionMeta[]>([]);
  const [liveSession, setLiveSession] = useState<RecordedSession | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string>(demoSession.id);
  const [activeSession, setActiveSession] = useState<RecordedSession>(demoSession);
  const [selectedLapNum, setSelectedLapNum] = useState<number>(
    demoSession.laps[demoSession.laps.length - 1]?.lapNumber ?? 1
  );
  const [compareMode, setCompareMode] = useState<'best' | 'custom' | 'none'>('best');
  const [compareSessionId, setCompareSessionId] = useState<string>(demoSession.id);
  const [compareSession, setCompareSession] = useState<RecordedSession | null>(null);
  const [compareLapNum, setCompareLapNum] = useState<number>(1);
  const [importNotice, setImportNotice] = useState<string>('');
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [thresholdMm, setThresholdMm] = useState<number>(2.5);
  const [cursorIndex, setCursorIndex] = useState<number>(72); // Eau Rouge / Kemmel start for informative initial view
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [engineerTab, setEngineerTab] = useState<'setup' | 'corners' | 'tyres'>('setup');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshSessionList = async () => {
    if (!window.apexAPI) return;
    try {
      const [metas, live] = await Promise.all([
        window.apexAPI.listSessions(),
        window.apexAPI.getLiveSession(),
      ]);
      setSavedMetas(metas);
      setLiveSession(live);
    } catch {
      // ignore outside Electron
    }
  };

  useEffect(() => {
    refreshSessionList();
  }, []);

  // Load selected session
  useEffect(() => {
    if (selectedSessionId === demoSession.id) {
      setActiveSession(demoSession);
      setSelectedLapNum(demoSession.laps[demoSession.laps.length - 1]?.lapNumber ?? 1);
      setCursorIndex(92); // Kemmel aero / bottoming area
      return;
    }
    if (liveSession && selectedSessionId === liveSession.id) {
      setActiveSession(liveSession);
      const lastLap = liveSession.laps[liveSession.laps.length - 1];
      if (lastLap) setSelectedLapNum(lastLap.lapNumber);
      setCursorIndex(0);
      return;
    }
    if (window.apexAPI) {
      window.apexAPI.loadSession(selectedSessionId).then((loaded) => {
        if (loaded && loaded.laps.length > 0) {
          setActiveSession(loaded);
          setSelectedLapNum(loaded.laps[0].lapNumber);
          setCursorIndex(0);
        }
      });
    }
  }, [selectedSessionId, demoSession, liveSession]);

  const activeLap = useMemo(() => {
    return (
      activeSession.laps.find((l) => l.lapNumber === selectedLapNum) ??
      activeSession.laps[0]
    );
  }, [activeSession, selectedLapNum]);

  const bestLap = useMemo(() => {
    const valid = activeSession.laps.filter((l) => l.valid && l.lapTimeSec > 10);
    if (valid.length === 0) return null;
    return valid.reduce((best, cur) => (cur.lapTimeSec < best.lapTimeSec ? cur : best), valid[0]);
  }, [activeSession]);

  // Load secondary comparison session when custom compare mode is active
  useEffect(() => {
    if (compareMode !== 'custom') return;
    if (compareSessionId === activeSession.id) {
      setCompareSession(activeSession);
      return;
    }
    if (compareSessionId === demoSession.id) {
      setCompareSession(demoSession);
      return;
    }
    if (liveSession && compareSessionId === liveSession.id) {
      setCompareSession(liveSession);
      return;
    }
    if (window.apexAPI) {
      window.apexAPI.loadSession(compareSessionId).then((loaded) => {
        if (loaded && loaded.laps.length > 0) {
          setCompareSession(loaded);
          setCompareLapNum(loaded.laps[0].lapNumber);
        }
      });
    }
  }, [compareMode, compareSessionId, activeSession, demoSession, liveSession]);

  const refLap = useMemo(() => {
    if (compareMode === 'none') return null;
    if (compareMode === 'custom' && compareSession) {
      return (
        compareSession.laps.find((l) => l.lapNumber === compareLapNum) ??
        compareSession.laps[0] ??
        null
      );
    }
    return bestLap && activeLap && bestLap.lapNumber !== activeLap.lapNumber ? bestLap : null;
  }, [compareMode, compareSession, compareLapNum, bestLap, activeLap]);

  const analysis = useMemo(
    () => analyzeLapForSetup(activeLap, activeSession.trackName, thresholdMm),
    [activeLap, activeSession.trackName, thresholdMm]
  );

  // Playback loop
  useEffect(() => {
    if (!isPlaying || !activeLap) return;
    const timer = window.setInterval(() => {
      setCursorIndex((idx) => (idx + 2) % Math.max(1, activeLap.samples.length));
    }, 45);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeLap]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeSession, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSession.id}-telemetry.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const processImportedFile = async (file: File) => {
    try {
      let parsed: RecordedSession;
      if (file.name.toLowerCase().endsWith('.ibt')) {
        const buf = await file.arrayBuffer();
        parsed = parseIbtFile(buf, file.name);
        setImportNotice(`Fichier .ibt importé : ${parsed.trackName} (${parsed.laps.length} tours)`);
      } else {
        const text = await file.text();
        parsed = JSON.parse(text) as RecordedSession;
        if (!parsed || !Array.isArray(parsed.laps) || parsed.laps.length === 0) {
          throw new Error('JSON sans tours valides.');
        }
        if (!parsed.id) parsed.id = `import-${Date.now()}`;
        setImportNotice(`Session JSON importée : ${parsed.trackName} (${parsed.laps.length} tours)`);
      }
      if (window.apexAPI) {
        await window.apexAPI.saveSession(parsed);
        await refreshSessionList();
      }
      setActiveSession(parsed);
      setSelectedSessionId(parsed.id);
      setSelectedLapNum(parsed.laps[0].lapNumber);
      setCursorIndex(0);
      window.setTimeout(() => setImportNotice(''), 4500);
    } catch (err) {
      setImportNotice(
        `Erreur import : ${err instanceof Error ? err.message : 'Format non reconnu'}`
      );
      window.setTimeout(() => setImportNotice(''), 5000);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processImportedFile(file);
    e.target.value = '';
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processImportedFile(file);
  };

  const handleDeleteSession = async () => {
    if (selectedSessionId === demoSession.id || !window.apexAPI) return;
    await window.apexAPI.deleteSession(selectedSessionId);
    setSelectedSessionId(demoSession.id);
    refreshSessionList();
  };

  if (!activeLap) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">
        Aucun tour enregistré dans cette session.
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDropFile}
      className={`relative flex-1 min-h-0 flex flex-col bg-[#06080c] text-slate-100 overflow-hidden ${
        isDraggingFile ? 'ring-2 ring-inset ring-cyan-400' : ''
      }`}
    >
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-0 z-30 bg-cyan-950/60 backdrop-blur-sm flex items-center justify-center">
          <div className="px-6 py-4 rounded-xl bg-[#0b0e14] border-2 border-dashed border-cyan-400 text-center">
            <div className="text-sm font-black text-cyan-300">
              Déposez votre fichier iRacing .ibt ou .json
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Import natif binaire 60 Hz &amp; comparaison de tours instantanée
            </div>
          </div>
        </div>
      )}

      {importNotice && (
        <div className="px-3 py-1 bg-cyan-500/15 border-b border-cyan-500/30 text-[11px] font-semibold text-cyan-200 flex items-center justify-between shrink-0">
          <span>{importNotice}</span>
        </div>
      )}

      {/* Studio Top Bar */}
      <div className="px-3 py-2 border-b border-white/10 bg-[#0a0d13] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 flex-nowrap min-w-0">
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="max-w-[270px] truncate px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs font-semibold text-white"
          >
            <option value={demoSession.id} className="bg-[#0b0e14]">
              [Démo] {demoSession.trackName} · {demoSession.carName} (3 tours)
            </option>
            {liveSession && (
              <option value={liveSession.id} className="bg-[#0b0e14]">
                [Session Live] {liveSession.trackName} ({liveSession.laps.length}T)
              </option>
            )}
            {savedMetas.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#0b0e14]">
                {m.trackName} · {m.carName} ({m.lapCount}T · {formatLapTime(m.bestLapSec)})
              </option>
            ))}
          </select>

          {/* Lap Selector */}
          <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] border border-white/10 p-0.5">
            {activeSession.laps.map((l) => {
              const isBest = bestLap?.lapNumber === l.lapNumber;
              return (
                <button
                  key={l.lapNumber}
                  onClick={() => setSelectedLapNum(l.lapNumber)}
                  className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors ${
                    l.lapNumber === activeLap.lapNumber
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  T{l.lapNumber} {isBest ? '★' : ''} ({formatLapTime(l.lapTimeSec)})
                </button>
              );
            })}
          </div>

          {/* Side-by-side 2-Lap Comparison Selector */}
          <div className="flex items-center gap-1.5">
            <select
              value={compareMode}
              onChange={(e) => setCompareMode(e.target.value as 'best' | 'custom' | 'none')}
              className="px-2 py-1 rounded-lg bg-black/50 border border-white/15 text-[11px] font-semibold text-cyan-300"
              title="Mode de comparaison"
            >
              <option value="best" className="bg-[#0b0e14]">Réf : Meilleur tour</option>
              <option value="custom" className="bg-[#0b0e14]">Comparer 2 tours (A vs B)</option>
              <option value="none" className="bg-[#0b0e14]">Sans référence</option>
            </select>

            {compareMode === 'custom' && (
              <>
                <select
                  value={compareSessionId}
                  onChange={(e) => setCompareSessionId(e.target.value)}
                  className="max-w-[165px] truncate px-2 py-1 rounded-lg bg-black/50 border border-amber-500/30 text-[11px] text-amber-200"
                >
                  <option value={activeSession.id} className="bg-[#0b0e14]">
                    Même session
                  </option>
                  <option value={demoSession.id} className="bg-[#0b0e14]">
                    [Démo] {demoSession.trackName}
                  </option>
                  {savedMetas
                    .filter((m) => m.id !== activeSession.id)
                    .map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#0b0e14]">
                        {m.trackName} ({m.lapCount}T)
                      </option>
                    ))}
                </select>

                {compareSession && (
                  <select
                    value={compareLapNum}
                    onChange={(e) => setCompareLapNum(Number(e.target.value))}
                    className="px-2 py-1 rounded-lg bg-black/50 border border-amber-500/30 text-[11px] font-mono text-amber-300"
                  >
                    {compareSession.laps.map((l) => (
                      <option key={l.lapNumber} value={l.lapNumber} className="bg-[#0b0e14]">
                        B: T{l.lapNumber} ({formatLapTime(l.lapTimeSec)})
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Bottoming threshold */}
          <label className="flex items-center gap-1 text-xs font-mono bg-white/[0.04] border border-white/10 px-2 py-1 rounded-lg whitespace-nowrap">
            <span className="text-slate-400">Seuil:</span>
            <input
              type="number"
              min={0.5}
              max={8}
              step={0.5}
              value={thresholdMm}
              onChange={(e) => setThresholdMm(Number(e.target.value) || 2.5)}
              className="w-11 bg-black/40 border border-white/15 rounded px-1 text-center text-amber-300 font-bold"
            />
            <span className="text-slate-400">mm</span>
          </label>

          {/* Playback controls */}
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs font-bold flex items-center gap-1"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Lire'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".ibt,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 flex items-center gap-1"
            title="Importer un fichier iRacing .ibt ou une session JSON"
          >
            <Upload className="w-3.5 h-3.5" /> Importer .ibt / .json
          </button>
          <button
            onClick={handleExportJson}
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1"
            title="Exporter cette session en JSON"
          >
            <Download className="w-3.5 h-3.5" /> Exporter
          </button>
          {selectedSessionId !== demoSession.id && window.apexAPI && (
            <button
              onClick={handleDeleteSession}
              className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25"
              title="Supprimer cette session enregistrée"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Split: 68% Left (3D + 2D Traces) | 32% Right (Setup Engineer) */}
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 p-3 flex flex-col gap-3">
          {/* 3D Viewport (top 54%) */}
          <div className="flex-[1.15] min-h-0">
            <Telemetry3DViewport
              lap={activeLap}
              trackName={activeSession.trackName}
              analysis={analysis}
              cursorIndex={cursorIndex}
              thresholdMm={thresholdMm}
              onSelectIndex={setCursorIndex}
            />
          </div>

          {/* Synchronized 2D Traces (bottom 46%) */}
          <div className="flex-1 min-h-0">
            <TelemetryTracesPanel
              lap={activeLap}
              refLap={refLap}
              cursorIndex={cursorIndex}
              thresholdMm={thresholdMm}
              onCursorChange={setCursorIndex}
            />
          </div>
        </div>

        {/* Right Setup Engineering Sidebar */}
        <aside className="w-[390px] shrink-0 border-l border-white/10 bg-[#090c11] flex flex-col overflow-hidden">
          {/* Engineer Tabs */}
          <div className="grid grid-cols-3 p-2 gap-1 border-b border-white/10 bg-[#0b0e14] shrink-0">
            <button
              onClick={() => setEngineerTab('setup')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                engineerTab === 'setup'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              Setup ({analysis.recommendations.length})
            </button>
            <button
              onClick={() => setEngineerTab('corners')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                engineerTab === 'corners'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              Virages ({analysis.corners.length})
            </button>
            <button
              onClick={() => setEngineerTab('tyres')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                engineerTab === 'tyres'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Pneus &amp; Amort.
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {engineerTab === 'setup' && (
              <>
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 gap-2 font-mono">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
                    <div className="text-[9px] uppercase text-slate-400">Balance Dominante</div>
                    <div
                      className={`text-sm font-black mt-0.5 ${
                        analysis.dominantBalance === 'understeer'
                          ? 'text-sky-300'
                          : analysis.dominantBalance === 'oversteer'
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {analysis.dominantBalance === 'understeer'
                        ? 'SOUS-VIRAGE'
                        : analysis.dominantBalance === 'oversteer'
                        ? 'SUR-VIRAGE'
                        : 'ÉQUILIBRÉE'}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {analysis.understeerPct}% US / {analysis.oversteerPct}% OS
                    </div>
                  </div>

                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
                    <div className="text-[9px] uppercase text-slate-400">Talonnage (Bottoming)</div>
                    <div
                      className={`text-sm font-black mt-0.5 ${
                        analysis.bottoming.onsetKmh !== null ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {analysis.bottoming.onsetKmh !== null
                        ? `Dès ${analysis.bottoming.onsetKmh} km/h`
                        : 'AUCUN'}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Min AV {analysis.bottoming.minFrontRhMm}mm · Rake {analysis.bottoming.avgRakeHighSpeedMm}mm
                    </div>
                  </div>
                </div>

                {/* Balance Matrix by Phase & Speed */}
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Matrice Sous-virage / Sur-virage
                  </div>
                  <BalanceBar label="Entrée (Freinage)" bucket={analysis.byPhase.entry} />
                  <BalanceBar label="Mi-virage (Apex)" bucket={analysis.byPhase.mid} />
                  <BalanceBar label="Sortie (Accélération)" bucket={analysis.byPhase.exit} />
                  <div className="border-t border-white/10 pt-2 space-y-2">
                    <BalanceBar label="Lent (<120 km/h)" bucket={analysis.bySpeed.low} />
                    <BalanceBar label="Moyen (120–185 km/h)" bucket={analysis.bySpeed.mid} />
                    <BalanceBar label="Rapide (>185 km/h)" bucket={analysis.bySpeed.high} />
                  </div>
                </div>

                {/* Prioritized Setup Recommendations (P1 -> P5) */}
                <div className="space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Plan de réglage priorisé (iRacing)
                  </div>
                  {analysis.recommendations.map((rec, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[9px] font-mono font-black px-1.5 py-0.5 rounded border ${
                            PRIORITY_STYLE[rec.priority] ?? ''
                          }`}
                        >
                          {rec.priority} · {rec.category}
                        </span>
                        {rec.severity === 'critical' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        ) : rec.severity === 'good' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : null}
                      </div>
                      <div className="text-xs font-bold text-white">{rec.title}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{rec.finding}</div>
                      <div className="text-[11px] text-cyan-300 font-medium leading-snug bg-cyan-500/10 border border-cyan-500/20 rounded-lg p-2">
                        → {rec.action}
                      </div>
                      {rec.caution && (
                        <div className="text-[10px] text-amber-300 leading-snug">
                          ⚠ {rec.caution}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {engineerTab === 'corners' && (
              <div className="space-y-1.5">
                <div className="text-[10px] text-slate-400 mb-2">
                  Cliquez sur un virage pour placer le curseur 3D et les courbes sur son apex :
                </div>
                {analysis.corners.map((c, idx) => {
                  const issueBadge =
                    c.dominantIssue === 'understeer'
                      ? { txt: `US +${c.maxUndersteerDeg}°`, cls: 'bg-sky-500/20 text-sky-300' }
                      : c.dominantIssue === 'oversteer'
                      ? { txt: `OS -${c.maxOversteerDeg}°`, cls: 'bg-rose-500/20 text-rose-300' }
                      : c.dominantIssue === 'bottoming'
                      ? { txt: 'BOTTOMING', cls: 'bg-red-500/25 text-red-300' }
                      : { txt: 'NEUTRE', cls: 'bg-emerald-500/20 text-emerald-300' };
                  const isActive = cursorIndex >= c.startIdx && cursorIndex <= c.endIdx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setCursorIndex(c.apexIdx)}
                      className={`w-full text-left rounded-xl border p-2.5 transition-colors flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-cyan-500/15 border-cyan-400/50'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{c.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          Entrée {c.entrySpeedKmh} → Apex {c.minSpeedKmh} km/h
                          {c.absPct > 10 ? ` · ABS ${c.absPct}%` : ''}
                          {c.bottomed ? ' · ⚠ Talonnage' : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${issueBadge.cls}`}
                      >
                        {issueBadge.txt}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {engineerTab === 'tyres' && (
              <>
                <div className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Températures I / M / O &amp; Carrossage
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono">
                    {analysis.tyres.map((t) => (
                      <div
                        key={t.corner}
                        className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 space-y-1.5"
                      >
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-white">{t.corner}</span>
                          <span className="text-emerald-400">{t.wearPct}%</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
                          <div className="rounded bg-white/10 py-1">{t.avgI}°</div>
                          <div className="rounded bg-white/10 py-1">{t.avgM}°</div>
                          <div className="rounded bg-white/10 py-1">{t.avgO}°</div>
                        </div>
                        <div className="text-[9.5px] text-slate-400">
                          {t.avgPressureKpa} kPa · ΔI/O {t.ioDelta > 0 ? `+${t.ioDelta}` : t.ioDelta}°
                        </div>
                        <div className="text-[9.5px] font-sans text-cyan-300 leading-tight">
                          {t.camberHint}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5 font-mono">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-sans">
                    Histogrammes Amortisseurs (Low &lt;50 vs High ≥50 mm/s)
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span>Avant (Pic {analysis.dampers.frontPeakMmS} mm/s)</span>
                      <span>
                        {analysis.dampers.frontLowSpeedPct}% LS / {analysis.dampers.frontHighSpeedPct}% HS
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
                      <div className="bg-cyan-400" style={{ width: `${analysis.dampers.frontLowSpeedPct}%` }} />
                      <div className="bg-amber-400" style={{ width: `${analysis.dampers.frontHighSpeedPct}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span>Arrière (Pic {analysis.dampers.rearPeakMmS} mm/s)</span>
                      <span>
                        {analysis.dampers.rearLowSpeedPct}% LS / {analysis.dampers.rearHighSpeedPct}% HS
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
                      <div className="bg-purple-400" style={{ width: `${analysis.dampers.rearLowSpeedPct}%` }} />
                      <div className="bg-amber-400" style={{ width: `${analysis.dampers.rearHighSpeedPct}%` }} />
                    </div>
                  </div>
                  <div className="pt-1 border-t border-white/10 flex justify-between text-[10px] text-slate-400">
                    <span>ABS actif au freinage : {analysis.electronics.absTriggerPct}%</span>
                    <span>TC actif : {analysis.electronics.tcTriggerPct}%</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
