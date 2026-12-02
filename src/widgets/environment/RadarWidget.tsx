import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const RadarWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const range = Number(s.rangeMeters ?? 20);
  const showSideArcs = s.showSideArcs !== false;
  const showDistanceLabels = s.showDistanceLabels === true;
  const showGridRings = s.showGridRings !== false;
  const autoHideWhenClear = s.autoHideWhenClear === true;

  const cars = telemetry.radarCars.filter((c) => c.distanceMeters <= range);
  const clr = telemetry.player.carLeftRight;
  const dangerLeft = clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const dangerRight = clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';

  if (autoHideWhenClear && cars.length === 0 && !dangerLeft && !dangerRight) {
    return null;
  }

  const toPx = (meters: number) => (meters / range) * 44;

  return (
    <OverlayCard
      title="Radar"
      alertColor={dangerLeft || dangerRight ? '#ef4444' : undefined}
      badge={<span className="text-[10px] font-mono text-slate-400">{range}m</span>}
    >
      <div className="w-full h-full flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full max-w-[175px] max-h-[175px]">
          <circle cx="50" cy="50" r="44" fill="rgba(0,0,0,0.28)" stroke="rgba(148,163,184,0.2)" strokeWidth="0.9" />
          {showGridRings && (
            <>
              <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="0.7" strokeDasharray="2 2" />
              <circle cx="50" cy="50" r="14" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="0.7" strokeDasharray="2 2" />
              <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" />
              <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" />
            </>
          )}

          {showSideArcs && dangerLeft && (
            <path
              d="M 28 24 A 34 34 0 0 0 28 76"
              fill="none"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.9"
            />
          )}
          {showSideArcs && dangerRight && (
            <path
              d="M 72 24 A 34 34 0 0 1 72 76"
              fill="none"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.9"
            />
          )}

          {cars.map((c) => {
            const cx = Math.max(10, Math.min(90, 50 + toPx(c.x)));
            const cy = Math.max(10, Math.min(90, 50 - toPx(c.y)));
            const close = c.distanceMeters < 6;
            return (
              <g key={c.carIdx}>
                <rect
                  x={cx - 3.6}
                  y={cy - 7}
                  width="7.2"
                  height="14"
                  rx="2"
                  fill={close ? '#ef4444' : c.isFasterClass ? '#f59e0b' : c.classColor}
                  stroke="#ffffff"
                  strokeWidth="0.8"
                />
                {showDistanceLabels && (
                  <text
                    x={cx}
                    y={cy - 9}
                    textAnchor="middle"
                    fontSize="4.5"
                    fontFamily="monospace"
                    fontWeight="700"
                    fill="#f8fafc"
                  >
                    {c.distanceMeters.toFixed(0)}m
                  </text>
                )}
              </g>
            );
          })}

          <rect
            x="46"
            y="42"
            width="8"
            height="16"
            rx="2.5"
            fill={theme.accentColor}
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </svg>
      </div>
    </OverlayCard>
  );
};
