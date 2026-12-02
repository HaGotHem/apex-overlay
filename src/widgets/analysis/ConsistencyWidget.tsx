import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatLapTime } from '../../utils/format';
import type { WidgetProps } from '../types';

export const ConsistencyWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const s = widgetConfig.settings;
  const showStdDev = s.showStdDev !== false;
  const showBestAvg = s.showBestAvg !== false;

  const valid = telemetry.lapHistory.filter((l) => l.valid && l.time > 0);
  const times = valid.map((l) => l.time);
  const best = times.length ? Math.min(...times) : 0;
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const variance =
    times.length > 1
      ? times.reduce((acc, t) => acc + Math.pow(t - avg, 2), 0) / times.length
      : 0;
  const stdDev = Math.sqrt(variance);
  const score = avg > 0 ? Math.max(0, Math.min(100, 100 - (stdDev / avg) * 1800)) : 100;

  return (
    <OverlayCard
      title="Consistency"
      alertColor={score < 88 ? '#ef4444' : undefined}
      badge={<span className="text-[10px] font-mono text-slate-400">{valid.length} tours</span>}
    >
      <div className="h-full flex flex-col justify-between tabular-nums">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase text-slate-400">Indice régularité</div>
            <div className="text-3xl font-black font-mono text-emerald-400 leading-none">
              {score.toFixed(1)}%
            </div>
          </div>
          {showStdDev && (
            <div className="text-right font-mono">
              <div className="text-[9px] uppercase text-slate-400">Écart-type (σ)</div>
              <div className="text-lg font-bold text-white">±{stdDev.toFixed(3)}s</div>
            </div>
          )}
        </div>

        {showBestAvg && (
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
            <div className="rounded bg-white/[0.04] px-2 py-1 flex justify-between">
              <span className="text-slate-400">BEST</span>
              <span className="text-purple-300 font-bold">{formatLapTime(best)}</span>
            </div>
            <div className="rounded bg-white/[0.04] px-2 py-1 flex justify-between">
              <span className="text-slate-400">MOY</span>
              <span className="text-slate-200 font-bold">{formatLapTime(avg)}</span>
            </div>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
