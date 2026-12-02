import React from 'react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const SpotterProximityArcsWidget: React.FC<WidgetProps> = ({
  telemetry,
  widgetConfig,
}) => {
  const theme = useWidgetTheme();
  const rangeMeters = Number(widgetConfig.settings.rangeMeters ?? 12);
  const arcThickness = Number(widgetConfig.settings.arcThickness ?? 8);
  const hideWhenClear = widgetConfig.settings.hideWhenClear === true;
  const showDistanceText = widgetConfig.settings.showDistanceText !== false;

  const clr = telemetry.player.carLeftRight;
  const cars = telemetry.radarCars.filter((c) => c.distanceMeters <= rangeMeters);

  const leftCars = cars.filter((c) => c.x < -0.6 && Math.abs(c.y) < rangeMeters * 0.75);
  const rightCars = cars.filter((c) => c.x > 0.6 && Math.abs(c.y) < rangeMeters * 0.75);
  const frontCars = cars.filter((c) => c.y >= 1.5 && Math.abs(c.x) < 2.2);
  const rearCars = cars.filter((c) => c.y <= -1.5 && Math.abs(c.x) < 2.2);

  const hasLeft =
    leftCars.length > 0 || clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const hasRight =
    rightCars.length > 0 || clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';
  const hasFront = frontCars.length > 0;
  const hasRear = rearCars.length > 0;

  if (hideWhenClear && !hasLeft && !hasRight && !hasFront && !hasRear) {
    return null;
  }

  const closest = cars.length
    ? [...cars].sort((a, b) => a.distanceMeters - b.distanceMeters)[0]
    : null;

  const leftColor =
    clr === 'twoCarsLeft' || clr === 'carLeftRight' ? '#ef4444' : hasLeft ? '#f59e0b' : 'rgba(255,255,255,0.08)';
  const rightColor =
    clr === 'twoCarsRight' || clr === 'carLeftRight' ? '#ef4444' : hasRight ? '#f59e0b' : 'rgba(255,255,255,0.08)';
  const frontColor = hasFront ? '#38bdf8' : 'rgba(255,255,255,0.06)';
  const rearColor = hasRear ? '#ef4444' : 'rgba(255,255,255,0.06)';

  return (
    <div
      className="w-full h-full flex items-center justify-center relative pointer-events-none"
      style={{ opacity: theme.effectiveOpacity }}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible">
        {/* Top Arc (Front) */}
        <path
          d="M 32 24 A 42 42 0 0 1 88 24"
          fill="none"
          stroke={frontColor}
          strokeWidth={arcThickness}
          strokeLinecap="round"
        />
        {/* Bottom Arc (Rear) */}
        <path
          d="M 32 96 A 42 42 0 0 0 88 96"
          fill="none"
          stroke={rearColor}
          strokeWidth={arcThickness}
          strokeLinecap="round"
        />
        {/* Left Arc */}
        <path
          d="M 24 88 A 42 42 0 0 1 24 32"
          fill="none"
          stroke={leftColor}
          strokeWidth={arcThickness}
          strokeLinecap="round"
        />
        {/* Right Arc */}
        <path
          d="M 96 32 A 42 42 0 0 1 96 88"
          fill="none"
          stroke={rightColor}
          strokeWidth={arcThickness}
          strokeLinecap="round"
        />

        {showDistanceText && (
          <text
            x="60"
            y="63"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fontFamily="monospace"
            fill={closest ? '#f8fafc' : '#64748b'}
          >
            {closest ? `${closest.distanceMeters.toFixed(1)}m` : 'CLR'}
          </text>
        )}
      </svg>
    </div>
  );
};
