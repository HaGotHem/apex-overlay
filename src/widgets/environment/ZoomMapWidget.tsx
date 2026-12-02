import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { buildSvgPath, getTrackGeometry, sampleTrackPoint } from '../../utils/trackPaths';
import type { WidgetProps } from '../types';

export const ZoomMapWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const geom = getTrackGeometry(telemetry.session.trackName);
  const trackPath = buildSvgPath(geom.points, true);
  const playerPt = sampleTrackPoint(geom.points, telemetry.player.lapDistPct);
  const zoomBox = 34; // zoomed viewport size around player

  return (
    <OverlayCard
      title="Zoom Map"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-cyan-300 tabular-nums">
          {Math.round(telemetry.player.lapDistPct * 100)}%
        </span>
      }
    >
      <div className="w-full h-full flex items-center justify-center overflow-hidden rounded-lg bg-black/30">
        <svg
          viewBox={`${playerPt.x - zoomBox / 2} ${playerPt.y - zoomBox / 2} ${zoomBox} ${zoomBox}`}
          className="w-full h-full"
        >
          <path
            d={trackPath}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="4.4"
            strokeLinejoin="round"
          />
          <path
            d={trackPath}
            fill="none"
            stroke="#334155"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />

          {telemetry.drivers
            .filter((d) => !d.isPlayer && !d.isInGarage)
            .map((d) => {
              const pt = sampleTrackPoint(geom.points, d.lapDistPct);
              return (
                <circle
                  key={d.carIdx}
                  cx={pt.x}
                  cy={pt.y}
                  r="1.9"
                  fill={d.classColor}
                  stroke="#07090d"
                  strokeWidth="0.5"
                />
              );
            })}

          {/* Player centered */}
          <circle cx={playerPt.x} cy={playerPt.y} r="3.4" fill="rgba(0, 212, 255, 0.28)" />
          <circle
            cx={playerPt.x}
            cy={playerPt.y}
            r="2.1"
            fill="#00d4ff"
            stroke="#ffffff"
            strokeWidth="0.7"
          />
        </svg>
      </div>
    </OverlayCard>
  );
};
