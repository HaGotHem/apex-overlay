import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatLapTime } from '../../utils/format';
import type { WidgetProps } from '../types';

export const LapTrendWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const laps = telemetry.lapHistory.slice(-12);
  const times = laps.map((l) => l.time);
  const minT = times.length ? Math.min(...times) - 0.3 : 100;
  const maxT = times.length ? Math.max(...times) + 0.3 : 105;
  const span = Math.max(0.5, maxT - minT);

  const w = 300;
  const h = 110;
  const padX = 18;
  const padY = 14;

  const coords = laps.map((l, idx) => {
    const x =
      laps.length === 1
        ? w / 2
        : padX + (idx / (laps.length - 1)) * (w - padX * 2);
    // Lower lap time = higher on graph (faster!)
    const y = padY + ((l.time - minT) / span) * (h - padY * 2);
    return { x, y, lap: l };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const avgY = padY + ((avg - minT) / span) * (h - padY * 2);

  return (
    <OverlayCard
      title="Lap Trend"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-slate-300 tabular-nums">
          Moy {formatLapTime(avg)}
        </span>
      }
    >
      <div className="w-full h-full flex flex-col justify-between">
        {laps.length < 2 ? (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
            Min. 2 tours requis pour la tendance
          </div>
        ) : (
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full flex-1">
            {/* Average line */}
            <line
              x1={padX}
              y1={avgY}
              x2={w - padX}
              y2={avgY}
              stroke="rgba(245, 158, 11, 0.55)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />

            {/* Trend polyline */}
            <polyline
              fill="none"
              stroke={config.settings.accentColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polyline}
            />

            {/* Points */}
            {coords.map((c) => (
              <g key={c.lap.lap}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={c.lap.isBest ? 4.2 : 3}
                  fill={c.lap.isBest ? '#a855f7' : config.settings.accentColor}
                  stroke="#07090d"
                  strokeWidth="1"
                />
                <text
                  x={c.x}
                  y={h - 2}
                  textAnchor="middle"
                  fontSize="7"
                  fill="#64748b"
                  fontFamily="monospace"
                >
                  L{c.lap.lap}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </OverlayCard>
  );
};
