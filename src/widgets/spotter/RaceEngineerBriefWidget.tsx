import React from 'react';
import { Compass } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGap, formatVolume } from '../../utils/format';
import type { WidgetProps } from '../types';

export const RaceEngineerBriefWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const showCatchEstimate = widgetConfig.settings.showCatchEstimate !== false;
  const showFuelTarget = widgetConfig.settings.showFuelTarget !== false;
  const showRecommendation = widgetConfig.settings.showRecommendation !== false;

  const p = telemetry.player;
  const s = telemetry.session;
  const units = config.settings.units;

  // Target fuel burn per lap to reach finish without pit
  const lapsLeft = Math.max(1, s.sessionLapsRemain > 0 ? s.sessionLapsRemain : Math.ceil(p.fuelLapsRemain));
  const fuelTargetPerLap = p.fuelLevelL / lapsLeft;
  const fuelSavingNeeded = p.fuelDeltaL < -0.3 && p.fuelDeltaL > -3.5;

  // Determine Crew Chief tactical directive
  let directive = { label: 'MAINTAIN PACE', sub: 'Rythme régulier optimal', color: '#00d4ff' };
  if (p.pitReqRepairSec > 0 || p.fuelLapsRemain <= 1.8) {
    directive = { label: 'BOX THIS LAP', sub: 'Arrêt obligatoire immédiat', color: '#ef4444' };
  } else if (p.nearestBehindSec !== null && p.nearestBehindSec < 0.8) {
    directive = { label: 'DEFEND LINE', sub: `Pression à -${p.nearestBehindSec.toFixed(1)}s`, color: '#f59e0b' };
  } else if (p.nearestAheadSec !== null && p.nearestAheadSec < 1.3) {
    directive = { label: 'PUSH · ATTACK', sub: `Cible devant à +${p.nearestAheadSec.toFixed(1)}s`, color: '#22c55e' };
  } else if (fuelSavingNeeded) {
    directive = { label: 'LIFT & COAST', sub: 'Économise pour éviter un splash', color: '#f59e0b' };
  }

  // Catch estimate vs car ahead in class
  const sameClass = telemetry.drivers
    .filter((d) => d.classId === telemetry.drivers.find((x) => x.isPlayer)?.classId)
    .sort((a, b) => a.classPosition - b.classPosition);
  const pIdx = sameClass.findIndex((d) => d.isPlayer);
  const ahead = pIdx > 0 ? sameClass[pIdx - 1] : null;
  const playerDriver = pIdx >= 0 ? sameClass[pIdx] : null;
  const gapAhead =
    ahead && playerDriver ? Math.max(0, playerDriver.gapToLeader - ahead.gapToLeader) : null;
  const paceGainPerLap =
    ahead && ahead.lastLapTime > 0 && p.lapLastTime > 0
      ? ahead.lastLapTime - p.lapLastTime
      : 0.25;
  const lapsToCatch =
    gapAhead !== null && paceGainPerLap > 0.05 ? Math.ceil(gapAhead / paceGainPerLap) : null;

  return (
    <OverlayCard
      title="Race Engineer Brief"
      alertColor={directive.label === 'BOX THIS LAP' ? '#ef4444' : undefined}
      badge={
        <span className="flex items-center gap-1 text-[10px] font-mono text-cyan-300">
          <Compass className="w-3 h-3" /> TACTIQUE
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        {showRecommendation && (
          <div
            className="rounded-lg border px-3 py-1.5 flex items-center justify-between"
            style={{
              backgroundColor: `${directive.color}1e`,
              borderColor: `${directive.color}66`,
            }}
          >
            <div>
              <div className="text-[9px] uppercase font-mono text-slate-400">Consigne Ingénieur</div>
              <div className="text-sm font-black tracking-wide" style={{ color: directive.color }}>
                {directive.label}
              </div>
            </div>
            <div className="text-[10px] text-slate-200 text-right max-w-[140px]">
              {directive.sub}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 font-mono">
          {showCatchEstimate && (
            <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2">
              <div className="text-[9px] uppercase text-slate-400">Chasse P{ahead?.classPosition ?? 1}</div>
              <div className="text-xs font-bold text-white mt-0.5">
                {gapAhead !== null ? `${formatGap(gapAhead)}s` : 'Leader'}
              </div>
              <div className="text-[10px] text-emerald-400">
                {lapsToCatch ? `Jonction ~${lapsToCatch} T` : paceGainPerLap < 0 ? 'Écart en hausse' : 'Rythme égal'}
              </div>
            </div>
          )}

          {showFuelTarget && (
            <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2">
              <div className="text-[9px] uppercase text-slate-400">Cible Conso / Tour</div>
              <div className="text-xs font-bold text-amber-300 mt-0.5">
                {formatVolume(fuelTargetPerLap, units, 2)}
              </div>
              <div className="text-[10px] text-slate-400">
                Actuel: {formatVolume(p.fuelUseAvg5L, units, 2)}
              </div>
            </div>
          )}
        </div>
      </div>
    </OverlayCard>
  );
};
