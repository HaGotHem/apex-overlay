import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatSpeed } from '../../utils/format';
import type { WidgetProps } from '../types';

export const PitLightsWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const flashOnOverspeed = s.flashOnOverspeed !== false;
  const showSpeedComparison = s.showSpeedComparison !== false;
  const ledCount = Number(s.ledCount ?? 5);

  const speed = formatSpeed(p.speedKmh, config.settings.units);
  const limit = formatSpeed(p.pitSpeedLimitKmh, config.settings.units);
  const overspeed = p.onPitRoad && p.speedKmh > p.pitSpeedLimitKmh + 0.5;
  const active = p.onPitRoad || p.pitLimiterOn;

  return (
    <OverlayCard
      title="Pit Lights & Limiter"
      alertColor={overspeed ? '#ef4444' : active ? '#f59e0b' : undefined}
      badge={
        <span
          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
            overspeed
              ? `bg-red-500 text-white ${flashOnOverspeed ? 'animate-pulse-fast' : ''}`
              : p.pitLimiterOn
              ? 'bg-amber-400 text-black'
              : 'bg-white/10 text-slate-400'
          }`}
        >
          {overspeed ? 'OVERSPEED!' : p.pitLimiterOn ? 'LIMITER ON' : 'STANDBY'}
        </span>
      }
    >
      <div className="h-full flex items-center justify-between gap-3 tabular-nums">
        <div className="flex gap-1.5">
          {Array.from({ length: ledCount }).map((_, i) => {
            let color = 'bg-slate-700/60';
            if (overspeed) {
              color = `bg-red-500 shadow-[0_0_10px_#ef4444] ${
                flashOnOverspeed ? 'animate-pulse-fast' : ''
              }`;
            } else if (p.pitLimiterOn) {
              color =
                i % 2 === 0
                  ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
                  : 'bg-blue-400 shadow-[0_0_8px_#60a5fa]';
            } else if (p.onPitRoad) {
              color = 'bg-emerald-400';
            }
            return <span key={i} className={`w-3.5 h-8 rounded-full ${color}`} />;
          })}
        </div>

        {showSpeedComparison && (
          <div className="flex items-baseline gap-3 font-mono">
            <div className="text-right">
              <div className="text-[9px] uppercase text-slate-400">Vitesse</div>
              <div className={`text-2xl font-black ${overspeed ? 'text-red-400' : 'text-white'}`}>
                {speed.value}
              </div>
            </div>
            <div className="text-slate-600 text-xl">/</div>
            <div>
              <div className="text-[9px] uppercase text-slate-400">Limite ({limit.unit})</div>
              <div className="text-2xl font-black text-amber-300">{limit.value}</div>
            </div>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
