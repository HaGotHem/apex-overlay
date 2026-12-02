import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGap, formatLapTime } from '../../utils/format';
import type { WidgetProps } from '../types';

export const BattleWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const s = widgetConfig.settings;
  const showLastLap = s.showLastLap !== false;
  const showBestLap = s.showBestLap === true;
  const closeGapAlertSec = Number(s.closeGapAlertSec ?? 1.0);

  const sameClass = telemetry.drivers
    .filter((d) => d.classId === telemetry.drivers.find((x) => x.isPlayer)?.classId)
    .sort((a, b) => a.classPosition - b.classPosition);

  const playerIndex = sameClass.findIndex((d) => d.isPlayer);
  const ahead = playerIndex > 0 ? sameClass[playerIndex - 1] : null;
  const player = sameClass[playerIndex] ?? null;
  const behind =
    playerIndex >= 0 && playerIndex < sameClass.length - 1 ? sameClass[playerIndex + 1] : null;

  const gapAhead = ahead && player ? Math.max(0, player.gapToLeader - ahead.gapToLeader) : null;
  const gapBehind = behind && player ? Math.max(0, behind.gapToLeader - player.gapToLeader) : null;
  const closeBattle =
    (gapAhead !== null && gapAhead <= closeGapAlertSec) ||
    (gapBehind !== null && gapBehind <= closeGapAlertSec);

  const renderLapInfo = (lastT?: number, bestT?: number) => {
    if (showBestLap && bestT && bestT > 0) return formatLapTime(bestT).slice(0, 8);
    if (showLastLap && lastT && lastT > 0) return formatLapTime(lastT).slice(0, 8);
    return '--';
  };

  return (
    <OverlayCard
      title="Battle"
      alertColor={closeBattle ? '#f59e0b' : undefined}
      badge={
        <span className="text-[10px] font-mono text-amber-300 font-bold">
          {telemetry.player.className} · P{telemetry.player.classPosition}
        </span>
      }
    >
      <div className="h-full grid grid-cols-3 gap-2 items-center tabular-nums">
        <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2 flex flex-col justify-between h-full">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>DEVANT</span>
            <span className="font-mono font-bold text-white">
              {ahead ? `P${ahead.classPosition}` : '--'}
            </span>
          </div>
          <div className="text-xs font-bold text-slate-100 truncate">
            {ahead ? ahead.shortName : 'Leader'}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-emerald-400 font-bold">
              {gapAhead !== null ? `-${formatGap(gapAhead)}s` : '--'}
            </span>
            {(showLastLap || showBestLap) && (
              <span className="text-slate-400">
                {renderLapInfo(ahead?.lastLapTime, ahead?.bestLapTime)}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-cyan-500/15 border border-cyan-400/35 p-2 flex flex-col justify-between h-full text-center">
          <div className="text-[10px] font-mono uppercase text-cyan-300 font-bold">
            VOUS · P{telemetry.player.classPosition}
          </div>
          <div className="text-sm font-black font-mono text-white">
            #{telemetry.player.carNumber}
          </div>
          {(showLastLap || showBestLap) && (
            <div className="text-[10px] font-mono text-slate-200">
              {renderLapInfo(telemetry.player.lapLastTime, telemetry.player.lapBestTime)}
            </div>
          )}
        </div>

        <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2 flex flex-col justify-between h-full">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>DERRIÈRE</span>
            <span className="font-mono font-bold text-white">
              {behind ? `P${behind.classPosition}` : '--'}
            </span>
          </div>
          <div className="text-xs font-bold text-slate-100 truncate">
            {behind ? behind.shortName : 'Dernier'}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-rose-400 font-bold">
              {gapBehind !== null ? `+${formatGap(gapBehind)}s` : '--'}
            </span>
            {(showLastLap || showBestLap) && (
              <span className="text-slate-400">
                {renderLapInfo(behind?.lastLapTime, behind?.bestLapTime)}
              </span>
            )}
          </div>
        </div>
      </div>
    </OverlayCard>
  );
};
