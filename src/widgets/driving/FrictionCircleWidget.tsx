import React, { useRef } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const FrictionCircleWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const trailRef = useRef<Array<{ lat: number; lon: number }>>([]);
  const s = widgetConfig.settings;
  const maxG = Number(s.maxG ?? 3.0);
  const trailLength = Math.max(0, Number(s.trailLength ?? 35));
  const showNumericG = s.showNumericG !== false;

  const { latG, longG } = telemetry.player;

  if (trailLength > 0) {
    trailRef.current.push({ lat: latG, lon: longG });
    while (trailRef.current.length > trailLength) trailRef.current.shift();
  } else {
    trailRef.current = [];
  }

  const toCoord = (g: number) => Math.max(-42, Math.min(42, (g / maxG) * 42));
  const dotX = 50 + toCoord(latG);
  const dotY = 50 - toCoord(longG);
  const totalG = Math.hypot(latG, longG);

  return (
    <OverlayCard
      title="Friction Circle"
      badge={
        <span className="text-[10px] font-mono font-bold text-cyan-300 tabular-nums">
          {totalG.toFixed(2)} G
        </span>
      }
    >
      <div className="w-full h-full flex flex-col items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full max-w-[155px] max-h-[155px]">
          {[1, 2, 3].map((g) => {
            const r = (g / maxG) * 42;
            return (
              <circle
                key={g}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="rgba(148,163,184,0.2)"
                strokeWidth="0.8"
                strokeDasharray={g === 3 ? undefined : '2 2'}
              />
            );
          })}
          <line x1="8" y1="50" x2="92" y2="50" stroke="rgba(148,163,184,0.2)" strokeWidth="0.8" />
          <line x1="50" y1="8" x2="50" y2="92" stroke="rgba(148,163,184,0.2)" strokeWidth="0.8" />

          {trailRef.current.map((pt, idx) => {
            const alpha = (idx + 1) / trailRef.current.length;
            return (
              <circle
                key={idx}
                cx={50 + toCoord(pt.lat)}
                cy={50 - toCoord(pt.lon)}
                r={1.4 + alpha * 1.4}
                fill={theme.accentColor}
                opacity={Number((alpha * 0.5).toFixed(2))}
              />
            );
          })}

          <line x1="50" y1="50" x2={dotX} y2={dotY} stroke={theme.accentColor} strokeWidth="1.6" />
          <circle
            cx={dotX}
            cy={dotY}
            r="4.2"
            fill={longG < -0.5 ? '#ef4444' : longG > 0.3 ? '#22c55e' : theme.accentColor}
            stroke="#ffffff"
            strokeWidth="1.2"
          />

          <text x="50" y="7" textAnchor="middle" fontSize="6" fill="#64748b">ACC</text>
          <text x="50" y="98" textAnchor="middle" fontSize="6" fill="#64748b">BRK</text>
        </svg>

        {showNumericG && (
          <div className="flex gap-3 text-[10px] font-mono text-slate-400 tabular-nums">
            <span>LAT {latG.toFixed(2)}g</span>
            <span>LON {longG.toFixed(2)}g</span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
