import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { formatGear, formatSpeed } from '../../utils/format';
import type { WidgetProps } from '../types';

export const SpeedGearRpmWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const leds = Math.max(6, Math.min(24, Number(s.ledCount ?? 15)));
  const showRpmNumber = s.showRpmNumber !== false;
  const flashAtShift = s.flashAtShift !== false;

  const speed = formatSpeed(p.speedKmh, config.settings.units);
  const rpmPct = Math.max(0, Math.min(1, p.rpm / Math.max(1000, p.redlineRpm)));
  const shiftNow = p.rpm >= p.shiftRpm;
  const isLight = theme.mode === 'light';

  return (
    <OverlayCard noPadding>
      <div className="w-full h-full flex flex-col justify-between ov-num">
        {/* Full-bleed RPM LED Strip */}
        <div className="flex gap-[2px] px-2 pt-2 shrink-0">
          {Array.from({ length: leds }).map((_, i) => {
            const thresh = (i + 1) / leds;
            const lit = rpmPct >= thresh * 0.92;
            let bg = isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.08)';
            if (lit) {
              if (shiftNow) bg = '#38bdf8';
              else if (i < leds * 0.4) bg = theme.palette.throttle;
              else if (i < leds * 0.75) bg = theme.palette.warn;
              else bg = theme.palette.crit;
            }
            return (
              <span
                key={i}
                className={`flex-1 h-2 rounded-[1.5px] ${
                  lit && shiftNow && flashAtShift && !theme.lowPerformanceMode
                    ? 'animate-pulse-fast'
                    : ''
                }`}
                style={{ backgroundColor: bg }}
              />
            );
          })}
        </div>

        {/* Gear + Hairline Divider + Speed/RPM */}
        <div className="flex-1 min-h-0 flex items-center justify-between px-4 pb-2 pt-1 gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              GEAR
            </span>
            <span
              className="text-[44px] font-black leading-none"
              style={{
                color: shiftNow ? '#38bdf8' : isLight ? '#0f172a' : '#ffffff',
              }}
            >
              {formatGear(p.gear)}
            </span>
          </div>

          <div
            className="h-10 w-px shrink-0"
            style={{
              backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.08)',
            }}
          />

          <div className="text-right leading-none">
            <div className="flex items-baseline justify-end gap-1">
              <span
                className={`text-[30px] font-black leading-none ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                {speed.value}
              </span>
              <span className="text-[9px] font-bold uppercase text-slate-400">
                {speed.unit}
              </span>
            </div>
            {showRpmNumber && (
              <div className="text-[10px] font-semibold text-slate-400 mt-1">
                {Math.round(p.rpm).toLocaleString('fr-FR')} RPM
              </div>
            )}
          </div>
        </div>
      </div>
    </OverlayCard>
  );
};
