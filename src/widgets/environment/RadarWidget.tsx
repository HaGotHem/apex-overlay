import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const RadarWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const radarStyleSetting = String(s.radarStyle ?? 'auto');
  const range = Number(s.rangeMeters ?? 20);
  const showCarNumbers = s.showCarNumbers !== false;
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

  const effectiveStyle =
    radarStyleSetting === 'auto'
      ? theme.id === 'lumina-broadcast'
        ? 'wings'
        : 'rings'
      : radarStyleSetting;

  const toPx = (meters: number) => (meters / range) * 42;
  const critColor = theme.palette.crit;
  const warnColor = theme.palette.warn;

  // Compute left/right wing proximity intensity (0..1)
  const nearestLeft = cars
    .filter((c) => c.x < -0.5)
    .reduce((min, c) => Math.min(min, c.distanceMeters), range + 1);
  const nearestRight = cars
    .filter((c) => c.x > 0.5)
    .reduce((min, c) => Math.min(min, c.distanceMeters), range + 1);

  const leftIntensity = dangerLeft
    ? 0.95
    : nearestLeft <= range
    ? Math.max(0.18, 1 - nearestLeft / range)
    : 0.08;
  const rightIntensity = dangerRight
    ? 0.95
    : nearestRight <= range
    ? Math.max(0.18, 1 - nearestRight / range)
    : 0.08;

  if (effectiveStyle === 'wings') {
    // RaceLab frameless red-gradient proximity wings radar
    return (
      <OverlayCard frameless>
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 120 110" className="w-full h-full max-w-[220px] max-h-[200px]">
            <defs>
              <linearGradient id="radarWingLeft" x1="1" y1="0.5" x2="0" y2="0.5">
                <stop offset="0%" stopColor={critColor} stopOpacity="0.05" />
                <stop offset="55%" stopColor={critColor} stopOpacity="0.55" />
                <stop offset="100%" stopColor={critColor} stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="radarWingRight" x1="0" y1="0.5" x2="1" y2="0.5">
                <stop offset="0%" stopColor={critColor} stopOpacity="0.05" />
                <stop offset="55%" stopColor={critColor} stopOpacity="0.55" />
                <stop offset="100%" stopColor={critColor} stopOpacity="0.95" />
              </linearGradient>
            </defs>

            {/* Subtle range guidelines */}
            {showGridRings && (
              <g opacity="0.28">
                <ellipse
                  cx="60"
                  cy="55"
                  rx="44"
                  ry="44"
                  fill="rgba(10,12,18,0.42)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="0.8"
                />
                <circle
                  cx="60"
                  cy="55"
                  r="24"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="0.7"
                  strokeDasharray="2 2.5"
                />
                <line x1="60" y1="11" x2="60" y2="99" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7" />
                <line x1="16" y1="55" x2="104" y2="55" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7" />
              </g>
            )}

            {/* Left & Right proximity gradient wings */}
            {showSideArcs && (
              <>
                <path
                  d="M 46 22 C 22 30, 12 42, 12 55 C 12 68, 22 80, 46 88 L 49 77 C 33 72, 26 64, 26 55 C 26 46, 33 38, 49 33 Z"
                  fill="url(#radarWingLeft)"
                  opacity={leftIntensity}
                />
                <path
                  d="M 74 22 C 98 30, 108 42, 108 55 C 108 68, 98 80, 74 88 L 71 77 C 87 72, 94 64, 94 55 C 94 46, 87 38, 71 33 Z"
                  fill="url(#radarWingRight)"
                  opacity={rightIntensity}
                />
              </>
            )}

            {/* Nearby opponent cars */}
            {cars.map((c) => {
              const cx = Math.max(14, Math.min(106, 60 + toPx(c.x)));
              const cy = Math.max(12, Math.min(98, 55 - toPx(c.y)));
              const close = c.distanceMeters < 6;
              const carFill = close ? critColor : c.isFasterClass ? warnColor : c.classColor;
              return (
                <g key={c.carIdx}>
                  <rect
                    x={cx - 4.5}
                    y={cy - 8.5}
                    width="9"
                    height="17"
                    rx="2.6"
                    fill={carFill}
                    stroke="#ffffff"
                    strokeWidth="0.9"
                  />
                  {showCarNumbers && (
                    <text
                      x={cx}
                      y={cy + 1.8}
                      textAnchor="middle"
                      fontSize="5"
                      fontWeight="800"
                      fill="#ffffff"
                    >
                      {c.carNumber}
                    </text>
                  )}
                  {showDistanceLabels && (
                    <text
                      x={cx}
                      y={cy - 10.5}
                      textAnchor="middle"
                      fontSize="4.6"
                      fontWeight="700"
                      fill="#f8fafc"
                    >
                      {c.distanceMeters.toFixed(0)}m
                    </text>
                  )}
                </g>
              );
            })}

            {/* Player Car Silhouette */}
            <g>
              <rect
                x="55"
                y="45.5"
                width="10"
                height="19"
                rx="3"
                fill="#ffffff"
                stroke={theme.accentColor}
                strokeWidth="1.4"
              />
              <path d="M 57.5 52 L 60 48.5 L 62.5 52 Z" fill={theme.accentColor} />
            </g>
          </svg>
        </div>
      </OverlayCard>
    );
  }

  // P1Doks concentric dark oval rings + numbered car capsules
  return (
    <OverlayCard
      title="Radar"
      alertColor={dangerLeft || dangerRight ? critColor : undefined}
      badge={<span className="text-[10px] ov-num font-bold text-slate-400">{range}m</span>}
    >
      <div className="w-full h-full flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full max-w-[185px] max-h-[185px]">
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="rgba(0,0,0,0.36)"
            stroke="rgba(148,163,184,0.24)"
            strokeWidth="1"
          />
          {showGridRings && (
            <>
              <circle
                cx="50"
                cy="50"
                r="30"
                fill="none"
                stroke="rgba(148,163,184,0.16)"
                strokeWidth="0.8"
                strokeDasharray="2.5 2.5"
              />
              <circle
                cx="50"
                cy="50"
                r="16"
                fill="none"
                stroke="rgba(148,163,184,0.18)"
                strokeWidth="0.8"
                strokeDasharray="2 2"
              />
              <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(148,163,184,0.13)" strokeWidth="0.7" />
              <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(148,163,184,0.13)" strokeWidth="0.7" />
            </>
          )}

          {showSideArcs && dangerLeft && (
            <path
              d="M 27 22 A 35 35 0 0 0 27 78"
              fill="none"
              stroke={critColor}
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.92"
            />
          )}
          {showSideArcs && dangerRight && (
            <path
              d="M 73 22 A 35 35 0 0 1 73 78"
              fill="none"
              stroke={critColor}
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.92"
            />
          )}

          {cars.map((c) => {
            const cx = Math.max(10, Math.min(90, 50 + toPx(c.x)));
            const cy = Math.max(10, Math.min(90, 50 - toPx(c.y)));
            const close = c.distanceMeters < 6;
            return (
              <g key={c.carIdx}>
                <rect
                  x={cx - 4.4}
                  y={cy - 8}
                  width="8.8"
                  height="16"
                  rx="2.6"
                  fill={close ? critColor : c.isFasterClass ? warnColor : c.classColor}
                  stroke="#ffffff"
                  strokeWidth="0.85"
                />
                {showCarNumbers && (
                  <text
                    x={cx}
                    y={cy + 1.8}
                    textAnchor="middle"
                    fontSize="4.8"
                    fontWeight="800"
                    fill="#ffffff"
                  >
                    {c.carNumber}
                  </text>
                )}
                {showDistanceLabels && (
                  <text
                    x={cx}
                    y={cy - 10}
                    textAnchor="middle"
                    fontSize="4.5"
                    fontWeight="700"
                    fill="#f8fafc"
                  >
                    {c.distanceMeters.toFixed(0)}m
                  </text>
                )}
              </g>
            );
          })}

          {/* Player car capsule with directional chevron */}
          <rect
            x="45.2"
            y="41.5"
            width="9.6"
            height="17"
            rx="2.8"
            fill={theme.accentColor}
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <path d="M 47.6 48.5 L 50 45 L 52.4 48.5 Z" fill="#ffffff" />
        </svg>
      </div>
    </OverlayCard>
  );
};
