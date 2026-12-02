import React from 'react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const LapStripWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const showSectors = s.showSectors !== false;
  const showPlayerGlow = s.showPlayerGlow !== false;
  const showProgressText = s.showProgressText !== false;

  return (
    <div
      data-theme-mode={theme.mode}
      className="w-full h-full border px-4 flex flex-col justify-center gap-1 shadow-xl"
      style={{
        backgroundColor: `rgba(${theme.bgRgb}, ${theme.effectiveOpacity})`,
        borderColor: theme.borderColor,
        borderRadius: `${theme.borderRadius}px`,
        backdropFilter: theme.blurEnabled ? 'blur(10px)' : 'none',
        fontSize: `${theme.fontScale * 100}%`,
      }}
    >
      <div className="relative w-full h-3 rounded-full bg-white/10 flex items-center">
        {showSectors && (
          <>
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />
          </>
        )}

        <div
          className="h-full rounded-full opacity-35"
          style={{
            width: `${telemetry.player.lapDistPct * 100}%`,
            backgroundColor: theme.accentColor,
          }}
        />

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
                backgroundColor: d.isPlayer ? theme.accentColor : d.classColor,
                zIndex: d.isPlayer ? 20 : 10,
                boxShadow:
                  d.isPlayer && showPlayerGlow ? `0 0 10px ${theme.accentColor}` : undefined,
              }}
              title={`#${d.carNumber} ${d.shortName}`}
            />
          ))}
      </div>

      {showProgressText && (
        <div className="flex justify-between text-[9px] font-mono text-slate-400">
          <span>START</span>
          <span>S1</span>
          <span>S2</span>
          <span>FINISH · {Math.round(telemetry.player.lapDistPct * 100)}%</span>
        </div>
      )}
    </div>
  );
};
