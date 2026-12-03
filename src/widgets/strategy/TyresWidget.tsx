import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba } from '../../registry/themes';
import type { TyreCorner } from '../../types/telemetry';
import { formatPressure, formatTemp, getTempColor, getWearColor } from '../../utils/format';
import type { WidgetProps } from '../types';

const TyreCornerCell: React.FC<{
  label: string;
  tyre: TyreCorner;
  units: 'metric' | 'imperial';
  isLight: boolean;
  showPressures: boolean;
  showWear: boolean;
  showAvgTemp: boolean;
  tempMode: string;
}> = ({
  label,
  tyre,
  units,
  isLight,
  showPressures,
  showWear,
  showAvgTemp,
  tempMode,
}) => {
  const avgTemp = (tyre.tempL + tyre.tempM + tyre.tempR) / 3;
  const wearColor = getWearColor(tyre.wear);

  return (
    <div className="p-2 flex flex-col justify-between gap-1.5 ov-num">
      <div className="flex items-center justify-between text-[10px] leading-none">
        <span className={`font-extrabold tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          {label}
        </span>
        {showWear && (
          <span className="font-black" style={{ color: wearColor }}>
            {Math.round(tyre.wear)}%
          </span>
        )}
      </div>

      {/* Tyre carcass 3-zone vertical strips (I/M/O) or single avg block */}
      {tempMode === 'avg' ? (
        <div
          className="flex-1 min-h-[28px] rounded-[4px] flex items-center justify-center text-xs font-black text-slate-950"
          style={{ backgroundColor: getTempColor(avgTemp) }}
        >
          {formatTemp(avgTemp, units)}
        </div>
      ) : (
        <div className="flex-1 min-h-[28px] grid grid-cols-3 gap-[2px]">
          {[tyre.tempL, tyre.tempM, tyre.tempR].map((temp, i) => (
            <div
              key={i}
              className="rounded-[3px] flex items-center justify-center text-[10px] font-black text-slate-950"
              style={{ backgroundColor: getTempColor(temp) }}
            >
              {Math.round(units === 'imperial' ? temp * 1.8 + 32 : temp)}
            </div>
          ))}
        </div>
      )}

      {(showAvgTemp || showPressures) && (
        <div className="flex items-center justify-between text-[10px] leading-none">
          {showAvgTemp ? (
            <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>
              {formatTemp(avgTemp, units)}
            </span>
          ) : (
            <span />
          )}
          {showPressures && (
            <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
              {formatPressure(tyre.pressureKpa, units)}
            </span>
          )}
        </div>
      )}

      {showWear && (
        <div
          className="h-1 w-full rounded-full overflow-hidden"
          style={{
            backgroundColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.08)',
          }}
        >
          <div
            className="h-full rounded-full"
            style={{ width: `${Math.max(0, Math.min(100, tyre.wear))}%`, backgroundColor: wearColor }}
          />
        </div>
      )}
    </div>
  );
};

export const TyresWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const t = telemetry.player.tyres;
  const units = config.settings.units;
  const s = widgetConfig.settings;
  const showPressures = s.showPressures !== false;
  const showWear = s.showWear !== false;
  const showAvgTemp = s.showAvgTemp !== false;
  const tempMode = String(s.tempMode ?? 'imo');
  const isLight = theme.mode === 'light';
  const dividerColor = isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.06)';

  return (
    <OverlayCard
      title="Tyres"
      noPadding
      badge={
        <div className="flex items-center gap-1.5 text-[9.5px] ov-num">
          <span
            className="px-1.5 py-[1px] rounded-[3px] font-black"
            style={{
              backgroundColor: hexToRgba(theme.palette.warn, 0.2),
              color: theme.palette.warn,
            }}
          >
            {t.compound}
          </span>
          <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>
            Stint {t.stintLaps}T
          </span>
        </div>
      }
    >
      {/* Clean 2x2 chassis grid with hairline dividers — no nested Tailwind cards */}
      <div className="w-full h-full grid grid-cols-2 grid-rows-2">
        <div className="border-r border-b" style={{ borderColor: dividerColor }}>
          <TyreCornerCell
            label="FL"
            tyre={t.fl}
            units={units}
            isLight={isLight}
            showPressures={showPressures}
            showWear={showWear}
            showAvgTemp={showAvgTemp}
            tempMode={tempMode}
          />
        </div>
        <div className="border-b" style={{ borderColor: dividerColor }}>
          <TyreCornerCell
            label="FR"
            tyre={t.fr}
            units={units}
            isLight={isLight}
            showPressures={showPressures}
            showWear={showWear}
            showAvgTemp={showAvgTemp}
            tempMode={tempMode}
          />
        </div>
        <div className="border-r" style={{ borderColor: dividerColor }}>
          <TyreCornerCell
            label="RL"
            tyre={t.rl}
            units={units}
            isLight={isLight}
            showPressures={showPressures}
            showWear={showWear}
            showAvgTemp={showAvgTemp}
            tempMode={tempMode}
          />
        </div>
        <div>
          <TyreCornerCell
            label="RR"
            tyre={t.rr}
            units={units}
            isLight={isLight}
            showPressures={showPressures}
            showWear={showWear}
            showAvgTemp={showAvgTemp}
            tempMode={tempMode}
          />
        </div>
      </div>
    </OverlayCard>
  );
};
