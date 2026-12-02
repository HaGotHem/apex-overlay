import React from 'react';
import { Award, Flame, Trophy, TrendingUp } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const StreamCountersWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const s = config.settings;
  const opt = widgetConfig.settings;
  const showWins = opt.showWins !== false;
  const showPodiums = opt.showPodiums !== false;
  const showIncidents = opt.showIncidents !== false;
  const showIRating = opt.showIRating !== false;

  const irDelta = s.streamSessionIR + telemetry.player.iRatingGain;
  const colCount =
    Math.max(
      1,
      (showWins ? 1 : 0) + (showPodiums ? 1 : 0) + (showIncidents ? 1 : 0) + (showIRating ? 1 : 0)
    );

  return (
    <OverlayCard title="Stream Counters">
      <div
        className="h-full grid gap-1.5 items-center text-center font-mono tabular-nums"
        style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
      >
        {showWins && (
          <div className="rounded-lg bg-white/[0.04] p-1.5 flex flex-col items-center">
            <Trophy className="w-3.5 h-3.5 text-amber-400 mb-0.5" />
            <div className="text-sm font-black text-white">{s.streamWins}</div>
            <div className="text-[8px] text-slate-400">WINS</div>
          </div>
        )}
        {showPodiums && (
          <div className="rounded-lg bg-white/[0.04] p-1.5 flex flex-col items-center">
            <Award className="w-3.5 h-3.5 text-cyan-400 mb-0.5" />
            <div className="text-sm font-black text-white">{s.streamPodiums}</div>
            <div className="text-[8px] text-slate-400">PODIUMS</div>
          </div>
        )}
        {showIncidents && (
          <div className="rounded-lg bg-white/[0.04] p-1.5 flex flex-col items-center">
            <Flame className="w-3.5 h-3.5 text-rose-400 mb-0.5" />
            <div className="text-sm font-black text-white">{telemetry.player.incidents}x</div>
            <div className="text-[8px] text-slate-400">INC</div>
          </div>
        )}
        {showIRating && (
          <div className="rounded-lg bg-white/[0.04] p-1.5 flex flex-col items-center">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400 mb-0.5" />
            <div
              className={`text-sm font-black ${
                irDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {irDelta >= 0 ? `+${irDelta}` : irDelta}
            </div>
            <div className="text-[8px] text-slate-400">iR DAY</div>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
