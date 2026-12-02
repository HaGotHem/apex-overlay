import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { getCardinalDirection } from '../../utils/format';
import type { WidgetProps } from '../types';

export const WindWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const w = telemetry.weather;
  const relativeToCar = widgetConfig.settings.relativeToCar !== false;
  const windAngleRad = relativeToCar ? w.windDirRad - w.carYawRad : w.windDirRad;
  const windDeg = ((windAngleRad * 180) / Math.PI + 360) % 360;
  const speedVal =
    config.settings.units === 'imperial'
      ? `${(w.windSpeedMs * 2.23694).toFixed(1)} mph`
      : `${(w.windSpeedMs * 3.6).toFixed(1)} km/h`;

  return (
    <OverlayCard
      title="Wind"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[9px] font-mono text-slate-400">
          {relativeToCar ? 'REL' : 'ABS'}
        </span>
      }
    >
      <div className="w-full h-full flex flex-col items-center justify-center gap-1 tabular-nums">
        <svg viewBox="0 0 100 100" className="w-24 h-24">
          <circle cx="50" cy="50" r="42" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
          <text x="50" y="16" textAnchor="middle" fontSize="9" fill="#94a3b8" fontWeight="700">
            {relativeToCar ? '▲' : 'N'}
          </text>
          <text x="86" y="53" textAnchor="middle" fontSize="8" fill="#64748b">E</text>
          <text x="50" y="90" textAnchor="middle" fontSize="8" fill="#64748b">S</text>
          <text x="14" y="53" textAnchor="middle" fontSize="8" fill="#64748b">O</text>

          {/* Wind direction arrow */}
          <g transform={`rotate(${windDeg} 50 50)`}>
            <line x1="50" y1="74" x2="50" y2="26" stroke="#38bdf8" strokeWidth="3.2" strokeLinecap="round" />
            <polygon points="50,18 43,31 57,31" fill="#00d4ff" />
          </g>
          <circle cx="50" cy="50" r="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        </svg>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="font-bold text-white">{speedVal}</span>
          <span className="text-cyan-300 font-semibold">
            {getCardinalDirection((w.windDirRad * 180) / Math.PI)}
          </span>
        </div>
      </div>
    </OverlayCard>
  );
};
