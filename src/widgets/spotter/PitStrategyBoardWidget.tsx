import React from 'react';
import { CheckCircle2, Circle, Wrench } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import { computePitExitPrediction } from '../../utils/crewChiefEngine';
import { formatVolume } from '../../utils/format';
import type { WidgetProps } from '../types';

export const PitStrategyBoardWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const pitLaneLossSec = Number(widgetConfig.settings.pitLaneLossSec ?? 24);
  const showExitPrediction = widgetConfig.settings.showExitPrediction !== false;
  const showTyreChecklist = widgetConfig.settings.showTyreChecklist !== false;
  const showDurationBreakdown = widgetConfig.settings.showDurationBreakdown !== false;

  const p = telemetry.player;
  const units = config.settings.units;
  const pred = computePitExitPrediction(telemetry, pitLaneLossSec);
  const fuelNeeded = Math.max(0, p.pitFuelFillL > 0 ? p.pitFuelFillL : p.fuelToAddL);

  const corners = [
    { key: 'FL', active: p.pitChangeTyres.fl },
    { key: 'FR', active: p.pitChangeTyres.fr },
    { key: 'RL', active: p.pitChangeTyres.rl },
    { key: 'RR', active: p.pitChangeTyres.rr },
  ];

  return (
    <OverlayCard
      title="Pit Strategy Board"
      badge={
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold">
          TOTAL ~{pred.totalPitLossSec.toFixed(1)}s
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        {/* Exit position prediction */}
        {showExitPrediction && (
          <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase text-slate-400 font-mono">
                Sortie des stands estimée
              </div>
              <div className="text-base font-black font-mono text-white">
                P{pred.currentClassPos}{' '}
                <span className="text-slate-500">→</span>{' '}
                <span className="text-amber-300">P{pred.predictedClassPos}</span>
                {pred.positionsLost > 0 && (
                  <span className="text-[10px] text-rose-400 ml-1.5">
                    (-{pred.positionsLost})
                  </span>
                )}
              </div>
            </div>

            <div className="text-right font-mono text-[10px] text-slate-300 leading-tight max-w-[140px]">
              {pred.aheadOnExit && <div className="truncate">▲ {pred.aheadOnExit}</div>}
              {pred.behindOnExit && (
                <div className="truncate text-slate-400">▼ {pred.behindOnExit}</div>
              )}
            </div>
          </div>
        )}

        {/* Service Checklist: Fuel + 4 Tyres */}
        <div className="grid grid-cols-[1.2fr_1fr] gap-2 items-center">
          <div className="rounded-lg bg-white/[0.04] border border-white/5 px-2.5 py-1.5 font-mono">
            <div className="text-[9px] text-slate-400 uppercase">Ravitaillement</div>
            <div className="text-sm font-bold text-amber-300">
              +{formatVolume(fuelNeeded, units, 1)}
            </div>
          </div>

          {showTyreChecklist && (
            <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
              {corners.map((c) => (
                <div
                  key={c.key}
                  className={`rounded py-1 flex flex-col items-center justify-center border ${
                    c.active
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                      : 'bg-white/[0.03] border-white/10 text-slate-500'
                  }`}
                >
                  {c.active ? (
                    <CheckCircle2 className="w-3 h-3 mb-0.5" />
                  ) : (
                    <Circle className="w-3 h-3 mb-0.5" />
                  )}
                  <span className="font-bold text-[9px]">{c.key}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Duration breakdown */}
        {showDurationBreakdown && (
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 border-t border-white/5 pt-1.5">
            <span>Fuel {pred.fuelTimeSec.toFixed(1)}s</span>
            <span>Pneus {pred.tyreTimeSec.toFixed(1)}s</span>
            <span className="flex items-center gap-1">
              <Wrench className="w-3 h-3" /> {pred.repairTimeSec.toFixed(0)}s
            </span>
            <span>Lane {pitLaneLossSec}s</span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
