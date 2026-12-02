import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGap, formatIRating, formatLapTime, getLicenseColor } from '../../utils/format';
import type { WidgetProps } from '../types';

export const StandingsWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const maxRows = Number(widgetConfig.settings.maxRows ?? 12);
  const showIRating = widgetConfig.settings.showIRating !== false;
  const showLapTimes = widgetConfig.settings.showLapTimes !== false;
  const showTyres = widgetConfig.settings.showTyres !== false;

  const drivers = telemetry.drivers.slice(0, maxRows);

  return (
    <OverlayCard
      title={`Standings · ${telemetry.session.sessionType}`}
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      noPadding
      badge={
        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-300 tabular-nums">
          <span className="px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 font-semibold">
            SOF {telemetry.session.sof}
          </span>
          <span>
            L{telemetry.player.lap}/{telemetry.session.sessionLapsTotal || '∞'}
          </span>
        </div>
      }
    >
      <div className="w-full h-full overflow-hidden flex flex-col">
        <div className="grid grid-cols-[28px_36px_1fr_54px_46px_54px_62px] gap-1 px-2.5 py-1 text-[9px] uppercase tracking-wider text-slate-400 border-b border-white/5 bg-white/[0.02]">
          <span>P</span>
          <span>#</span>
          <span>Pilote</span>
          {showIRating ? <span className="text-center">Lic / iR</span> : <span />}
          <span className="text-right">Gap</span>
          {showLapTimes ? <span className="text-right">Best</span> : <span />}
          <span className="text-right">Info</span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04]">
          {drivers.map((d) => {
            const licBg = getLicenseColor(d.licenseLevel);
            return (
              <div
                key={d.carIdx}
                className={`grid grid-cols-[28px_36px_1fr_54px_46px_54px_62px] items-center gap-1 px-2.5 py-1 text-[11px] tabular-nums transition-colors ${
                  d.isPlayer
                    ? 'bg-cyan-500/20 text-white font-semibold'
                    : d.onPitRoad
                    ? 'opacity-65 bg-amber-500/5'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                {/* Class Pos + Class bar */}
                <div className="flex items-center gap-1">
                  <span
                    className="w-1 h-4 rounded-sm shrink-0"
                    style={{ backgroundColor: d.classColor }}
                  />
                  <span className="font-mono font-bold text-slate-200">{d.classPosition}</span>
                </div>

                {/* Car Number */}
                <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-white/10 text-center text-slate-200">
                  {d.carNumber}
                </span>

                {/* Driver Name & Car */}
                <div className="min-w-0 flex flex-col leading-tight">
                  <span className="truncate text-slate-100">{d.shortName}</span>
                  <span className="truncate text-[9px] text-slate-400">{d.className} · {d.carName}</span>
                </div>

                {/* License + iRating */}
                {showIRating ? (
                  <div className="flex items-center justify-center gap-1">
                    <span
                      className="text-[9px] font-bold px-1 rounded text-white"
                      style={{ backgroundColor: licBg }}
                    >
                      {d.licenseLevel.charAt(0)}
                    </span>
                    <span className="font-mono text-[10px] text-slate-300">
                      {formatIRating(d.iRating)}
                    </span>
                  </div>
                ) : (
                  <span />
                )}

                {/* Gap */}
                <span className="font-mono text-[10px] text-right text-slate-300">
                  {d.classPosition === 1 ? 'LDR' : `+${formatGap(d.gapToLeader)}`}
                </span>

                {/* Best Lap */}
                {showLapTimes ? (
                  <span className="font-mono text-[10px] text-right text-emerald-300">
                    {d.bestLapTime > 0 ? formatLapTime(d.bestLapTime).slice(0, 8) : '--'}
                  </span>
                ) : (
                  <span />
                )}

                {/* Pit / Tyres */}
                <div className="flex items-center justify-end gap-1">
                  {d.onPitRoad ? (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/25 text-amber-300 border border-amber-400/40">
                      PIT
                    </span>
                  ) : (
                    <>
                      {showTyres && (
                        <span className="w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center border border-white/25 text-slate-200">
                          {d.tyreCompound}
                        </span>
                      )}
                      {d.pitStops > 0 && (
                        <span className="text-[9px] font-mono text-slate-400">
                          {d.pitStops}P
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </OverlayCard>
  );
};
