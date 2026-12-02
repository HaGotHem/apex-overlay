import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const CustomReadoutWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const rawList = String(
    widgetConfig.settings.channels ?? 'brakeBias,tcLevel,absLevel,oilTemp,waterTemp,fuelPress'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <OverlayCard
      title="Custom Readout"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-slate-400">{rawList.length} ch</span>
      }
    >
      <div className="h-full grid grid-cols-2 gap-1.5 tabular-nums">
        {rawList.slice(0, 6).map((key) => {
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
