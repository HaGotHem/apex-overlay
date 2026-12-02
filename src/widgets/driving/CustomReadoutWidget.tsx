import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const CustomReadoutWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const s = widgetConfig.settings;
  const rawList = String(
    s.channels ?? 'brakeBias,tcLevel,absLevel,oilTemp,waterTemp,fuelPress'
  )
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const columns = Math.max(1, Math.min(3, Number(s.columns ?? 2)));

  return (
    <OverlayCard
      title="Custom Readout"
      badge={<span className="text-[10px] font-mono text-slate-400">{rawList.length} ch</span>}
    >
      <div
        className="h-full grid gap-1.5 tabular-nums"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {rawList.slice(0, 9).map((key) => {
          const item = telemetry.rawValues[key];
          return (
            <div
              key={key}
              className="rounded-lg bg-white/[0.04] border border-white/5 px-2.5 py-1.5 flex flex-col justify-center"
            >
              <div className="text-[9px] uppercase tracking-wider text-slate-400 truncate">
                {item?.label ?? key}
              </div>
              <div className="font-mono text-sm font-bold text-white">
                {item ? item.value : '--'}
                {item?.unit && (
                  <span className="text-[10px] text-slate-400 ml-0.5">{item.unit}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </OverlayCard>
  );
};
