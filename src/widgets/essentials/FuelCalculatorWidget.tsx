import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba } from '../../registry/themes';
import { formatVolume } from '../../utils/format';
import type { WidgetProps } from '../types';

export const FuelCalculatorWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const units = config.settings.units;
  const s = widgetConfig.settings;
  const layoutStyle = String(s.layoutStyle ?? 'matrix');
  const safetyLaps = Number(s.safetyLaps ?? config.settings.fuelSafetyLaps ?? 1.0);
  const mode = String(s.mode ?? 'avg5');
  const lowFuelAlertLaps = Number(s.lowFuelAlertLaps ?? 2.2);
  const showPitRecommendation = s.showPitRecommendation !== false;
  const showPitLedGauge = s.showPitLedGauge !== false;
  const showAutoFuelStatus = s.showAutoFuelStatus !== false;
  const autoFuelCfg = config.settings.autoFuel;

  const avgBurn = p.fuelUseAvg5L > 0 ? p.fuelUseAvg5L : p.fuelUsePerLapL;
  const maxBurn = Math.max(avgBurn * 1.08, p.fuelUseLastLapL, p.fuelUsePerLapL);
  const lastBurn = p.fuelUseLastLapL > 0 ? p.fuelUseLastLapL : avgBurn;

  const burnPerLap =
    mode === 'last' ? lastBurn : mode === 'avg' ? p.fuelUsePerLapL : avgBurn;
  const safetyFuel = safetyLaps * burnPerLap;
  const neededToFinish = p.fuelToFinishL + safetyFuel;
  const refuelAmount = Math.max(0, neededToFinish - p.fuelLevelL);
  const delta = p.fuelLevelL - neededToFinish;
  const lowFuel = p.fuelLapsRemain <= lowFuelAlertLaps;

  const lapsRemainSafe = Math.max(0, telemetry.session.sessionLapsRemain);
  const addFor = (burn: number) =>
    Math.max(0, lapsRemainSafe * burn + safetyLaps * burn - p.fuelLevelL);
  const lapsFor = (burn: number) => (burn > 0.01 ? p.fuelLevelL / burn : 0);

  const isLight = theme.mode === 'light';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';

  const fuelColor = lowFuel
    ? theme.palette.crit
    : p.fuelPct < 25
    ? theme.palette.warn
    : theme.palette.throttle;

  const statusColor = lowFuel
    ? theme.palette.crit
    : delta >= 0
    ? theme.palette.deltaGood
    : theme.palette.warn;

  const topStripeColor =
    theme.id === 'lumina-broadcast'
      ? lowFuel
        ? theme.palette.crit
        : '#cc0000'
      : lowFuel
      ? theme.palette.crit
      : undefined;

  // Segmented LED pit window gauge (12 segments)
  const ledCount = 12;
  const activeLeds = Math.max(0, Math.min(ledCount, Math.round((p.fuelPct / 100) * ledCount)));

  const badgeNode = showPitRecommendation ? (
    <span
      className="text-[9.5px] ov-num font-extrabold px-1.5 py-[1.5px] rounded-[3px] tracking-wide"
      style={{
        backgroundColor: hexToRgba(statusColor, 0.18),
        color: statusColor,
      }}
    >
      {lowFuel
        ? 'BOX NOW'
        : delta >= 0
        ? 'OK FINISH'
        : `ADD ${formatVolume(refuelAmount, units, 1)}`}
    </span>
  ) : undefined;

  return (
    <OverlayCard
      title="Fuel"
      topStripeColor={topStripeColor}
      alertColor={lowFuel ? theme.palette.crit : undefined}
      badge={badgeNode}
      footer={
        <div className={`w-full flex items-center justify-between gap-1 text-[9.5px] ov-num ${mutedText}`}>
          <span>MARGE +{safetyLaps.toFixed(1)} T</span>
          {showAutoFuelStatus && autoFuelCfg?.enabled ? (
            <span
              className="px-1 py-[0.5px] rounded font-bold text-[8.5px]"
              style={{
                backgroundColor: hexToRgba(
                  autoFuelCfg.autoApplyInPits ? theme.palette.deltaGood : theme.accentColor,
                  0.16
                ),
                color: autoFuelCfg.autoApplyInPits ? theme.palette.deltaGood : theme.accentColor,
              }}
            >
              AUTO-FUEL {autoFuelCfg.autoApplyInPits ? 'AUTO' : 'PRÊT'}
            </span>
          ) : (
            <span>COURSE ~{lapsRemainSafe} T</span>
          )}
          <span>PIT {p.pitStopsRemaining}</span>
        </div>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 ov-num">
        {/* Top fuel tank gauge */}
        <div>
          <div className="flex items-baseline justify-between text-[11px] mb-1">
            <span className={`text-[10px] uppercase tracking-wider font-semibold ${mutedText}`}>
              Carburant · {p.fuelLapsRemain.toFixed(1)} T
            </span>
            <span className="font-extrabold">
              {formatVolume(p.fuelLevelL, units, 1)}{' '}
              <span className={`font-normal text-[10px] ${mutedText}`}>
                / {formatVolume(p.fuelMaxL, units, 0)}
              </span>
            </span>
          </div>

          <div
            className="w-full h-2 rounded-full overflow-hidden ov-recessed"
            style={{
              backgroundColor: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(0,0,0,0.48)',
            }}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                theme.surfaceStyle === 'raised-glass' ? 'ov-gloss-bar' : ''
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, p.fuelPct))}%`,
                backgroundColor: fuelColor,
              }}
            />
          </div>
        </div>

        {layoutStyle === 'matrix' ? (
          /* Direct hairline strategy matrix — no nested double-card box */
          <div
            className="border-y"
            style={{
              borderColor: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.06)',
            }}
          >
            <div
              className={`grid grid-cols-[44px_1fr_1fr_1fr] px-1.5 py-1 text-[8.5px] font-bold uppercase tracking-wider border-b ${mutedText}`}
              style={{
                borderColor: isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.05)',
              }}
            >
              <span>Mode</span>
              <span className="text-right">Conso/T</span>
              <span className="text-right">Tours</span>
              <span className="text-right">À ajouter</span>
            </div>

            {[
              { label: 'AVG', burn: avgBurn, active: mode === 'avg5' || mode === 'avg' },
              { label: 'MAX', burn: maxBurn, active: false },
              { label: 'LAST', burn: lastBurn, active: mode === 'last' },
            ].map((row) => {
              const addAmt = addFor(row.burn);
              return (
                <div
                  key={row.label}
                  className="grid grid-cols-[44px_1fr_1fr_1fr] items-center px-1.5 py-[3.5px] text-[10.5px] border-b last:border-b-0"
                  style={{
                    borderColor: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.04)',
                    backgroundColor: row.active ? hexToRgba(theme.accentColor, 0.1) : undefined,
                  }}
                >
                  <span
                    className="text-[9.5px] font-extrabold tracking-wider"
                    style={{ color: row.active ? theme.accentColor : undefined }}
                  >
                    {row.label}
                  </span>
                  <span className="text-right font-semibold">
                    {formatVolume(row.burn, units, 2)}
                  </span>
                  <span className="text-right font-bold" style={{ color: theme.palette.speed }}>
                    {lapsFor(row.burn).toFixed(1)}
                  </span>
                  <span
                    className="text-right font-extrabold"
                    style={{
                      color: addAmt <= 0.05 ? theme.palette.deltaGood : theme.palette.warn,
                    }}
                  >
                    {addAmt <= 0.05 ? 'OK' : `+${formatVolume(addAmt, units, 1)}`}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          /* Compact 4-tile layout */
          <div className="grid grid-cols-4 gap-1.5">
            {[
              {
                label: 'Conso/T',
                value: formatVolume(burnPerLap, units, 2),
                color: undefined,
              },
              {
                label: 'Tours',
                value: p.fuelLapsRemain.toFixed(1),
                color: lowFuel ? theme.palette.crit : theme.palette.speed,
              },
              {
                label: 'Ajouter',
                value: formatVolume(refuelAmount, units, 1),
                color: theme.palette.warn,
              },
              {
                label: 'Delta',
                value: `${delta >= 0 ? '+' : ''}${formatVolume(delta, units, 1)}`,
                color: delta >= 0 ? theme.palette.deltaGood : theme.palette.deltaBad,
              },
            ].map((tile) => (
              <div
                key={tile.label}
                className="rounded-md p-1.5 text-center ov-recessed"
                style={{
                  backgroundColor: isLight ? 'rgba(15,23,42,0.05)' : 'rgba(255,255,255,0.04)',
                }}
              >
                <div className={`text-[8.5px] uppercase font-semibold ${mutedText}`}>
                  {tile.label}
                </div>
                <div className="text-[11.5px] font-extrabold mt-0.5" style={{ color: tile.color }}>
                  {tile.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* RaceLab segmented LED pit-window gauge */}
        {showPitLedGauge && (
          <div className="flex items-center gap-1.5">
            <span className={`text-[8.5px] uppercase font-bold tracking-wider shrink-0 ${mutedText}`}>
              PIT WIN
            </span>
            <div className="flex-1 grid grid-cols-12 gap-[2px]">
              {Array.from({ length: ledCount }).map((_, idx) => {
                const isLit = idx < activeLeds;
                const segColor =
                  idx < 3
                    ? theme.palette.crit
                    : idx < 6
                    ? theme.palette.warn
                    : theme.palette.throttle;
                return (
                  <div
                    key={idx}
                    className="h-2 rounded-[2px] transition-colors"
                    style={{
                      backgroundColor: isLit
                        ? segColor
                        : isLight
                        ? 'rgba(15,23,42,0.12)'
                        : 'rgba(255,255,255,0.09)',
                    }}
                  />
                );
              })}
            </div>
            <span
              className="text-[9.5px] font-extrabold shrink-0"
              style={{ color: delta >= 0 ? theme.palette.deltaGood : theme.palette.deltaBad }}
            >
              {delta >= 0 ? '+' : ''}
              {formatVolume(delta, units, 1)}
            </span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
