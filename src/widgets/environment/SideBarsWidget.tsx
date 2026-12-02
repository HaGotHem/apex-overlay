import React from 'react';
import type { WidgetProps } from '../types';

export const SideBarsWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const clr = telemetry.player.carLeftRight;
  const left = clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const right = clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';
  const twoLeft = clr === 'twoCarsLeft';
  const twoRight = clr === 'twoCarsRight';

  return (
    <div
      className="w-full h-full flex items-center justify-between pointer-events-none px-1"
      style={{ opacity: widgetConfig.opacity }}
    >
      {/* Left Bar */}
      <div
        className={`w-4 h-[78%] rounded-full transition-all duration-100 ${
          left
            ? twoLeft
              ? 'bg-red-500 shadow-[0_0_24px_#ef4444] animate-pulse-fast'
              : 'bg-amber-400 shadow-[0_0_22px_#f59e0b]'
            : 'bg-white/[0.06] border border-white/10'
        }`}
      />

      {/* Right Bar */}
      <div
        className={`w-4 h-[78%] rounded-full transition-all duration-100 ${
          right
            ? twoRight
              ? 'bg-red-500 shadow-[0_0_24px_#ef4444] animate-pulse-fast'
              : 'bg-amber-400 shadow-[0_0_22px_#f59e0b]'
            : 'bg-white/[0.06] border border-white/10'
        }`}
      />
    </div>
  );
};
