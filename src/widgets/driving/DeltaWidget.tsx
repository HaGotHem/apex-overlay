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
  const deltaStyleSetting = String(s.deltaStyle ?? 'bar');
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
  const norm = Math.abs(clamped) / maxRangeSec;
  const barPct = norm * 50;
  const estLap = p.lapBestTime > 0 ? p.lapBestTime + delta : 0;

  const isLight = theme.mode === 'light';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';
  const refLabel =
    refMode === 'optimal' ? 'OPT' : refMode === 'session' ? 'SESS' : 'BEST';

  if (deltaStyleSetting === 'pod') {
    const radius = 21;
    const circumference = 2 * Math.PI * radius;
    const arcLen = Math.max(4, norm * (circumference * 0.48));
    const dashOffset = isFaster ? arcLen : 0;

    return (
      <OverlayCard>
        <div className="h-full flex items-center gap-3 ov-num">
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 56 56" className="w-full h-full">
              <circle
                cx="28"
                cy="28"
                r={radius}
                fill={isLight ? 'rgba(15,23,42,0.06)' : 'rgba(0,0,0,0.45)'}
                stroke={isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.1)'}
                strokeWidth="4.5"
              />
              <circle
                cx="28"
                cy="28"
                r={radius}
                fill="none"
                stroke={deltaColor}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={`${arcLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 28 28)"
              />
              <line x1="28" y1="3" x2="28" y2="9" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-[7px] font-bold uppercase tracking-wider text-slate-400">
                {refLabel}
              </span>
              <span className="text-[10.5px] font-black mt-0.5" style={{ color: deltaColor }}>
                {formatDelta(delta)}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 h-full flex flex-col justify-between py-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-2xl font-black leading-none" style={{ color: deltaColor }}>
                {formatDelta(delta)}
              </div>
              {showEstLap && (
                <div className="text-right leading-none">
                  <div className="text-[11.5px] font-extrabold">{formatLapTime(estLap)}</div>
                  {p.lapBestTime > 0 && (
                    <div className={`text-[9px] mt-0.5 ${mutedText}`}>
                      Ref {formatLapTime(p.lapBestTime)}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className="relative h-2 rounded-full overflow-hidden ov-recessed"
              style={{
                backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.48)',
              }}
            >
              <div className="absolute left-1/2 top-0 bottom-0 w-[1.5px] -translate-x-1/2 bg-white/75 z-10" />
              <div
                className="absolute top-0 bottom-0"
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

  // Compact horizontal bar mode (clean, zero wasted space, no loud border glow)
  return (
    <OverlayCard noPadding>
      <div className="w-full h-full px-3 py-2 flex flex-col justify-between gap-1.5 ov-num">
        <div className="flex items-baseline justify-between gap-2">
          <span className={`text-[9.5px] uppercase tracking-wider font-bold ${mutedText}`}>
            vs {refLabel}
          </span>

          <span
            className="px-2 py-[2px] rounded-[4px] text-lg font-black leading-none"
            style={{
              color: deltaColor,
              backgroundColor: hexToRgba(deltaColor, 0.14),
            }}
          >
            {formatDelta(delta)}
          </span>

          {showEstLap ? (
            <span className={`text-[10.5px] font-bold ${mutedText}`}>
              <span className={isLight ? 'text-slate-900' : 'text-slate-100'}>
                {formatLapTime(estLap)}
              </span>
            </span>
          ) : (
            <span className="w-8" />
          )}
        </div>

        <div
          className="relative h-2.5 rounded-full overflow-hidden ov-recessed"
          style={{
            backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.52)',
          }}
        >
          <div className="absolute left-1/4 top-0.5 bottom-0.5 w-px bg-white/15 z-10" />
          <div className="absolute left-3/4 top-0.5 bottom-0.5 w-px bg-white/15 z-10" />
          <div className="absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2 bg-white/80 z-10" />
          <div
            className={`absolute top-0 bottom-0 ${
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
