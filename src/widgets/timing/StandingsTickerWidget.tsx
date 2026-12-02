import React from 'react';
import { formatGap } from '../../utils/format';
import type { WidgetProps } from '../types';

export const StandingsTickerWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const items = telemetry.drivers;

  return (
    <div
      className="w-full h-full flex items-center rounded-xl border border-white/10 overflow-hidden shadow-2xl tabular-nums"
      style={{
        backgroundColor: `rgba(10, 13, 20, ${widgetConfig.opacity})`,
        backdropFilter: 'blur(10px)',
      }}
    >
      {/* Left session badge */}
      <div
        className="h-full px-3 flex items-center gap-2 shrink-0 border-r border-white/10 font-bold text-xs tracking-wider uppercase"
        style={{ backgroundColor: `${config.settings.accentColor}22` }}
      >
        <span
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ backgroundColor: config.settings.accentColor }}
        />
        <span className="text-white">{telemetry.session.sessionType}</span>
        <span className="font-mono text-cyan-300">L{telemetry.player.lap}</span>
      </div>

      {/* Marquee track */}
      <div className="flex-1 overflow-hidden relative">
        <div className="animate-ticker flex items-center gap-5 px-4">
          {[...items, ...items].map((d, idx) => (
            <div
              key={`${d.carIdx}-${idx}`}
              className={`flex items-center gap-1.5 text-xs whitespace-nowrap ${
                d.isPlayer ? 'text-cyan-300 font-bold' : 'text-slate-200'
              }`}
            >
              <span
                className="w-1.5 h-3.5 rounded-sm"
                style={{ backgroundColor: d.classColor }}
              />
              <span className="font-mono font-bold text-slate-400">P{d.classPosition}</span>
              <span className="font-semibold">{d.shortName}</span>
              <span className="font-mono text-[11px] text-slate-400">
                {d.classPosition === 1 ? 'LDR' : `+${formatGap(d.gapToLeader)}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
