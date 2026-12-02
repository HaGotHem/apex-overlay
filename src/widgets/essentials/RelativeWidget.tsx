import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGap, formatIRating, getLicenseColor } from '../../utils/format';
import type { WidgetProps } from '../types';

export const RelativeWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const s = widgetConfig.settings;
  const carsAhead = Number(s.carsAhead ?? 4);
  const carsBehind = Number(s.carsBehind ?? 4);
  const showLicense = s.showLicense !== false;
  const showIRating = s.showIRating !== false;
  const showCarNumber = s.showCarNumber !== false;
  const showClassBar = s.showClassBar !== false;
  const highlightLapped = s.highlightLapped !== false;

  const rel = telemetry.relative;
  const playerIdx = rel.findIndex((d) => d.isPlayer);
  const slice =
    playerIdx >= 0
      ? rel.slice(Math.max(0, playerIdx - carsAhead), playerIdx + carsBehind + 1)
      : rel.slice(0, carsAhead + carsBehind + 1);

  return (
    <OverlayCard
      title="Relative"
      noPadding
      badge={
        <span className="text-[10px] font-mono text-slate-400 tabular-nums">
          P{telemetry.player.classPosition}/{telemetry.player.totalClassCars} {telemetry.player.className}
        </span>
      }
    >
      <div className="w-full h-full flex flex-col justify-center divide-y divide-white/[0.05]">
        {slice.map((d) => {
          let rowTextClass = 'text-slate-100';
          if (d.isPlayer) rowTextClass = 'text-amber-300 font-bold';
          else if (highlightLapped && d.lapDeltaToPlayer > 0) rowTextClass = 'text-rose-400';
          else if (highlightLapped && d.lapDeltaToPlayer < 0) rowTextClass = 'text-sky-400';

          return (
            <div
              key={d.carIdx}
              className={`grid items-center gap-1.5 px-2.5 py-1.5 text-[11px] tabular-nums ${
                showCarNumber
                  ? 'grid-cols-[26px_34px_1fr_84px_56px]'
                  : 'grid-cols-[26px_1fr_84px_56px]'
              } ${
                d.isPlayer
                  ? 'bg-cyan-500/20 border-y border-cyan-400/40'
                  : d.onPitRoad
                  ? 'opacity-55'
                  : ''
              }`}
            >
              <div className="flex items-center gap-1">
                {showClassBar && (
                  <span
                    className="w-1 h-4 rounded-sm shrink-0"
                    style={{ backgroundColor: d.classColor }}
                  />
                )}
                <span className="font-mono text-[10px] text-slate-300">P{d.classPosition}</span>
              </div>

              {showCarNumber && (
                <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-white/10 text-center text-slate-200">
                  #{d.carNumber}
                </span>
              )}

              <div className="min-w-0 flex items-center gap-1.5">
                <span className={`truncate ${rowTextClass}`}>{d.shortName}</span>
                {d.onPitRoad && (
                  <span className="text-[9px] px-1 rounded bg-amber-500/25 text-amber-300 font-bold">
                    PIT
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-1">
                {showLicense && (
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white font-mono"
                    style={{ backgroundColor: getLicenseColor(d.licenseLevel) }}
                  >
                    {d.licenseLevel.slice(0, 5)}
                  </span>
                )}
                {showIRating && (
                  <span className="font-mono text-[10px] text-slate-300">
                    {formatIRating(d.iRating)}
                  </span>
                )}
              </div>

              <span
                className={`font-mono text-[11px] font-bold text-right ${
                  d.isPlayer
                    ? 'text-cyan-300'
                    : d.relativeGap > 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {d.isPlayer ? '0.0' : formatGap(d.relativeGap, true)}
              </span>
            </div>
          );
        })}
      </div>
    </OverlayCard>
  );
};
