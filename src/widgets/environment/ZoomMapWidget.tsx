import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import {
  buildSvgPath,
  getTrackGeometry,
  ingestTrackRecorderSample,
  sampleTrackPoint,
} from '../../utils/trackPaths';
import type { WidgetProps } from '../types';

export const ZoomMapWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const zoomBox = Number(s.zoomRange ?? 34);
  const showOtherClasses = s.showOtherClasses !== false;
  const showProgressPct = s.showProgressPct !== false;

  ingestTrackRecorderSample(telemetry);
  const geom = getTrackGeometry(telemetry.session.trackName, telemetry.session.trackId);
  const trackPath = buildSvgPath(geom.points, true);
  const playerPt = sampleTrackPoint(geom.points, telemetry.player.lapDistPct);
  const playerClassId = telemetry.drivers.find((d) => d.isPlayer)?.classId;

  return (
    <OverlayCard
      title="Zoom Map"
      badge={
        showProgressPct ? (
          <span className="text-[10px] font-mono text-cyan-300 tabular-nums">
            {Math.round(telemetry.player.lapDistPct * 100)}%
          </span>
        ) : undefined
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
            .filter(
              (d) =>
                !d.isPlayer &&
                !d.isInGarage &&
                (showOtherClasses || d.classId === playerClassId)
            )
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

          <circle cx={playerPt.x} cy={playerPt.y} r="3.4" fill={`${theme.accentColor}48`} />
          <circle
            cx={playerPt.x}
            cy={playerPt.y}
            r="2.1"
            fill={theme.accentColor}
            stroke="#ffffff"
            strokeWidth="0.7"
          />
        </svg>
      </div>
    </OverlayCard>
  );
};
