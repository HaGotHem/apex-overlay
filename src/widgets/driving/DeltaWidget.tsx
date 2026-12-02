import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba } from '../../registry/themes';
import { formatDelta, formatLapTime } from '../../utils/format';
import type { WidgetProps } from '../types';

export const DeltaWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const deltaStyleSetting = String(s.deltaStyle ?? 'auto');
  const refMode = String(s.reference ?? 'best');
  const maxRangeSec = Math.max(0.5, Number(s.maxRangeSec ?? 2.0));
  const showEstLap = s.showEstLap !== false;

  const delta =
    refMode === 'optimal'
      ? p.lapDeltaOptimal
      : refMode === 'session'
      ? p.lapDeltaSessionBest
      : p.lapDeltaBest;

  const isFaster = delta <= 0;
  const deltaColor = isFaster ? theme.palette.deltaGood : theme.palette.deltaBad;
  const clamped = Math.max(-maxRangeSec, Math.min(maxRangeSec, delta));
  const norm = Math.abs(clamped) / maxRangeSec; // 0..1
  const barPct = norm * 50;
  const estLap = p.lapBestTime > 0 ? p.lapBestTime + delta : 0;

  const effectiveStyle =
    deltaStyleSetting === 'auto'
      ? theme.id === 'lumina-broadcast'
        ? 'pod'
        : 'bar'
      : deltaStyleSetting;

  const isLight = theme.mode === 'light';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';
  const refLabel =
    refMode === 'optimal' ? 'OPTIMAL' : refMode === 'session' ? 'SESSION' : 'BEST';

  if (effectiveStyle === 'pod') {
    // RaceLab circular analog-digital gauge pod + horizontal bar
    const radius = 23;
    const circumference = 2 * Math.PI * radius;
    const arcLen = Math.max(4, norm * (circumference * 0.48));
    // Faster goes counter-clockwise (left of 12 o'clock), slower goes clockwise (right)
    const dashOffset = isFaster ? arcLen : 0;

    return (
      <OverlayCard alertColor={deltaColor}>
        <div className="h-full flex items-center gap-3 ov-num">
          {/* Circular Gauge Pod */}
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 60 60" className="w-full h-full">
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill={isLight ? 'rgba(15,23,42,0.06)' : 'rgba(0,0,0,0.45)'}
                stroke={isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.12)'}
                strokeWidth="5"
              />
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke={deltaColor}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${arcLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 30 30)"
              />
              {/* 12 o'clock zero tick */}
              <line x1="30" y1="3" x2="30" y2="10" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-[7.5px] font-bold uppercase tracking-wider text-slate-400">
                {refLabel}
              </span>
              <span className="text-[11px] font-black mt-0.5" style={{ color: deltaColor }}>
                {formatDelta(delta)}
              </span>
            </div>
          </div>

          {/* Right metrics + recessed horizontal bar */}
          <div className="flex-1 min-w-0 h-full flex flex-col justify-between py-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className={`text-[8.5px] uppercase tracking-wider font-bold ${mutedText}`}>
                  DELTA vs {refLabel}
                </div>
                <div
                  className="text-2xl font-black leading-none mt-0.5"
                  style={{ color: deltaColor }}
                >
                  {formatDelta(delta)}
                </div>
              </div>

              {showEstLap && (
                <div className="text-right leading-tight">
                  <div className={`text-[8.5px] uppercase tracking-wider font-bold ${mutedText}`}>
                    ESTIMÉ
                  </div>
                  <div className="text-[12px] font-extrabold">
                    {formatLapTime(estLap)}
                  </div>
                  {p.lapBestTime > 0 && (
                    <div className={`text-[9px] ${mutedText}`}>
                      Ref {formatLapTime(p.lapBestTime)}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className="relative h-2.5 rounded-full overflow-hidden ov-recessed"
              style={{
                backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.48)',
              }}
            >
              <div className="absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2 bg-white/75 z-10" />
              <div
                className="absolute top-0 bottom-0 transition-all duration-75"
                style={{
                  left: isFaster ? `${50 - barPct}%` : '50%',
                  width: `${barPct}%`,
                  backgroundColor: deltaColor,
                }}
              />
            </div>
          </div>
        </div>
      </OverlayCard>
    );
  }

  // GO Fast Liquid Glass / P1Doks carved bar + center pill
  return (
    <OverlayCard alertColor={theme.surfaceStyle === 'raised-glass' ? undefined : deltaColor}>
      <div className="h-full flex flex-col justify-between ov-num">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[9.5px] uppercase tracking-wider font-bold ${mutedText}`}>
            vs {refLabel}
          </span>

          <span
            className="px-2.5 py-0.5 rounded-md text-xl font-black leading-none"
            style={{
              color: deltaColor,
              backgroundColor: hexToRgba(deltaColor, 0.14),
              boxShadow: `inset 0 0 0 1px ${hexToRgba(deltaColor, 0.35)}`,
            }}
          >
            {formatDelta(delta)}
          </span>

          {showEstLap ? (
            <span className={`text-[11px] font-bold ${mutedText}`}>
              Est <span className={isLight ? 'text-slate-900' : 'text-slate-100'}>{formatLapTime(estLap)}</span>
            </span>
          ) : (
            <span />
          )}
        </div>

        <div
          className="relative h-3.5 rounded-full overflow-hidden ov-recessed mt-1.5"
          style={{
            backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.52)',
          }}
        >
          <div className="absolute left-1/4 top-0.5 bottom-0.5 w-px bg-white/15 z-10" />
          <div className="absolute left-3/4 top-0.5 bottom-0.5 w-px bg-white/15 z-10" />
          <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-1/2 bg-white/75 z-10" />
          <div
            className={`absolute top-0 bottom-0 transition-all duration-75 ${
              theme.surfaceStyle === 'raised-glass' ? 'ov-gloss-bar' : ''
            }`}
            style={{
              left: isFaster ? `${50 - barPct}%` : '50%',
              width: `${barPct}%`,
              backgroundColor: deltaColor,
            }}
          />
        </div>
      </div>
    </OverlayCard>
  );
};
