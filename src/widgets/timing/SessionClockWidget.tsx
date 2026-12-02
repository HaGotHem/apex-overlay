import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatClock } from '../../utils/format';
import type { WidgetProps } from '../types';

export const SessionClockWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const s = telemetry.session;
  const pct =
    s.sessionTimeTotal > 0
      ? Math.min(100, Math.max(0, (s.sessionTime / s.sessionTimeTotal) * 100))
      : 0;

  return (
    <OverlayCard
      title={`Session · ${s.sessionType}`}
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase">
          {s.activeFlag}
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between tabular-nums">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-[9px] uppercase text-slate-400">Temps restant</div>
            <div className="text-xl font-black font-mono text-white leading-none">
              {formatClock(s.sessionTimeRemain)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9px] uppercase text-slate-400">Tour</div>
            <div className="text-base font-bold font-mono text-cyan-300 leading-none">
              {telemetry.player.lap}
              <span className="text-xs text-slate-400">
                /{s.sessionLapsTotal > 0 ? s.sessionLapsTotal : `~${telemetry.player.lap + Math.max(0, s.sessionLapsRemain)}`}
              </span>
            </div>
          </div>
        </div>

        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-1">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: config.settings.accentColor }}
          />
        </div>
      </div>
    </OverlayCard>
  );
};
