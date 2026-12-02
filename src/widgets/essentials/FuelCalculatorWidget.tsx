import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatVolume } from '../../utils/format';
import type { WidgetProps } from '../types';

export const FuelCalculatorWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const units = config.settings.units;
  const s = widgetConfig.settings;
  const safetyLaps = Number(s.safetyLaps ?? config.settings.fuelSafetyLaps ?? 1.0);
  const mode = String(s.mode ?? 'avg5');
  const lowFuelAlertLaps = Number(s.lowFuelAlertLaps ?? 2.2);
  const showPitRecommendation = s.showPitRecommendation !== false;

  const burnPerLap =
    mode === 'last' ? p.fuelUseLastLapL : mode === 'avg' ? p.fuelUsePerLapL : p.fuelUseAvg5L;
  const safetyFuel = safetyLaps * burnPerLap;
  const neededToFinish = p.fuelToFinishL + safetyFuel;
  const refuelAmount = Math.max(0, neededToFinish - p.fuelLevelL);
  const delta = p.fuelLevelL - neededToFinish;
  const lowFuel = p.fuelLapsRemain <= lowFuelAlertLaps;

  return (
    <OverlayCard
      title="Fuel Calculator"
      alertColor={lowFuel ? '#ef4444' : undefined}
      badge={
        showPitRecommendation ? (
          <span
            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
              lowFuel
                ? 'bg-red-500/25 text-red-300 animate-pulse'
                : delta >= 0
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {lowFuel ? 'BOX NOW' : delta >= 0 ? 'OK FINISH' : `ADD ${formatVolume(refuelAmount, units, 1)}`}
          </span>
        ) : undefined
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Réservoir</span>
            <span className="font-mono font-bold text-white">
              {formatVolume(p.fuelLevelL, units, 1)}{' '}
              <span className="text-slate-400 font-normal">/ {formatVolume(p.fuelMaxL, units, 0)}</span>
            </span>
          </div>
          <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, p.fuelPct))}%`,
                backgroundColor: lowFuel ? '#ef4444' : p.fuelPct < 25 ? '#f59e0b' : '#22c55e',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5 text-center">
            <div className="text-[9px] uppercase text-slate-400">Conso/T</div>
            <div className="font-mono text-xs font-bold text-slate-100">
              {formatVolume(burnPerLap, units, 2)}
            </div>
          </div>
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5 text-center">
            <div className="text-[9px] uppercase text-slate-400">Tours fuel</div>
            <div
              className={`font-mono text-xs font-bold ${
                lowFuel ? 'text-red-400' : 'text-cyan-300'
              }`}
            >
              {p.fuelLapsRemain.toFixed(1)}
            </div>
          </div>
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5 text-center">
            <div className="text-[9px] uppercase text-slate-400">À ajouter</div>
            <div className="font-mono text-xs font-bold text-amber-300">
              {formatVolume(refuelAmount, units, 1)}
            </div>
          </div>
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5 text-center">
            <div className="text-[9px] uppercase text-slate-400">Delta</div>
            <div
              className={`font-mono text-xs font-bold ${
                delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {delta >= 0 ? '+' : ''}
              {formatVolume(delta, units, 1)}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-white/5 pt-1.5 font-mono">
          <span>Marge: +{safetyLaps.toFixed(1)} T</span>
          <span>Restant: ~{telemetry.session.sessionLapsRemain} T</span>
          <span>Arrêts: {p.pitStopsRemaining}</span>
        </div>
      </div>
    </OverlayCard>
  );
};
