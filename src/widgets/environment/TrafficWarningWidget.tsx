import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useWidgetTheme } from '../../context/ThemeContext';
import { formatGap } from '../../utils/format';
import type { WidgetProps } from '../types';

export const TrafficWarningWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const threshold = Number(s.thresholdSec ?? 3.5);
  const hideWhenClear = s.hideWhenClear === true;
  const showCarNumber = s.showCarNumber !== false;

  const playerDriver = telemetry.drivers.find((d) => d.isPlayer);

  const approaching = telemetry.relative
    .filter(
      (d) =>
        !d.isPlayer &&
        d.relativeGap < 0 &&
        Math.abs(d.relativeGap) <= threshold &&
        playerDriver &&
        d.classId < playerDriver.classId
    )
    .sort((a, b) => Math.abs(a.relativeGap) - Math.abs(b.relativeGap));

  const fastest = approaching[0];

  if (!fastest) {
    if (hideWhenClear) return null;
    return (
      <div
        data-theme-mode={theme.mode}
        className="w-full h-full border px-4 flex items-center justify-between text-slate-400 text-xs"
        style={{
          backgroundColor: `rgba(${theme.bgRgb}, ${theme.effectiveOpacity * 0.8})`,
          borderColor: theme.borderColor,
          borderRadius: `${theme.borderRadius}px`,
        }}
      >
        <span className="font-semibold uppercase tracking-wider">Traffic Warning</span>
        <span className="font-mono text-emerald-400">AUCUNE APPROCHE RAPIDE</span>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full border-2 border-blue-400 bg-blue-600/90 px-4 flex items-center justify-between text-white shadow-2xl animate-pulse tabular-nums"
      style={{
        opacity: theme.effectiveOpacity,
        borderRadius: `${theme.borderRadius}px`,
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertTriangle className="w-6 h-6 text-amber-300 shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-black uppercase tracking-wider">
            CLASSE {fastest.className} EN APPROCHE
          </div>
          {showCarNumber && (
            <div className="text-[11px] text-blue-100 truncate">
              #{fastest.carNumber} {fastest.shortName}
            </div>
          )}
        </div>
      </div>

      <div className="font-mono text-xl font-black text-amber-300 shrink-0">
        {formatGap(fastest.relativeGap, true)}s
      </div>
    </div>
  );
};
