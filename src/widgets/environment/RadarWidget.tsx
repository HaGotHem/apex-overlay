import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const RadarWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const range = Number(widgetConfig.settings.rangeMeters ?? 20);
  const cars = telemetry.radarCars;
  const clr = telemetry.player.carLeftRight;
  const dangerLeft = clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const dangerRight = clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';

  const toPx = (meters: number) => (meters / range) * 44;

  return (
    <OverlayCard
      title="Radar"
      accentColor={dangerLeft || dangerRight ? '#ef4444' : config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-slate-400">{range}m</span>
      }
    >
      <div className="w-full h-full flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full max-w-[175px] max-h-[175px]">
          {/* Range rings */}
          <circle cx="50" cy="50" r="44" fill="rgba(0,0,0,0.28)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.9" />
          <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.7" strokeDasharray="2 2" />
          <circle cx="50" cy="50" r="14" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.7" strokeDasharray="2 2" />
          <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(255,255,255,0.07)" strokeWidth="0.7" />
          <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(255,255,255,0.07)" strokeWidth="0.7" />

          {/* Left / right side danger arcs */}
          {dangerLeft && (
            <path
              d="M 28 24 A 34 34 0 0 0 28 76"
              fill="none"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.9"
            />
          )}
          {dangerRight && (
            <path
              d="M 72 24 A 34 34 0 0 1 72 76"
              fill="none"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.9"
            />
          )}

          {/* Opponent cars */}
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
              </g>
            );
          })}

          {/* Player car in center */}
          <rect
            x="46"
            y="42"
            width="8"
            height="16"
            rx="2.5"
            fill="#00d4ff"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </svg>
      </div>
    </OverlayCard>
  );
};
