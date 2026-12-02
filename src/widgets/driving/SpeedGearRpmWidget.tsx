import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGear, formatSpeed } from '../../utils/format';
import type { WidgetProps } from '../types';

export const SpeedGearRpmWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const leds = Number(s.ledCount ?? 15);
  const showRpmNumber = s.showRpmNumber !== false;
  const flashAtShift = s.flashAtShift !== false;

  const speed = formatSpeed(p.speedKmh, config.settings.units);
  const rpmPct = Math.max(0, Math.min(1, p.rpm / Math.max(1000, p.redlineRpm)));
  const shiftNow = p.rpm >= p.shiftRpm;

  return (
    <OverlayCard alertColor={shiftNow && flashAtShift ? '#00d4ff' : undefined}>
      <div className="h-full flex flex-col justify-between tabular-nums">
        <div className="flex gap-1 justify-between">
          {Array.from({ length: leds }).map((_, i) => {
            const thresh = (i + 1) / leds;
            const lit = rpmPct >= thresh * 0.92;
            let color = 'bg-slate-800';
            if (lit) {
              if (shiftNow) {
                color = `bg-cyan-400 shadow-[0_0_8px_#00d4ff] ${
                  flashAtShift ? 'animate-pulse-fast' : ''
                }`;
              } else if (i < leds * 0.4) color = 'bg-emerald-400 shadow-[0_0_6px_#22c55e]';
              else if (i < leds * 0.75) color = 'bg-amber-400 shadow-[0_0_6px_#f59e0b]';
              else color = 'bg-red-500 shadow-[0_0_8px_#ef4444]';
            }
            return <span key={i} className={`flex-1 h-2.5 rounded-sm ${color}`} />;
          })}
        </div>

        <div className="flex items-center justify-around my-1">
          <div className="text-center">
            <div className="text-[9px] uppercase text-slate-400 tracking-wider">Gear</div>
            <div
              className={`text-5xl font-black font-mono leading-none ${
                shiftNow ? 'text-cyan-300' : 'text-white'
              }`}
            >
              {formatGear(p.gear)}
            </div>
          </div>

          <div className="h-12 w-px bg-white/10" />

          <div className="text-center">
            <div className="text-[9px] uppercase text-slate-400 tracking-wider">{speed.unit}</div>
            <div className="text-3xl font-black font-mono text-white leading-none">
              {speed.value}
            </div>
            {showRpmNumber && (
              <div className="text-[10px] font-mono text-slate-400 mt-1">
                {Math.round(p.rpm)} RPM
              </div>
            )}
          </div>
        </div>
      </div>
    </OverlayCard>
  );
};
