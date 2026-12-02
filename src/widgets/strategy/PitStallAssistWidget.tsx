import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const PitStallAssistWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const dist = telemetry.player.pitStallDistMeters;
  const maxRange = 100;
  const clamped = Math.max(-5, Math.min(maxRange, dist));
  const progress = Math.max(0, Math.min(100, ((maxRange - Math.max(0, clamped)) / maxRange) * 100));

  const status =
    dist < -0.8
      ? { text: 'TROP LONG (RECULEZ)', color: '#ef4444' }
      : Math.abs(dist) <= 1.2
      ? { text: 'STOP BOX!', color: '#22c55e' }
      : dist < 15
      ? { text: 'FREINEZ POUR LE BOX', color: '#f59e0b' }
      : { text: 'APPROCHE DU BOX', color: config.settings.accentColor };

  return (
    <OverlayCard
      title="Pit Stall Assist"
      accentColor={status.color}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono font-bold" style={{ color: status.color }}>
          {status.text}
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400">Distance box</span>
          <span className="text-3xl font-black font-mono" style={{ color: status.color }}>
            {dist >= 0 ? `${dist.toFixed(1)} m` : `${dist.toFixed(1)} m`}
          </span>
        </div>

        {/* Visual approach bar with target zone */}
        <div className="relative h-5 rounded-md bg-white/10 overflow-hidden">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${progress}%`,
              backgroundColor: status.color,
            }}
          />
          <div className="absolute right-0 top-0 bottom-0 w-2 bg-white/90" />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-slate-400">
          <span>100m</span>
          <span>50m</span>
          <span>20m</span>
          <span className="text-white font-bold">BOX 0m</span>
        </div>
      </div>
    </OverlayCard>
  );
};
