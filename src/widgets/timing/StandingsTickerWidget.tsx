import React from 'react';
import { useWidgetTheme } from '../../context/ThemeContext';
import { formatGap } from '../../utils/format';
import type { WidgetProps } from '../types';

export const StandingsTickerWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const durationSec = Number(s.speed ?? 38);
  const classFilter = String(s.classFilter ?? 'all');
  const showGaps = s.showGaps !== false;

  const playerClassId = telemetry.drivers.find((d) => d.isPlayer)?.classId;
  const items =
    classFilter === 'player' && playerClassId !== undefined
      ? telemetry.drivers.filter((d) => d.classId === playerClassId)
      : telemetry.drivers;

  return (
    <div
      data-theme-mode={theme.mode}
      className="w-full h-full flex items-center border overflow-hidden tabular-nums"
      style={{
        backgroundColor: `rgba(${theme.bgRgb}, ${theme.effectiveOpacity})`,
        borderColor: theme.borderColor,
        borderRadius: `${theme.borderRadius}px`,
        boxShadow: theme.shadow,
        backdropFilter: theme.blurEnabled ? 'blur(10px)' : 'none',
        fontSize: `${theme.fontScale * 100}%`,
      }}
    >
      <div
        className="h-full px-3 flex items-center gap-2 shrink-0 border-r font-bold text-xs tracking-wider uppercase"
        style={{
          backgroundColor: `${theme.accentColor}22`,
          borderColor: theme.borderColor,
        }}
      >
        <span
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ backgroundColor: theme.accentColor }}
        />
        <span className="text-white">{telemetry.session.sessionType}</span>
        <span className="font-mono text-cyan-300">L{telemetry.player.lap}</span>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div
          className="animate-ticker flex items-center gap-5 px-4"
          style={{ animationDuration: `${durationSec}s` }}
        >
          {[...items, ...items].map((d, idx) => (
            <div
              key={`${d.carIdx}-${idx}`}
              className={`flex items-center gap-1.5 text-xs whitespace-nowrap ${
                d.isPlayer ? 'text-cyan-300 font-bold' : 'text-slate-200'
              }`}
            >
              <span className="w-1.5 h-3.5 rounded-sm" style={{ backgroundColor: d.classColor }} />
              <span className="font-mono font-bold text-slate-400">P{d.classPosition}</span>
              <span className="font-semibold">{d.shortName}</span>
              {showGaps && (
                <span className="font-mono text-[11px] text-slate-400">
                  {d.classPosition === 1 ? 'LDR' : `+${formatGap(d.gapToLeader)}`}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
