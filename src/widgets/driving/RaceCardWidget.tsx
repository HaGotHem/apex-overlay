import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const RaceCardWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const s = telemetry.session;
  const incWarn = p.incidents >= p.incidentLimit - 4;

  return (
    <OverlayCard
      title="Race Card"
      accentColor={p.classColor || config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span className="text-[10px] font-mono text-slate-300">SOF {s.sof}</span>
      }
    >
      <div className="h-full grid grid-cols-4 gap-1.5 items-center text-center tabular-nums font-mono">
        <div className="rounded-lg bg-white/[0.05] p-2">
          <div className="text-[9px] text-slate-400">POS</div>
          <div className="text-lg font-black text-white">P{p.classPosition}</div>
          <div className="text-[9px] text-slate-400">/{p.totalClassCars}</div>
        </div>

        <div className="rounded-lg bg-white/[0.05] p-2">
          <div className="text-[9px] text-slate-400">TOUR</div>
          <div className="text-lg font-black text-cyan-300">{p.lap}</div>
          <div className="text-[9px] text-slate-400">/{s.sessionLapsTotal || '∞'}</div>
        </div>

        <div className="rounded-lg bg-white/[0.05] p-2">
          <div className="text-[9px] text-slate-400">INC</div>
          <div className={`text-lg font-black ${incWarn ? 'text-red-400' : 'text-amber-300'}`}>
            {p.incidents}x
          </div>
          <div className="text-[9px] text-slate-400">/{p.incidentLimit}x</div>
        </div>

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
      </div>
    </OverlayCard>
  );
};
