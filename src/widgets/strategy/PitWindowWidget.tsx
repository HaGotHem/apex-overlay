import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatVolume } from '../../utils/format';
import type { WidgetProps } from '../types';

export const PitWindowWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const showFuelEstimate = s.showFuelEstimate !== false;
  const showTyresPlan = s.showTyresPlan !== false;
  const showTimeline = s.showTimeline !== false;

  const totalLaps = Math.max(
    telemetry.session.sessionLapsTotal,
    p.lap + Math.max(1, telemetry.session.sessionLapsRemain)
  );
  const inWindow = p.lap >= p.pitWindowOpenLap && p.lap <= p.pitWindowCloseLap;

  const openPct = Math.min(100, (p.pitWindowOpenLap / totalLaps) * 100);
  const closePct = Math.min(100, (p.pitWindowCloseLap / totalLaps) * 100);
  const curPct = Math.min(100, (p.lap / totalLaps) * 100);

  return (
    <OverlayCard
      title="Pit Window"
      alertColor={inWindow ? '#22c55e' : undefined}
      badge={
        <span
          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
            inWindow
              ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
              : 'bg-white/10 text-slate-300'
          }`}
        >
          {inWindow ? 'WINDOW OPEN' : `L${p.pitWindowOpenLap} – L${p.pitWindowCloseLap}`}
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        {showTimeline && (
          <div className="relative pt-3 pb-1">
            <div className="w-full h-3 rounded-full bg-white/10 relative overflow-hidden">
              <div
                className="absolute top-0 bottom-0 bg-emerald-500/45 border-x border-emerald-400"
                style={{ left: `${openPct}%`, width: `${Math.max(6, closePct - openPct)}%` }}
              />
            </div>
            <div
              className="absolute top-1.5 w-2.5 h-5 -ml-1 rounded-sm bg-cyan-400 shadow-[0_0_8px_#00d4ff]"
              style={{ left: `${curPct}%` }}
            />
            <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
              <span>L1</span>
              <span className="text-emerald-300">
                Fenêtre L{p.pitWindowOpenLap}–L{p.pitWindowCloseLap}
              </span>
              <span>L{totalLaps}</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
          <div className="rounded bg-white/[0.04] p-1.5">
            <div className="text-[9px] text-slate-400">ARRÊTS REST.</div>
            <div className="text-sm font-bold text-white">{p.pitStopsRemaining}</div>
          </div>
          {showFuelEstimate && (
            <div className="rounded bg-white/[0.04] p-1.5">
              <div className="text-[9px] text-slate-400">FUEL PIT</div>
              <div className="text-sm font-bold text-amber-300">
                {formatVolume(p.pitFuelFillL, config.settings.units, 1)}
              </div>
            </div>
          )}
          {showTyresPlan && (
            <div className="rounded bg-white/[0.04] p-1.5">
              <div className="text-[9px] text-slate-400">PNEUS</div>
              <div className="text-sm font-bold text-cyan-300">
                {Object.values(p.pitChangeTyres).filter(Boolean).length}/4
              </div>
            </div>
          )}
        </div>
      </div>
    </OverlayCard>
  );
};
