import React from 'react';
import { Clock, Flag, Fuel, Gauge, ShieldAlert, Users, Wifi, WifiOff } from 'lucide-react';
import { useTelemetry } from '../../hooks/useTelemetry';
import { formatClock, formatLapTime } from '../../utils/format';

interface EnduranceLiveViewProps {
  port: number;
}

export const EnduranceLiveView: React.FC<EnduranceLiveViewProps> = ({ port }) => {
  const { telemetry, wsConnected, remoteEndurance } = useTelemetry({
    port,
    maxFps: 10,
    trackInputs: false,
  });

  const p = telemetry?.player;
  const s = telemetry?.session;
  const w = telemetry?.weather;
  const plan = remoteEndurance;

  const activeStint =
    plan && plan.stints[plan.activeStintIndex] ? plan.stints[plan.activeStintIndex] : null;
  const activeDriver =
    plan && activeStint
      ? plan.drivers.find((d) => d.id === activeStint.driverId)
      : plan?.drivers[0] ?? null;

  return (
    <div className="min-h-screen bg-[#07090d] text-slate-100 p-4 md:p-6 font-sans">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Header */}
        <div className="rounded-xl bg-[#11141c] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-300 text-[10px] font-black uppercase tracking-wider">
                Endurance Team Live
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono ${
                  wsConnected ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {wsConnected ? 'Connecté en direct' : 'Reconnexion...'}
              </span>
            </div>
            <h1 className="text-lg font-black text-white mt-1">
              {plan?.eventName || s?.trackName || 'ApexOverlay Endurance'}
            </h1>
            <div className="text-xs text-slate-400">
              {s?.trackName ?? plan?.trackName} · {p?.carName ?? plan?.carName}
            </div>
          </div>

          {s && p && (
            <div className="flex items-center gap-4 tabular-nums">
              <div className="text-right">
                <div className="text-[10px] uppercase text-slate-500">Position</div>
                <div className="text-xl font-black font-mono text-amber-300">
                  P{p.classPosition}
                  <span className="text-xs text-slate-400 font-normal">/{p.totalClassCars}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-slate-500">Temps restant</div>
                <div className="text-xl font-black font-mono text-white">
                  {s.sessionTimeRemain > 0 ? formatClock(s.sessionTimeRemain) : '--:--'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Car Telemetry Cards */}
        {p && s && w && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-xl bg-[#11141c] border border-white/10 p-3.5">
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <Fuel className="w-3.5 h-3.5 text-emerald-400" /> Carburant
              </div>
              <div className="text-xl font-black font-mono text-white mt-1">
                {p.fuelLevelL.toFixed(1)} L
              </div>
              <div className="text-[11px] text-emerald-300 font-mono">
                {p.fuelLapsRemain.toFixed(1)} tours · {p.fuelUseAvg5L.toFixed(2)} L/T
              </div>
            </div>

            <div className="rounded-xl bg-[#11141c] border border-white/10 p-3.5">
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-cyan-400" /> Chronos
              </div>
              <div className="text-xl font-black font-mono text-white mt-1">
                {formatLapTime(p.lapLastTime)}
              </div>
              <div className="text-[11px] text-cyan-300 font-mono">
                Best {formatLapTime(p.lapBestTime)} · T{p.lap}
              </div>
            </div>

            <div className="rounded-xl bg-[#11141c] border border-white/10 p-3.5">
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-amber-400" /> Pneus &amp; Piste
              </div>
              <div className="text-xl font-black font-mono text-white mt-1">
                {Math.round(
                  (p.tyres.fl.wear + p.tyres.fr.wear + p.tyres.rl.wear + p.tyres.rr.wear) / 4
                )}
                %
              </div>
              <div className="text-[11px] text-sky-300 font-mono">
                {w.trackWetness} · {w.trackTempC.toFixed(0)}°C
              </div>
            </div>

            <div className="rounded-xl bg-[#11141c] border border-white/10 p-3.5">
              <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Incidents / Pit
              </div>
              <div className="text-xl font-black font-mono text-white mt-1">
                {p.incidents}x
                <span className="text-xs text-slate-400 font-normal">/{p.incidentLimit}</span>
              </div>
              <div className="text-[11px] text-amber-300 font-mono">
                {p.onPitRoad ? 'DANS LES STANDS' : `${p.pitStopsRemaining} arrêts prévus`}
              </div>
            </div>
          </div>
        )}

        {/* Active Stint & Schedule */}
        {plan && (
          <div className="rounded-xl bg-[#11141c] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                Plan de relais ({plan.stints.length} stints · {plan.raceDurationHours}h)
              </div>
              {activeDriver && (
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: activeDriver.color }}
                  />
                  Au volant : {activeDriver.name}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-[10px] uppercase text-slate-500 border-b border-white/10">
                    <th className="py-1.5 text-left">Relais</th>
                    <th className="py-1.5 text-left">Pilote</th>
                    <th className="py-1.5 text-right">Fenêtre</th>
                    <th className="py-1.5 text-right">Tours</th>
                    <th className="py-1.5 text-right">Fuel</th>
                    <th className="py-1.5 text-right">Pneus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {plan.stints.map((st, idx) => {
                    const drv = plan.drivers.find((d) => d.id === st.driverId);
                    const isCur = idx === plan.activeStintIndex;
                    return (
                      <tr
                        key={st.index}
                        className={isCur ? 'bg-cyan-500/15 text-white' : 'text-slate-300'}
                      >
                        <td className="py-1.5 font-bold">
                          S{st.index + 1} {isCur && <Flag className="inline w-3 h-3 text-cyan-400" />}
                        </td>
                        <td className="py-1.5">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: drv?.color ?? '#94a3b8' }}
                            />
                            {drv?.name ?? 'Pilote'}
                          </span>
                        </td>
                        <td className="py-1.5 text-right">
                          {formatClock(st.startRaceSec)} → {formatClock(st.endRaceSec)}
                        </td>
                        <td className="py-1.5 text-right">{st.laps} T</td>
                        <td className="py-1.5 text-right">{st.fuelL.toFixed(0)} L</td>
                        <td className="py-1.5 text-right">
                          {st.changeTyres ? (
                            <span className="text-amber-300 font-bold">4 PNEUS</span>
                          ) : (
                            <span className="text-slate-500">Double</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EnduranceLiveView;
