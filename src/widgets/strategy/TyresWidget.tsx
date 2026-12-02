import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { TyreCorner } from '../../types/telemetry';
import { formatPressure, formatTemp, getTempColor, getWearColor } from '../../utils/format';
import type { WidgetProps } from '../types';

const TyreBox: React.FC<{
  label: string;
  tyre: TyreCorner;
  units: 'metric' | 'imperial';
}> = ({ label, tyre, units }) => {
  const avgTemp = (tyre.tempL + tyre.tempM + tyre.tempR) / 3;
  return (
    <div className="rounded-lg bg-white/[0.04] border border-white/10 p-2 flex flex-col gap-1.5 tabular-nums">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-bold text-slate-300">{label}</span>
        <span className="font-mono font-bold" style={{ color: getWearColor(tyre.wear) }}>
          {Math.round(tyre.wear)}%
        </span>
      </div>

      {/* 3-zone I/M/O temperature blocks */}
      <div className="grid grid-cols-3 gap-1 h-8">
        {[tyre.tempL, tyre.tempM, tyre.tempR].map((temp, i) => (
          <div
            key={i}
            className="rounded flex items-center justify-center font-mono text-[10px] font-bold text-slate-950"
            style={{ backgroundColor: getTempColor(temp) }}
          >
            {Math.round(units === 'imperial' ? temp * 1.8 + 32 : temp)}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
        <span>{formatTemp(avgTemp, units)}</span>
        <span className="text-slate-200">{formatPressure(tyre.pressureKpa, units)}</span>
      </div>
    </div>
  );
};

export const TyresWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const t = telemetry.player.tyres;
  const units = config.settings.units;

  return (
    <OverlayCard
      title="Tyres"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
            {t.compound}
          </span>
          <span className="text-slate-400">Stint {t.stintLaps}T</span>
        </div>
      }
    >
      <div className="h-full grid grid-cols-2 grid-rows-2 gap-2">
        <TyreBox label="FL" tyre={t.fl} units={units} />
        <TyreBox label="FR" tyre={t.fr} units={units} />
        <TyreBox label="RL" tyre={t.rl} units={units} />
        <TyreBox label="RR" tyre={t.rr} units={units} />
      </div>
    </OverlayCard>
  );
};
