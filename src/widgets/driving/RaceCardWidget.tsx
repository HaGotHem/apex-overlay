import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const RaceCardWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const p = telemetry.player;
  const s = telemetry.session;
  const opt = widgetConfig.settings;
  const showSOF = opt.showSOF !== false;
  const showIncidents = opt.showIncidents !== false;
  const showIRatingEst = opt.showIRatingEst !== false;
  const showLapCount = opt.showLapCount !== false;

  const incWarn = p.incidents >= p.incidentLimit - 4;
  const colCount =
    1 + (showLapCount ? 1 : 0) + (showIncidents ? 1 : 0) + (showIRatingEst ? 1 : 0);

  return (
    <OverlayCard
      title="Race Card"
      badge={showSOF ? <span className="text-[10px] font-mono text-slate-300">SOF {s.sof}</span> : undefined}
    >
      <div
        className="h-full grid gap-1.5 items-center text-center tabular-nums font-mono"
        style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
      >
        <div className="rounded-lg bg-white/[0.05] p-2">
          <div className="text-[9px] text-slate-400">POS</div>
          <div className="text-lg font-black text-white">P{p.classPosition}</div>
          <div className="text-[9px] text-slate-400">/{p.totalClassCars}</div>
        </div>

        {showLapCount && (
          <div className="rounded-lg bg-white/[0.05] p-2">
            <div className="text-[9px] text-slate-400">TOUR</div>
            <div className="text-lg font-black text-cyan-300">{p.lap}</div>
            <div className="text-[9px] text-slate-400">/{s.sessionLapsTotal || '∞'}</div>
          </div>
        )}

        {showIncidents && (
          <div className="rounded-lg bg-white/[0.05] p-2">
            <div className="text-[9px] text-slate-400">INC</div>
            <div className={`text-lg font-black ${incWarn ? 'text-red-400' : 'text-amber-300'}`}>
              {p.incidents}x
            </div>
            <div className="text-[9px] text-slate-400">/{p.incidentLimit}x</div>
          </div>
        )}

        {showIRatingEst && (
          <div className="rounded-lg bg-white/[0.05] p-2">
            <div className="text-[9px] text-slate-400">iR EST</div>
            <div
              className={`text-lg font-black ${
                p.iRatingGain >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {p.iRatingGain >= 0 ? `+${p.iRatingGain}` : p.iRatingGain}
            </div>
            <div className="text-[9px] text-slate-400">{p.iRating}</div>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
