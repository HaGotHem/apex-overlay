import React from 'react';
import type { WidgetProps } from '../types';

export const LapStripWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  return (
    <div
      className="w-full h-full rounded-xl border border-white/10 px-4 flex flex-col justify-center gap-1 shadow-xl"
      style={{
        backgroundColor: `rgba(10, 13, 20, ${widgetConfig.opacity})`,
        backdropFilter: 'blur(10px)',
      }}
    >
      <div className="relative w-full h-3 rounded-full bg-white/10 flex items-center">
        {/* Sector dividers */}
        <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
        <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />

        {/* Player progress fill */}
        <div
          className="h-full rounded-full opacity-35"
          style={{
            width: `${telemetry.player.lapDistPct * 100}%`,
            backgroundColor: config.settings.accentColor,
          }}
        />

        {/* Cars along strip */}
        {telemetry.drivers
          .filter((d) => !d.isInGarage)
          .map((d) => (
            <div
              key={d.carIdx}
              className="absolute -translate-x-1/2 rounded-full border border-black"
              style={{
                left: `${d.lapDistPct * 100}%`,
                width: d.isPlayer ? 12 : 8,
                height: d.isPlayer ? 12 : 8,
                backgroundColor: d.isPlayer ? '#00d4ff' : d.classColor,
                zIndex: d.isPlayer ? 20 : 10,
                boxShadow: d.isPlayer ? '0 0 10px #00d4ff' : undefined,
              }}
              title={`#${d.carNumber} ${d.shortName}`}
            />
          ))}
      </div>

      <div className="flex justify-between text-[9px] font-mono text-slate-400">
        <span>START</span>
        <span>S1</span>
        <span>S2</span>
        <span>FINISH · {Math.round(telemetry.player.lapDistPct * 100)}%</span>
      </div>
    </div>
  );
};
