import React from 'react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const SideBarsWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const barWidth = Number(s.barWidth ?? 16);
  const glowIntensity = Number(s.glowIntensity ?? 1.0);
  const hideWhenClear = s.hideWhenClear === true;

  const clr = telemetry.player.carLeftRight;
  const left = clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const right = clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';
  const twoLeft = clr === 'twoCarsLeft';
  const twoRight = clr === 'twoCarsRight';

  if (hideWhenClear && !left && !right) {
    return null;
  }

  const glowPx = Math.round(22 * glowIntensity);

  return (
    <div
      className="w-full h-full flex items-center justify-between pointer-events-none px-1"
      style={{ opacity: theme.effectiveOpacity }}
    >
      <div
        className={`h-[78%] rounded-full transition-all duration-100 ${
          left
            ? twoLeft
              ? 'bg-red-500 animate-pulse-fast'
              : 'bg-amber-400'
            : 'bg-white/[0.06] border border-white/10'
        }`}
        style={{
          width: `${barWidth}px`,
          boxShadow: left
            ? `0 0 ${glowPx}px ${twoLeft ? '#ef4444' : '#f59e0b'}`
            : undefined,
        }}
      />

      <div
        className={`h-[78%] rounded-full transition-all duration-100 ${
          right
            ? twoRight
              ? 'bg-red-500 animate-pulse-fast'
              : 'bg-amber-400'
            : 'bg-white/[0.06] border border-white/10'
        }`}
        style={{
          width: `${barWidth}px`,
          boxShadow: right
            ? `0 0 ${glowPx}px ${twoRight ? '#ef4444' : '#f59e0b'}`
            : undefined,
        }}
      />
    </div>
  );
};
