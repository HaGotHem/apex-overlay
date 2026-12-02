import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatDelta, formatLapTime } from '../../utils/format';
import type { WidgetProps } from '../types';

export const DeltaWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const refMode = String(s.reference ?? 'best');
  const maxRangeSec = Math.max(0.5, Number(s.maxRangeSec ?? 2.0));
  const showEstLap = s.showEstLap !== false;

  const delta =
    refMode === 'optimal'
      ? p.lapDeltaOptimal
      : refMode === 'session'
      ? p.lapDeltaSessionBest
      : p.lapDeltaBest;

  const isFaster = delta <= 0;
  const clamped = Math.max(-maxRangeSec, Math.min(maxRangeSec, delta));
  const barPct = (Math.abs(clamped) / maxRangeSec) * 50;
  const estLap = p.lapBestTime > 0 ? p.lapBestTime + delta : 0;

  return (
    <OverlayCard alertColor={isFaster ? '#22c55e' : '#ef4444'}>
      <div className="h-full flex flex-col justify-between tabular-nums">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            Delta vs {refMode === 'optimal' ? 'Optimal' : refMode === 'session' ? 'Session' : 'Best'}
          </span>
          <span
            className={`text-2xl font-black font-mono leading-none ${
              isFaster ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatDelta(delta)}
          </span>
          {showEstLap && (
            <span className="text-[11px] font-mono text-slate-300">
              Est {formatLapTime(estLap)}
            </span>
          )}
        </div>

        <div className="relative h-3.5 rounded-full bg-white/10 overflow-hidden mt-1.5">
          <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/60 z-10" />
          <div
            className="absolute top-0 bottom-0 transition-all duration-75"
            style={{
              left: isFaster ? `${50 - barPct}%` : '50%',
              width: `${barPct}%`,
              backgroundColor: isFaster ? '#22c55e' : '#ef4444',
            }}
          />
        </div>
      </div>
    </OverlayCard>
  );
};
