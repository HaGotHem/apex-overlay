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

export const TrackMapWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const recProgress = ingestTrackRecorderSample(telemetry);
  const geom = getTrackGeometry(telemetry.session.trackName, telemetry.session.trackId);
  const trackPath = buildSvgPath(geom.points, true);
  const pitPath = geom.pitPoints ? buildSvgPath(geom.pitPoints, false) : '';
  const startPt = sampleTrackPoint(geom.points, 0);

  const showNumbers = s.showNumbers !== false;
  const showPitLane = s.showPitLane !== false;
  const dotSize = Number(s.dotSize ?? 3.2);
  const highlightClass = String(s.highlightClass ?? 'all');

  const playerClassId = telemetry.drivers.find((d) => d.isPlayer)?.classId;
  const visibleOthers = telemetry.drivers.filter(
    (d) =>
      !d.isPlayer &&
      !d.isInGarage &&
      (highlightClass !== 'player' || d.classId === playerClassId)
  );

  return (
    <OverlayCard
      title={telemetry.session.trackName}
      badge={
        <div className="flex items-center gap-1.5">
          {recProgress !== null && (
            <span className="px-1 py-[1px] rounded bg-amber-500/20 text-amber-300 text-[8.5px] font-mono font-bold">
              REC {recProgress}%
            </span>
          )}
          {geom.source === 'recorded' && (
            <span className="px-1 py-[1px] rounded bg-emerald-500/20 text-emerald-300 text-[8.5px] font-mono font-bold">
              GPS
            </span>
          )}
          <span className="text-[10px] font-mono text-slate-400">
            {telemetry.session.trackLengthKm.toFixed(2)} km
          </span>
        </div>
      }
    >
      <div className="w-full h-full flex items-center justify-center">
        <svg viewBox="4 6 92 88" className="w-full h-full overflow-visible">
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

          <path
            d={trackPath}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="5.2"
            strokeLinejoin="round"
          />
          <path
            d={trackPath}
            fill="none"
            stroke="#334155"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />

          <circle cx={startPt.x} cy={startPt.y} r="2.2" fill="#ffffff" />

          {visibleOthers.map((d) => {
            const pt = sampleTrackPoint(geom.points, d.lapDistPct);
            return (
              <g key={d.carIdx}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={showNumbers ? dotSize : dotSize * 0.72}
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
                    fontSize={Math.max(2.6, dotSize * 0.95)}
                    fontWeight="700"
                    fill="#ffffff"
                  >
                    {d.carNumber}
                  </text>
                )}
              </g>
            );
          })}

          {(() => {
            const pt = sampleTrackPoint(geom.points, telemetry.player.lapDistPct);
            const r = dotSize * 1.12;
            return (
              <g>
                <circle cx={pt.x} cy={pt.y} r={r * 1.55} fill={`${theme.accentColor}44`} />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={r}
                  fill={theme.accentColor}
                  stroke="#ffffff"
                  strokeWidth="1"
                />
                {showNumbers && (
                  <text
                    x={pt.x}
                    y={pt.y + 1.1}
                    textAnchor="middle"
                    fontSize={Math.max(2.8, dotSize)}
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
