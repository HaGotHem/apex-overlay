import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGap } from '../../utils/format';
import type { WidgetProps } from '../types';

export const TimingTowerWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const maxRows = Number(widgetConfig.settings.maxRows ?? 14);
  const gapMode = String(widgetConfig.settings.gapMode ?? 'interval');
  const drivers = telemetry.drivers.slice(0, maxRows);

  return (
    <OverlayCard
      title="Timing Tower"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      noPadding
      badge={
        <span className="text-[10px] font-mono font-bold text-cyan-300 tabular-nums">
          L{telemetry.player.lap}
        </span>
      }
    >
      <div className="h-full overflow-y-auto divide-y divide-white/[0.04] tabular-nums">
        {drivers.map((d) => {
          const code = d.shortName
            .replace(/^[^.]+\.\s*/, '')
            .slice(0, 3)
            .toUpperCase();
          return (
            <div
              key={d.carIdx}
              className={`grid grid-cols-[24px_5px_42px_1fr_54px] items-center gap-1.5 px-2 py-1 text-[11px] ${
                d.isPlayer ? 'bg-cyan-500/20 font-bold text-white' : ''
              }`}
            >
              <span className="font-mono text-right text-slate-300 font-bold">{d.position}</span>
              <span
                className="w-1 h-4 rounded-sm"
                style={{ backgroundColor: d.classColor }}
              />
              <span className="font-mono font-bold tracking-wide text-white">{code}</span>
              <span className="text-[10px] text-slate-400 truncate">#{d.carNumber}</span>
              <span className="font-mono text-[10px] text-right text-slate-300">
                {d.onPitRoad ? (
                  <span className="text-amber-400 font-bold">IN PIT</span>
                ) : d.classPosition === 1 ? (
                  <span className="text-cyan-300 font-bold">LDR</span>
                ) : (
                  `+${formatGap(gapMode === 'leader' ? d.gapToLeader : d.interval)}`
                )}
              </span>
            </div>
          );
        })}
      </div>
    </OverlayCard>
  );
};
