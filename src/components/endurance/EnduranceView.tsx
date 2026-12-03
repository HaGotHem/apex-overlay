import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Flag,
  Fuel,
  Play,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import type { EnduranceDriver, EndurancePlan, EnduranceStint } from '../../types/endurance';
import type { TelemetryState } from '../../types/telemetry';
import { formatClock } from '../../utils/format';
import { generateQrMatrix } from '../../utils/qrCode';

interface EnduranceViewProps {
  telemetry: TelemetryState | null;
  serverPort: number;
}

const DRIVER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4'];

function generateStintsForPlan(plan: EndurancePlan): EnduranceStint[] {
  if (plan.drivers.length === 0) return [];
  const totalRaceSec = Math.max(1800, plan.raceDurationHours * 3600);
  const stints: EnduranceStint[] = [];
  let elapsed = 0;
  let idx = 0;

  while (elapsed < totalRaceSec - 30 && idx < 60) {
    const drv = plan.drivers[idx % plan.drivers.length];
    const lapSec = Math.max(30, drv.avgLapSec || 120);
    const burn = Math.max(0.5, drv.fuelPerLapL || 3.2);
    const maxLapsByTank = Math.max(1, Math.floor((plan.tankCapacityL - 1.5) / burn));
    const remainSec = totalRaceSec - elapsed;
    const lapsToEnd = Math.ceil(remainSec / lapSec);
    const laps = Math.min(maxLapsByTank, Math.max(1, lapsToEnd));
    const stintDurationSec = laps * lapSec;
    const isFinalStint = elapsed + stintDurationSec >= totalRaceSec - 15;
    const changeTyres = !isFinalStint && (idx + 1) % Math.max(1, plan.tyreStintRatio) === 0;
    const pitDurationSec = isFinalStint
      ? 0
      : changeTyres
      ? plan.pitStopWithTyresSec
      : plan.pitStopFuelOnlySec;

    stints.push({
      index: idx,
      driverId: drv.id,
      startRaceSec: Math.round(elapsed),
      endRaceSec: Math.round(Math.min(totalRaceSec, elapsed + stintDurationSec)),
      laps,
      fuelL: Number(Math.min(plan.tankCapacityL, laps * burn + 1.0).toFixed(1)),
      changeTyres,
      pitDurationSec,
      completed: idx < plan.activeStintIndex,
    });

    elapsed += stintDurationSec + pitDurationSec;
    idx += 1;
  }
  return stints;
}

const FALLBACK_PLAN: EndurancePlan = {
  eventName: '6 Hours of Spa-Francorchamps',
  trackName: 'Circuit de Spa-Francorchamps',
  carName: 'Porsche 911 GT3 R (992)',
  raceDurationHours: 6,
  tankCapacityL: 106,
  pitStopFuelOnlySec: 34,
  pitStopWithTyresSec: 58,
  tyreStintRatio: 2,
  drivers: [
    { id: 'drv-1', name: 'Pilote 1', shortName: 'P1', iRating: 2450, color: '#ef4444', avgLapSec: 138.4, fuelPerLapL: 3.45 },
    { id: 'drv-2', name: 'Pilote 2', shortName: 'P2', iRating: 2310, color: '#3b82f6', avgLapSec: 139.1, fuelPerLapL: 3.4 },
    { id: 'drv-3', name: 'Pilote 3', shortName: 'P3', iRating: 2180, color: '#22c55e', avgLapSec: 139.8, fuelPerLapL: 3.5 },
  ],
  stints: [],
  activeStintIndex: 0,
  activeDriverStartedAtMs: null,
  discordWebhookUrl: '',
  autoDiscordOnPit: false,
};

export const EnduranceView: React.FC<EnduranceViewProps> = ({ telemetry, serverPort }) => {
  const [plan, setPlan] = useState<EndurancePlan>(() => ({
    ...FALLBACK_PLAN,
    stints: generateStintsForPlan(FALLBACK_PLAN),
  }));
  const [lanIp, setLanIp] = useState<string>('127.0.0.1');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [discordFeedback, setDiscordFeedback] = useState<string>('');
  const [sendingDiscord, setSendingDiscord] = useState(false);

  useEffect(() => {
    window.apexAPI?.getEndurancePlan().then((loaded) => {
      if (loaded) {
        const withStints =
          loaded.stints.length > 0 ? loaded : { ...loaded, stints: generateStintsForPlan(loaded) };
        setPlan(withStints);
      }
    });
    window.apexAPI?.getNetworkInfo().then((info) => {
      if (info?.lanIps?.[0]) setLanIp(info.lanIps[0]);
    });
  }, []);

  const persistPlan = (next: EndurancePlan) => {
    setPlan(next);
    window.apexAPI?.saveEndurancePlan(next).catch(() => {});
  };

  const regenerateStints = (draft: EndurancePlan) => {
    const next = { ...draft, stints: generateStintsForPlan(draft) };
    persistPlan(next);
  };

  const addDriver = () => {
    const num = plan.drivers.length + 1;
    const nextDriver: EnduranceDriver = {
      id: `drv-${Date.now()}`,
      name: `Pilote ${num}`,
      shortName: `P${num}`,
      iRating: 2000,
      color: DRIVER_COLORS[(num - 1) % DRIVER_COLORS.length],
      avgLapSec: plan.drivers[0]?.avgLapSec ?? 138,
      fuelPerLapL: plan.drivers[0]?.fuelPerLapL ?? 3.4,
    };
    regenerateStints({ ...plan, drivers: [...plan.drivers, nextDriver] });
  };

  const updateDriver = (id: string, patch: Partial<EnduranceDriver>) => {
    const drivers = plan.drivers.map((d) => (d.id === id ? { ...d, ...patch } : d));
    regenerateStints({ ...plan, drivers });
  };

  const removeDriver = (id: string) => {
    if (plan.drivers.length <= 1) return;
    regenerateStints({ ...plan, drivers: plan.drivers.filter((d) => d.id !== id) });
  };

  const assignStintDriver = (stintIndex: number, driverId: string) => {
    const stints = plan.stints.map((s) => (s.index === stintIndex ? { ...s, driverId } : s));
    persistPlan({ ...plan, stints });
  };

  const toggleStintTyres = (stintIndex: number) => {
    const stints = plan.stints.map((s) =>
      s.index === stintIndex ? { ...s, changeTyres: !s.changeTyres } : s
    );
    persistPlan({ ...plan, stints });
  };

  const syncFromLiveTelemetry = () => {
    if (!telemetry) return;
    const burn =
      telemetry.player.fuelUseAvg5L > 0.2
        ? telemetry.player.fuelUseAvg5L
        : telemetry.player.fuelUsePerLapL || 3.4;
    const lapSec =
      telemetry.player.lapBestTime > 20
        ? telemetry.player.lapBestTime
        : telemetry.player.lapLastTime > 20
        ? telemetry.player.lapLastTime
        : 120;
    const next: EndurancePlan = {
      ...plan,
      trackName: telemetry.session.trackName || plan.trackName,
      carName: telemetry.player.carName || plan.carName,
      tankCapacityL: Math.round(telemetry.player.fuelMaxL || plan.tankCapacityL),
      drivers: plan.drivers.map((d) => ({
        ...d,
        avgLapSec: Number(lapSec.toFixed(1)),
        fuelPerLapL: Number(burn.toFixed(2)),
      })),
    };
    regenerateStints(next);
  };

  const shareUrl = `http://${lanIp}:${serverPort}/endurance`;
  const qrMatrix = useMemo(() => generateQrMatrix(shareUrl), [shareUrl]);

  const copyShareUrl = () => {
    if (window.apexAPI) window.apexAPI.copyText(shareUrl);
    else navigator.clipboard?.writeText(shareUrl);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleSendDiscord = async () => {
    if (!plan.discordWebhookUrl.trim()) {
      setDiscordFeedback('Renseignez une URL Webhook Discord.');
      return;
    }
    setSendingDiscord(true);
    setDiscordFeedback('');
    const activeStint = plan.stints[plan.activeStintIndex];
    const activeDrv = plan.drivers.find((d) => d.id === activeStint?.driverId) ?? plan.drivers[0];
    const res = await window.apexAPI?.sendEnduranceDiscord(
      plan.discordWebhookUrl,
      `🏁 **Rapport Endurance — ${plan.eventName}**`,
      {
        title: `${plan.trackName} · ${plan.carName}`,
        description: `Relais actif : **S${plan.activeStintIndex + 1}/${plan.stints.length}** (${activeDrv?.name ?? 'Pilote'})`,
        color: 0x06b6d4,
        fields: [
          {
            name: 'Position',
            value: telemetry ? `P${telemetry.player.classPosition}/${telemetry.player.totalClassCars}` : 'Pré-course',
            inline: true,
          },
          {
            name: 'Carburant',
            value: telemetry ? `${telemetry.player.fuelLevelL.toFixed(1)} L (${telemetry.player.fuelLapsRemain.toFixed(1)}T)` : `${plan.tankCapacityL} L`,
            inline: true,
          },
          {
            name: 'Incidents',
            value: telemetry ? `${telemetry.player.incidents}x` : '0x',
            inline: true,
          },
        ],
      }
    );
    setSendingDiscord(false);
    setDiscordFeedback(res?.ok ? 'Rapport envoyé sur Discord !' : res?.error ?? 'Échec envoi');
  };

  const totalLaps = plan.stints.reduce((acc, s) => acc + s.laps, 0);
  const totalFuel = plan.stints.reduce((acc, s) => acc + s.fuelL, 0);
  const pitStopsCount = Math.max(0, plan.stints.length - 1);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#090a0d] text-slate-100">
      <div className="max-w-[1440px] mx-auto px-6 py-5 space-y-5">
        {/* Top Event Banner */}
        <div className="rounded-xl bg-[#111318] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-300 text-[10px] font-black uppercase tracking-wider">
                Endurance &amp; Équipe
              </span>
              <span className="text-xs font-mono text-slate-400">
                {plan.stints.length} relais · {pitStopsCount} arrêts · ~{totalLaps} tours · {totalFuel.toFixed(0)} L
              </span>
            </div>
            <input
              type="text"
              value={plan.eventName}
              onChange={(e) => persistPlan({ ...plan, eventName: e.target.value })}
              className="bg-transparent text-lg font-black text-white focus:outline-none border-b border-transparent focus:border-cyan-400 w-full max-w-md"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={syncFromLiveTelemetry}
              disabled={!telemetry}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 border border-cyan-400/35 text-xs font-bold text-cyan-300 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Calibrer depuis télémétrie live
            </button>
            <button
              type="button"
              onClick={() =>
                persistPlan({
                  ...plan,
                  activeStintIndex: (plan.activeStintIndex + 1) % Math.max(1, plan.stints.length),
                  activeDriverStartedAtMs: Date.now(),
                })
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-300 flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Relais suivant (S{plan.activeStintIndex + 1} → S
              {((plan.activeStintIndex + 1) % Math.max(1, plan.stints.length)) + 1})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Column: Race Parameters + Drivers + Sharing */}
          <div className="space-y-4">
            {/* Race Parameters */}
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Paramètres de course
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Durée (heures)</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    step={0.5}
                    value={plan.raceDurationHours}
                    onChange={(e) =>
                      regenerateStints({
                        ...plan,
                        raceDurationHours: Math.max(0.5, Number(e.target.value) || 6),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-black/50 border border-white/10 font-mono text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Réservoir (L)</span>
                  <input
                    type="number"
                    min={20}
                    max={200}
                    value={plan.tankCapacityL}
                    onChange={(e) =>
                      regenerateStints({
                        ...plan,
                        tankCapacityL: Math.max(20, Number(e.target.value) || 100),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-black/50 border border-white/10 font-mono text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Pit Fuel seul (s)</span>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={plan.pitStopFuelOnlySec}
                    onChange={(e) =>
                      regenerateStints({
                        ...plan,
                        pitStopFuelOnlySec: Math.max(10, Number(e.target.value) || 34),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-black/50 border border-white/10 font-mono text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Pneus tous les N relais</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={plan.tyreStintRatio}
                    onChange={(e) =>
                      regenerateStints({
                        ...plan,
                        tyreStintRatio: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-black/50 border border-white/10 font-mono text-white"
                  />
                </label>
              </div>
            </div>

            {/* Drivers Roster */}
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Équipage ({plan.drivers.length})
                </div>
                <button
                  type="button"
                  onClick={addDriver}
                  className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-bold text-emerald-300 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Pilote
                </button>
              </div>

              <div className="space-y-2">
                {plan.drivers.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg bg-white/[0.03] border border-white/10 p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: d.color }}
                      />
                      <input
                        type="text"
                        value={d.name}
                        onChange={(e) => updateDriver(d.id, { name: e.target.value })}
                        className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded px-2 py-1 text-xs font-semibold text-white"
                      />
                      {plan.drivers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDriver(d.id)}
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                      <label className="flex items-center justify-between bg-black/35 rounded px-2 py-1">
                        <span className="text-slate-400">Tour (s)</span>
                        <input
                          type="number"
                          step={0.5}
                          value={d.avgLapSec}
                          onChange={(e) =>
                            updateDriver(d.id, { avgLapSec: Number(e.target.value) || 120 })
                          }
                          className="w-14 bg-transparent text-right text-white font-bold focus:outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between bg-black/35 rounded px-2 py-1">
                        <span className="text-slate-400">Conso (L/T)</span>
                        <input
                          type="number"
                          step={0.05}
                          value={d.fuelPerLapL}
                          onChange={(e) =>
                            updateDriver(d.id, { fuelPerLapL: Number(e.target.value) || 3.2 })
                          }
                          className="w-14 bg-transparent text-right text-amber-300 font-bold focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Share + Discord Webhook */}
            <div className="rounded-xl bg-[#111318] border border-white/[0.08] p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" /> Partage Live Équipe &amp; Discord
              </div>

              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded-lg bg-white shrink-0">
                  <svg
                    width={72}
                    height={72}
                    viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                    shapeRendering="crispEdges"
                  >
                    {qrMatrix.map((row, r) =>
                      row.map((dark, c) =>
                        dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#090a0d" /> : null
                      )
                    )}
                  </svg>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-[10px] text-slate-400">Page Web Live coéquipiers (LAN)</div>
                  <div className="font-mono text-[10px] text-cyan-300 truncate bg-black/50 px-2 py-1 rounded border border-white/10">
                    {shareUrl}
                  </div>
                  <button
                    type="button"
                    onClick={copyShareUrl}
                    className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-white inline-flex items-center gap-1"
                  >
                    {copiedUrl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedUrl ? 'Copié !' : 'Copier le lien Live'}
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <input
                  type="text"
                  value={plan.discordWebhookUrl}
                  onChange={(e) => persistPlan({ ...plan, discordWebhookUrl: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 text-[11px] font-mono text-slate-200 placeholder:text-slate-500"
                />
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plan.autoDiscordOnPit}
                    onChange={(e) => persistPlan({ ...plan, autoDiscordOnPit: e.target.checked })}
                    className="accent-cyan-400"
                  />
                  Alerte Discord auto à chaque entrée aux stands
                </label>
                <button
                  type="button"
                  disabled={sendingDiscord}
                  onClick={handleSendDiscord}
                  className="w-full py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingDiscord ? 'Envoi...' : 'Poster statut actuel sur Discord'}
                </button>
                {discordFeedback && (
                  <div className="text-[10.5px] text-cyan-300 font-semibold">{discordFeedback}</div>
                )}
              </div>
            </div>
          </div>

          {/* Right 2 Columns: Stint Schedule Table */}
          <div className="lg:col-span-2 rounded-xl bg-[#111318] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                <Fuel className="w-4 h-4 text-amber-400" />
                Planning des Relais ({plan.stints.length} stints)
              </div>
              <button
                type="button"
                onClick={() => regenerateStints(plan)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200"
              >
                Recalculer les relais
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-[10px] uppercase text-slate-500 border-b border-white/10">
                    <th className="py-2 text-left">Relais</th>
                    <th className="py-2 text-left">Pilote assigné</th>
                    <th className="py-2 text-right">Horloge course</th>
                    <th className="py-2 text-right">Tours</th>
                    <th className="py-2 text-right">Carburant</th>
                    <th className="py-2 text-right">Pneus</th>
                    <th className="py-2 text-right">Pit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {plan.stints.map((st) => {
                    const isActive = st.index === plan.activeStintIndex;
                    return (
                      <tr
                        key={st.index}
                        onClick={() => persistPlan({ ...plan, activeStintIndex: st.index })}
                        className={`cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-cyan-500/15 text-white'
                            : 'hover:bg-white/[0.03] text-slate-300'
                        }`}
                      >
                        <td className="py-2 font-bold whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            S{st.index + 1}
                            {isActive && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-300 text-[9px] font-black">
                                <Flag className="inline w-2.5 h-2.5 mr-0.5" />
                                EN COURS
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-2" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={st.driverId}
                            onChange={(e) => assignStintDriver(st.index, e.target.value)}
                            className="bg-black/50 border border-white/10 rounded px-2 py-1 text-xs text-white"
                          >
                            {plan.drivers.map((d) => (
                              <option key={d.id} value={d.id} className="bg-[#0b0e14]">
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          {formatClock(st.startRaceSec)} → {formatClock(st.endRaceSec)}
                        </td>
                        <td className="py-2 text-right font-bold">{st.laps} T</td>
                        <td className="py-2 text-right text-amber-300 font-bold">
                          {st.fuelL.toFixed(1)} L
                        </td>
                        <td className="py-2 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => toggleStintTyres(st.index)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              st.changeTyres
                                ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                                : 'bg-white/[0.04] border-white/10 text-slate-400'
                            }`}
                          >
                            {st.changeTyres ? '4 Pneus' : 'Double'}
                          </button>
                        </td>
                        <td className="py-2 text-right text-slate-400">
                          {st.pitDurationSec > 0 ? `${st.pitDurationSec}s` : 'Finish'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EnduranceView;
