import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatDelta, formatLapTime, formatVolume } from '../../utils/format';
import type { WidgetProps } from '../types';

export const LapHistoryWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const s = widgetConfig.settings;
  const maxLaps = Number(s.maxLaps ?? 8);
  const showSectors = s.showSectors !== false;
  const showFuelUsed = s.showFuelUsed !== false;
  const showDelta = s.showDelta !== false;

  const laps = [...telemetry.lapHistory].reverse().slice(0, maxLaps);

  const autoHeight = Boolean(widgetConfig.autoFitHeight);

  return (
    <OverlayCard
      title="Lap History"
      noPadding
      autoHeight={autoHeight}
      badge={
        <span className="text-[10px] font-mono text-emerald-300 tabular-nums">
          Best {formatLapTime(telemetry.player.lapBestTime)}
        </span>
      }
    >
      <div className={`${autoHeight ? '' : 'h-full'} flex flex-col tabular-nums`}>
        <div className="grid grid-cols-[34px_82px_62px_1fr_54px] gap-1 px-2.5 py-1 text-[9px] uppercase text-slate-400 border-b border-white/5 bg-white/[0.02]">
          <span>Tour</span>
          <span>Chrono</span>
          {showDelta ? <span className="text-right">Delta</span> : <span />}
          {showSectors ? <span className="text-center">Secteurs</span> : <span />}
          {showFuelUsed ? <span className="text-right">Fuel</span> : <span />}
        </div>

        <div className={`${autoHeight ? '' : 'flex-1 overflow-y-auto'} divide-y divide-white/[0.04]`}>
          {laps.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              En attente de tours complétés...
            </div>
          ) : (
            laps.map((l) => (
              <div
                key={l.lap}
                className={`grid grid-cols-[34px_82px_62px_1fr_54px] items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono ${
                  l.isBest ? 'bg-purple-500/15 text-purple-200 font-bold' : 'text-slate-200'
                }`}
              >
                <span className="text-slate-400">L{l.lap}</span>
                <span className={l.isBest ? 'text-purple-300' : 'text-white'}>
                  {formatLapTime(l.time)}
                </span>
                {showDelta ? (
                  <span
                    className={`text-right text-[10px] ${
                      l.isBest
                        ? 'text-purple-300'
                        : l.deltaToBest < 0.35
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {l.isBest ? 'BEST' : formatDelta(l.deltaToBest)}
                  </span>
                ) : (
                  <span />
                )}
                {showSectors ? (
                  <span className="text-[9px] text-slate-400 text-center truncate">
                    {l.sectors.map((sec) => sec.toFixed(1)).join(' · ')}
                  </span>
                ) : (
                  <span />
                )}
                {showFuelUsed ? (
                  <span className="text-right text-[10px] text-slate-300">
                    {formatVolume(l.fuelUsed, config.settings.units, 2)}
                  </span>
                ) : (
                  <span />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </OverlayCard>
  );
};
