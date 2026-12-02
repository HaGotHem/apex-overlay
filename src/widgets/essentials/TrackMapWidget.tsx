import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { buildSvgPath, getTrackGeometry, sampleTrackPoint } from '../../utils/trackPaths';
import type { WidgetProps } from '../types';

export const TrackMapWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const geom = getTrackGeometry(telemetry.session.trackName);
  const trackPath = buildSvgPath(geom.points, true);
  const pitPath = geom.pitPoints ? buildSvgPath(geom.pitPoints, false) : '';
  const startPt = sampleTrackPoint(geom.points, 0);
  const showNumbers = widgetConfig.settings.showNumbers !== false;
  const showPitLane = widgetConfig.settings.showPitLane !== false;

  return (
    <OverlayCard
      title={telemetry.session.trackName}
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-slate-400">
          {telemetry.session.trackLengthKm.toFixed(2)} km
        </span>
      }
    >
      <div className="w-full h-full flex items-center justify-center">
        <svg viewBox="4 6 92 88" className="w-full h-full overflow-visible">
          {/* Pit lane */}
          {showPitLane && pitPath && (
            <path
              d={pitPath}
              fill="none"
              stroke="rgba(245, 158, 11, 0.45)"
              strokeWidth="1.6"
              strokeDasharray="2 2"
              strokeLinecap="round"
            />
          )}

          {/* Track outline shadow */}
          <path
            d={trackPath}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="5.2"
            strokeLinejoin="round"
          />
          {/* Track surface */}
          <path
            d={trackPath}
            fill="none"
            stroke="#334155"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />

          {/* Start/Finish marker */}
          <circle cx={startPt.x} cy={startPt.y} r="2.2" fill="#ffffff" />

          {/* Other drivers */}
          {telemetry.drivers
            .filter((d) => !d.isPlayer && !d.isInGarage)
            .map((d) => {
              const pt = sampleTrackPoint(geom.points, d.lapDistPct);
              return (
                <g key={d.carIdx}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={showNumbers ? 3.2 : 2.3}
                    fill={d.classColor}
                    stroke="#07090d"
                    strokeWidth="0.7"
                    opacity={d.onPitRoad ? 0.5 : 0.95}
                  />
                  {showNumbers && (
                    <text
                      x={pt.x}
                      y={pt.y + 1.1}
                      textAnchor="middle"
                      fontSize="3.1"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      {d.carNumber}
                    </text>
                  )}
                </g>
              );
            })}

          {/* Player marker on top */}
          {(() => {
            const pt = sampleTrackPoint(geom.points, telemetry.player.lapDistPct);
            return (
              <g>
                <circle cx={pt.x} cy={pt.y} r="5.5" fill="rgba(0, 212, 255, 0.28)" />
                <circle cx={pt.x} cy={pt.y} r="3.6" fill="#00d4ff" stroke="#ffffff" strokeWidth="1" />
                {showNumbers && (
                  <text
                    x={pt.x}
                    y={pt.y + 1.1}
                    textAnchor="middle"
                    fontSize="3.2"
                    fontWeight="800"
                    fill="#020617"
                  >
                    {telemetry.player.carNumber}
                  </text>
                )}
              </g>
            );
          })()}
        </svg>
      </div>
    </OverlayCard>
  );
};
