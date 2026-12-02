import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const PedalsWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const showClutch = widgetConfig.settings.showClutch !== false;
  const showSteering = widgetConfig.settings.showSteering !== false;
  const steerDeg = Math.round((p.steeringRad * 180) / Math.PI);

  return (
    <OverlayCard
      title="Pedals"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <div className="flex gap-1">
          {p.absActive && (
            <span className="px-1 rounded text-[9px] font-bold bg-amber-500 text-black animate-pulse-fast">
              ABS
            </span>
          )}
          {p.tcActive && (
            <span className="px-1 rounded text-[9px] font-bold bg-sky-500 text-black animate-pulse-fast">
              TC
            </span>
          )}
        </div>
      }
    >
      <div className="h-full flex items-center justify-between gap-2.5 tabular-nums">
        {/* Vertical bars */}
        <div className="flex-1 h-full flex items-end justify-center gap-2">
          {showClutch && (
            <div className="flex flex-col items-center h-full justify-end gap-1 w-6">
              <span className="text-[9px] font-mono text-slate-400">{Math.round(p.clutch * 100)}</span>
              <div className="w-full flex-1 bg-white/10 rounded overflow-hidden flex items-end">
                <div
                  className="w-full bg-sky-400 transition-all duration-75"
                  style={{ height: `${Math.round(p.clutch * 100)}%` }}
                />
              </div>
              <span className="text-[9px] font-bold text-sky-300">C</span>
            </div>
          )}

          <div className="flex flex-col items-center h-full justify-end gap-1 w-7">
            <span className="text-[9px] font-mono text-slate-300">{Math.round(p.brake * 100)}</span>
            <div className="w-full flex-1 bg-white/10 rounded overflow-hidden flex items-end">
              <div
                className={`w-full transition-all duration-75 ${
                  p.absActive ? 'bg-amber-400' : 'bg-red-500'
                }`}
                style={{ height: `${Math.round(p.brake * 100)}%` }}
              />
            </div>
            <span className="text-[9px] font-bold text-red-400">B</span>
          </div>

          <div className="flex flex-col items-center h-full justify-end gap-1 w-7">
            <span className="text-[9px] font-mono text-slate-300">{Math.round(p.throttle * 100)}</span>
            <div className="w-full flex-1 bg-white/10 rounded overflow-hidden flex items-end">
              <div
                className="w-full bg-emerald-500 transition-all duration-75"
                style={{ height: `${Math.round(p.throttle * 100)}%` }}
              />
            </div>
            <span className="text-[9px] font-bold text-emerald-400">T</span>
          </div>
        </div>

        {/* Steering wheel */}
        {showSteering && (
          <div className="flex flex-col items-center justify-center gap-1 pr-1">
            <svg width="56" height="56" viewBox="0 0 64 64" className="overflow-visible">
              <g transform={`rotate(${-steerDeg} 32 32)`}>
                <circle
                  cx="32"
                  cy="32"
                  r="25"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="6"
                />
                {/* Top center stripe */}
                <line x1="32" y1="4" x2="32" y2="11" stroke="#00d4ff" strokeWidth="4" strokeLinecap="round" />
                {/* Spokes */}
                <line x1="12" y1="32" x2="52" y2="32" stroke="#475569" strokeWidth="4" />
                <line x1="32" y1="32" x2="32" y2="54" stroke="#475569" strokeWidth="4" />
                <circle cx="32" cy="32" r="6" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
              </g>
            </svg>
            <span className="text-[10px] font-mono text-slate-300">{steerDeg}°</span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
