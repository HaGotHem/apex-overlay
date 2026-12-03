import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba, type ResolvedTheme } from '../../registry/themes';
import type { TyreCorner } from '../../types/telemetry';
import {
  formatClock,
  formatDelta,
  formatGap,
  formatGear,
  formatLapTime,
  formatPressure,
  formatSpeed,
  formatTemp,
  formatVolume,
  getTempColor,
  getWearColor,
} from '../../utils/format';
import { PitWallFlagChip } from '../shared/overlayPrimitives';
import type { WidgetProps } from '../types';

type MfmKind = 'timing' | 'fuel' | 'tyres' | 'relative' | 'engine';

function getSideLedColor(
  side: 'left' | 'right',
  clr: string,
  flag: string,
  palette: ResolvedTheme['palette']
): string | null {
  const spotterLeft = clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const spotterRight = clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';
  if ((side === 'left' && spotterLeft) || (side === 'right' && spotterRight)) {
    return palette.crit;
  }
  switch (flag) {
    case 'yellow':
    case 'yellowWaving':
    case 'caution':
    case 'debris':
      return '#facc15';
    case 'blue':
      return '#3b82f6';
    case 'red':
    case 'black':
      return '#ef4444';
    case 'repair':
    case 'furled':
      return '#f97316';
    case 'white':
    case 'checkered':
      return '#f8fafc';
    default:
      return null;
  }
}

const MiniTyreCell: React.FC<{
  label: string;
  tyre: TyreCorner;
  units: 'metric' | 'imperial';
}> = ({ label, tyre, units }) => {
  const avg = (tyre.tempL + tyre.tempM + tyre.tempR) / 3;
  return (
    <div className="bg-[#15181e] rounded-[3px] px-1.5 py-1 flex flex-col justify-between border border-white/[0.05]">
      <div className="flex items-center justify-between text-[8.5px] leading-none">
        <span className="font-bold text-slate-400">{label}</span>
        <span className="font-bold ov-num" style={{ color: getWearColor(tyre.wear) }}>
          {Math.round(tyre.wear)}%
        </span>
      </div>
      <div className="grid grid-cols-3 gap-[2px] my-1">
        {[tyre.tempL, tyre.tempM, tyre.tempR].map((t, i) => (
          <div
            key={i}
            className="h-2.5 rounded-[1.5px]"
            style={{ backgroundColor: getTempColor(t) }}
            title={`${Math.round(t)}°C`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[9px] ov-num leading-none">
        <span className="font-bold text-slate-200">{formatTemp(avg, units)}</span>
        <span className="text-slate-400">{formatPressure(tyre.pressureKpa, units)}</span>
      </div>
    </div>
  );
};

export const RaceDashboardWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const sess = telemetry.session;
  const units = config.settings.units;
  const s = widgetConfig.settings;

  const leftModule = String(s.leftModule ?? 'timing') as MfmKind;
  const rightModule = String(s.rightModule ?? 'fuel') as MfmKind;
  const deltaRef = String(s.deltaReference ?? 'best');
  const autoPitMode = s.autoPitMode !== false;
  const showSideLeds = s.showSideLeds !== false;
  const showElectronicsBar = s.showElectronicsBar !== false;
  const showPedalStrips = s.showPedalStrips !== false;
  const leds = Math.max(8, Math.min(24, Number(s.ledCount ?? 18)));

  const speed = formatSpeed(p.speedKmh, units);
  const pitLimitDisplay = formatSpeed(p.pitSpeedLimitKmh, units);
  const rpmPct = Math.max(0, Math.min(1, p.rpm / Math.max(1000, p.redlineRpm)));
  const shiftNow = p.rpm >= p.shiftRpm;

  const delta =
    deltaRef === 'optimal'
      ? p.lapDeltaOptimal
      : deltaRef === 'session'
      ? p.lapDeltaSessionBest
      : p.lapDeltaBest;
  const isFaster = delta <= 0;
  const deltaColor = isFaster ? theme.palette.deltaGood : theme.palette.deltaBad;
  const deltaBarPct = Math.min(50, (Math.abs(delta) / 2.0) * 50);
  const estLap = p.lapBestTime > 0 ? p.lapBestTime + delta : 0;

  const leftLedCol = getSideLedColor('left', p.carLeftRight, sess.activeFlag, theme.palette);
  const rightLedCol = getSideLedColor('right', p.carLeftRight, sess.activeFlag, theme.palette);

  const inPitDisplay = autoPitMode && (p.onPitRoad || p.pitLimiterOn);
  const pitOverspeed = p.speedKmh > p.pitSpeedLimitKmh + 0.5;

  const relIdx = telemetry.relative.findIndex((d) => d.isPlayer);
  const aheadCar = relIdx > 0 ? telemetry.relative[relIdx - 1] : null;
  const behindCar =
    relIdx >= 0 && relIdx + 1 < telemetry.relative.length ? telemetry.relative[relIdx + 1] : null;

  const isSessionBest =
    p.lapBestTime > 5 &&
    sess.sessionBestLapTime &&
    sess.sessionBestLapTime > 5 &&
    Math.abs(p.lapBestTime - sess.sessionBestLapTime) < 0.005;

  const renderMfmModule = (kind: MfmKind) => {
    if (kind === 'timing') {
      return (
        <div className="h-full bg-[#101216] rounded-[4px] border border-white/[0.06] p-2 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
            <span>Timing</span>
            <span className="ov-num text-slate-400">
              {deltaRef === 'optimal' ? 'OPT' : deltaRef === 'session' ? 'SESS' : 'BEST'}
            </span>
          </div>

          <div className="space-y-1 ov-num">
            <div className="flex items-baseline justify-between">
              <span className="text-[9px] text-slate-400 font-semibold">LAST</span>
              <span className="text-[12px] font-bold text-white">
                {formatLapTime(p.lapLastTime)}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-[9px] text-slate-400 font-semibold">BEST</span>
              <span
                className="text-[12px] font-extrabold"
                style={{ color: isSessionBest ? theme.palette.fastest : theme.palette.deltaGood }}
              >
                {formatLapTime(p.lapBestTime)}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-[9px] text-slate-400 font-semibold">EST</span>
              <span className="text-[11.5px] font-bold text-slate-200">
                {formatLapTime(estLap)}
              </span>
            </div>
          </div>

          <div className="pt-1.5 border-t border-white/[0.06] space-y-1 text-[10px] ov-num">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[8.5px] uppercase text-slate-500">Devant</span>
              {aheadCar ? (
                <span className="truncate font-semibold text-slate-200">
                  #{aheadCar.carNumber}{' '}
                  <span style={{ color: theme.palette.deltaGood }}>
                    {formatGap(aheadCar.relativeGap, true)}
                  </span>
                </span>
              ) : (
                <span className="text-slate-600">—</span>
              )}
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[8.5px] uppercase text-slate-500">Derrière</span>
              {behindCar ? (
                <span className="truncate font-semibold text-slate-200">
                  #{behindCar.carNumber}{' '}
                  <span style={{ color: theme.palette.deltaBad }}>
                    {formatGap(behindCar.relativeGap, true)}
                  </span>
                </span>
              ) : (
                <span className="text-slate-600">—</span>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (kind === 'fuel') {
      const safetyLaps = config.settings.fuelSafetyLaps ?? 1;
      const burn = p.fuelUseAvg5L > 0 ? p.fuelUseAvg5L : p.fuelUsePerLapL;
      const needed = p.fuelToFinishL + safetyLaps * burn;
      const toAdd = Math.max(0, needed - p.fuelLevelL);
      const lowFuel = p.fuelLapsRemain <= 2.2;
      const segs = 14;
      const litSegs = Math.max(0, Math.min(segs, Math.round((p.fuelPct / 100) * segs)));

      return (
        <div className="h-full bg-[#101216] rounded-[4px] border border-white/[0.06] p-2 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
            <span>Fuel &amp; Stratégie</span>
            <span
              className="px-1.5 py-[1px] rounded-[3px] ov-num font-black"
              style={{
                backgroundColor: hexToRgba(
                  lowFuel ? theme.palette.crit : toAdd <= 0.1 ? theme.palette.deltaGood : theme.palette.warn,
                  0.18
                ),
                color: lowFuel
                  ? theme.palette.crit
                  : toAdd <= 0.1
                  ? theme.palette.deltaGood
                  : theme.palette.warn,
              }}
            >
              {lowFuel ? 'BOX' : toAdd <= 0.1 ? 'OK' : `+${formatVolume(toAdd, units, 1)}`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 ov-num">
            <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
              <div className="text-[8px] uppercase text-slate-500">Restant</div>
              <div className="text-[13px] font-black text-amber-300 leading-tight mt-0.5">
                {formatVolume(p.fuelLevelL, units, 1)}
              </div>
            </div>
            <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
              <div className="text-[8px] uppercase text-slate-500">Tours</div>
              <div
                className="text-[13px] font-black leading-tight mt-0.5"
                style={{ color: lowFuel ? theme.palette.crit : theme.palette.speed }}
              >
                {p.fuelLapsRemain.toFixed(1)}
              </div>
            </div>
            <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
              <div className="text-[8px] uppercase text-slate-500">Conso / T</div>
              <div className="text-[11.5px] font-bold text-slate-100 leading-tight mt-0.5">
                {formatVolume(burn, units, 2)}
              </div>
            </div>
            <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
              <div className="text-[8px] uppercase text-slate-500">Ajouter</div>
              <div
                className="text-[11.5px] font-bold leading-tight mt-0.5"
                style={{ color: toAdd <= 0.1 ? theme.palette.deltaGood : theme.palette.warn }}
              >
                {toAdd <= 0.1 ? '0.0' : `+${formatVolume(toAdd, units, 1)}`}
              </div>
            </div>
          </div>

          {/* Segmented fuel tank gauge */}
          <div className="space-y-1">
            <div className="grid grid-cols-14 gap-[2px]" style={{ gridTemplateColumns: `repeat(${segs}, 1fr)` }}>
              {Array.from({ length: segs }).map((_, i) => (
                <span
                  key={i}
                  className="h-1.5 rounded-[1px]"
                  style={{
                    backgroundColor:
                      i < litSegs
                        ? i < 3
                          ? theme.palette.crit
                          : i < 6
                          ? theme.palette.warn
                          : theme.palette.throttle
                        : 'rgba(255,255,255,0.08)',
                  }}
                />
              ))}
            </div>
            <div className="flex justify-between text-[8.5px] ov-num text-slate-500">
              <span>{Math.round(p.fuelPct)}%</span>
              <span>PIT {p.pitStopsRemaining} · MARGE +{safetyLaps.toFixed(1)}T</span>
            </div>
          </div>
        </div>
      );
    }

    if (kind === 'tyres') {
      return (
        <div className="h-full bg-[#101216] rounded-[4px] border border-white/[0.06] p-1.5 flex flex-col justify-between">
          <div className="flex items-center justify-between px-0.5 text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
            <span>Pneus</span>
            <span className="ov-num text-slate-300">
              {p.tyres.compound} · {p.tyres.stintLaps}T
            </span>
          </div>
          <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-1 mt-1">
            <MiniTyreCell label="FL" tyre={p.tyres.fl} units={units} />
            <MiniTyreCell label="FR" tyre={p.tyres.fr} units={units} />
            <MiniTyreCell label="RL" tyre={p.tyres.rl} units={units} />
            <MiniTyreCell label="RR" tyre={p.tyres.rr} units={units} />
          </div>
        </div>
      );
    }

    if (kind === 'relative') {
      const start = Math.max(0, relIdx - 2);
      const slice = telemetry.relative.slice(start, start + 5);
      return (
        <div className="h-full bg-[#101216] rounded-[4px] border border-white/[0.06] p-1.5 flex flex-col justify-between">
          <div className="flex items-center justify-between px-0.5 text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
            <span>Relatif</span>
            <span className="ov-num text-slate-400">
              P{p.classPosition}/{p.totalClassCars}
            </span>
          </div>
          <div className="flex-1 flex flex-col justify-center gap-[3px] mt-1 ov-num">
            {slice.map((d) => (
              <div
                key={d.carIdx}
                className="flex items-center justify-between px-1.5 py-[3px] rounded-[3px] text-[10px]"
                style={{
                  backgroundColor: d.isPlayer ? hexToRgba(theme.accentColor, 0.22) : '#15181e',
                  borderLeft: `2.5px solid ${d.classColor}`,
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[9px] text-slate-400 font-bold w-6">#{d.carNumber}</span>
                  <span
                    className={`truncate ${
                      d.isPlayer ? 'font-bold text-white' : 'font-medium text-slate-200'
                    }`}
                  >
                    {d.shortName}
                  </span>
                </div>
                <span
                  className="font-bold shrink-0 ml-1"
                  style={{
                    color: d.isPlayer
                      ? '#ffffff'
                      : d.relativeGap > 0
                      ? theme.palette.deltaGood
                      : theme.palette.deltaBad,
                  }}
                >
                  {d.isPlayer ? '0.0' : formatGap(d.relativeGap, true)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // 'engine'
    const oilVal = telemetry.rawValues.oilTemp?.value ?? '--';
    const waterVal = telemetry.rawValues.waterTemp?.value ?? '--';
    const fuelPressVal = telemetry.rawValues.fuelPress?.value ?? '--';
    const voltVal = telemetry.rawValues.voltage?.value ?? '--';
    const maxDmg = Math.round(
      Math.max(p.damage.front, p.damage.rear, p.damage.left, p.damage.right, p.damage.aero) * 100
    );

    return (
      <div className="h-full bg-[#101216] rounded-[4px] border border-white/[0.06] p-2 flex flex-col justify-between">
        <div className="flex items-center justify-between text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
          <span>Moteur &amp; Santé</span>
          <span
            className="ov-num font-bold"
            style={{ color: maxDmg > 5 ? theme.palette.crit : theme.palette.deltaGood }}
          >
            DMG {maxDmg}%
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 ov-num">
          <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
            <div className="text-[8px] uppercase text-slate-500">Huile</div>
            <div className="text-[12px] font-bold text-slate-100">{oilVal}°C</div>
          </div>
          <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
            <div className="text-[8px] uppercase text-slate-500">Eau</div>
            <div className="text-[12px] font-bold text-slate-100">{waterVal}°C</div>
          </div>
          <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
            <div className="text-[8px] uppercase text-slate-500">Press. Carb</div>
            <div className="text-[12px] font-bold text-slate-100">{fuelPressVal} bar</div>
          </div>
          <div className="bg-[#15181e] rounded-[3px] px-2 py-1 border border-white/[0.04]">
            <div className="text-[8px] uppercase text-slate-500">Batterie</div>
            <div className="text-[12px] font-bold text-emerald-300">{voltVal} V</div>
          </div>
        </div>
        <div className="text-[9px] ov-num text-slate-400 flex justify-between pt-1 border-t border-white/[0.06]">
          <span>Aéro {Math.round(p.damage.aero * 100)}%</span>
          <span>Req {p.pitReqRepairSec}s · Opt {p.pitOptRepairSec}s</span>
        </div>
      </div>
    );
  };

  const electronicsCells: Array<{
    label: string;
    value: string;
    color: string;
    active?: boolean;
  }> = [
    { label: 'BB', value: `${p.brakeBias.toFixed(1)}%`, color: '#ef4444' },
    { label: 'TC', value: `${p.tcLevel}`, color: '#3b82f6', active: p.tcActive },
    { label: 'TC2', value: `${p.tc2Level}`, color: '#06b6d4' },
    { label: 'ABS', value: `${p.absLevel}`, color: '#eab308', active: p.absActive },
    { label: 'MAP', value: `${p.engineMap}`, color: '#22c55e' },
  ];
  if (p.hasHybrid) {
    electronicsCells.push({
      label: 'ERS',
      value: `${Math.round(p.batteryPct)}%`,
      color: '#a855f7',
    });
  }

  return (
    <OverlayCard frameless opacity={widgetConfig.opacity}>
      <div
        className="w-full h-full bg-[#050507] text-slate-100 p-1.5 flex flex-col gap-[3px] border border-white/[0.08] overflow-hidden"
        style={{
          borderRadius: `${Math.max(4, theme.borderRadius)}px`,
          opacity: theme.effectiveOpacity,
        }}
      >
        {/* ROW 1: Shift Light Bar + 3 Side Flag/Spotter LEDs */}
        <div className="flex items-center gap-1.5 px-0.5 shrink-0">
          {showSideLeds && (
            <div className="flex items-center gap-[3px] shrink-0">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: leftLedCol ?? '#161920',
                    boxShadow: leftLedCol ? `0 0 6px ${leftLedCol}` : undefined,
                  }}
                />
              ))}
            </div>
          )}

          <div className="flex-1 flex items-center gap-[2px]">
            {Array.from({ length: leds }).map((_, i) => {
              const lit = rpmPct >= ((i + 1) / leds) * 0.94;
              let bg = '#161920';
              if (lit) {
                if (shiftNow) bg = '#38bdf8';
                else if (i < leds * 0.42) bg = '#22c55e';
                else if (i < leds * 0.76) bg = '#eab308';
                else bg = '#ef4444';
              }
              return (
                <span
                  key={i}
                  className={`flex-1 h-2.5 rounded-[2px] ${
                    lit && shiftNow && !theme.lowPerformanceMode ? 'animate-pulse-fast' : ''
                  }`}
                  style={{ backgroundColor: bg }}
                />
              );
            })}
          </div>

          {showSideLeds && (
            <div className="flex items-center gap-[3px] shrink-0">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: rightLedCol ?? '#161920',
                    boxShadow: rightLedCol ? `0 0 6px ${rightLedCol}` : undefined,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* ROW 2: Top Session Strip (22px) */}
        <div className="h-[22px] shrink-0 bg-[#101216] rounded-[4px] border border-white/[0.06] px-2 flex items-center justify-between gap-2 text-[10px] ov-num">
          <div className="flex items-center gap-2 min-w-0">
            <PitWallFlagChip flag={sess.activeFlag} />
            <span
              className="px-1.5 py-[1px] rounded-[3px] text-[9px] font-bold"
              style={{
                backgroundColor: hexToRgba(p.classColor, 0.2),
                color: p.classColor,
              }}
            >
              #{p.carNumber} {p.className}
            </span>
            <span className="text-slate-300 font-semibold uppercase truncate">
              {sess.sessionType} · {formatClock(sess.sessionTimeRemain)}
            </span>
          </div>

          <div className="flex items-center gap-3 text-slate-200 font-bold shrink-0">
            <span>
              POS P{p.classPosition}
              <span className="text-slate-500">/{p.totalClassCars}</span>
            </span>
            <span>
              LAP {p.lap}
              <span className="text-slate-500">/{sess.sessionLapsTotal || '∞'}</span>
            </span>
            <span className={p.incidents >= p.incidentLimit - 3 ? 'text-rose-400' : 'text-slate-300'}>
              INC {p.incidents}x/{p.incidentLimit || '∞'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[9.5px] text-slate-400 shrink-0">
            <span>
              TRK {formatTemp(telemetry.weather.trackTempC, units)} · AIR{' '}
              {formatTemp(telemetry.weather.airTempC, units)}
            </span>
            {p.pitLimiterOn && (
              <span className="px-1 py-[1px] rounded bg-amber-500 text-black font-black text-[8.5px]">
                PIT LIM
              </span>
            )}
          </div>
        </div>

        {/* ROW 3: Main 3-Column Body (Left MFM | Center Gear/Delta or Pit Mode | Right MFM) */}
        <div className="flex-1 min-h-0 grid grid-cols-[1fr_176px_1fr] gap-[3px]">
          <div className="min-h-0">{renderMfmModule(leftModule)}</div>

          {/* Center Core Block */}
          {inPitDisplay ? (
            <div
              className="h-full rounded-[4px] border flex flex-col justify-between p-2 ov-num"
              style={{
                backgroundColor: pitOverspeed ? '#3b0d12' : '#0f1612',
                borderColor: pitOverspeed ? '#ef4444' : '#22c55e',
              }}
            >
              <div
                className="w-full py-1 rounded-[3px] text-center text-[10px] font-black uppercase tracking-wider"
                style={{
                  backgroundColor: pitOverspeed ? '#ef4444' : '#22c55e',
                  color: '#050507',
                }}
              >
                {pitOverspeed ? 'RALENTIR · PIT OVERSPEED' : 'PIT LIMITER ACTIF'}
              </div>

              <div className="text-center my-auto">
                <div className="text-[44px] font-black leading-none text-white">
                  {speed.value}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  LIMITE <strong className="text-white">{pitLimitDisplay.value}</strong>{' '}
                  {pitLimitDisplay.unit}
                </div>
              </div>

              <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[10px]">
                <span className="text-slate-400">
                  BOX{' '}
                  <strong className="text-amber-300">
                    {p.pitStallDistMeters >= 0
                      ? `${p.pitStallDistMeters.toFixed(1)}m`
                      : `-${Math.abs(p.pitStallDistMeters).toFixed(1)}m`}
                  </strong>
                </span>
                <span className="text-emerald-300 font-bold">
                  +{formatVolume(p.pitFuelFillL, units, 1)}
                </span>
              </div>
            </div>
          ) : (
            <div className="h-full bg-[#101216] rounded-[4px] border border-white/[0.06] p-1.5 flex flex-col justify-between ov-num">
              {/* Top Delta Pill + Micro Bar */}
              <div className="space-y-1">
                <div
                  className="w-full py-[3px] rounded-[3px] text-center text-sm font-black leading-none"
                  style={{
                    backgroundColor: deltaColor,
                    color: '#050507',
                  }}
                >
                  {formatDelta(delta)}
                </div>
                <div className="relative h-1.5 w-full rounded-full bg-black/60 overflow-hidden">
                  <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/70 z-10" />
                  <div
                    className="absolute top-0 bottom-0"
                    style={{
                      left: isFaster ? `${50 - deltaBarPct}%` : '50%',
                      width: `${deltaBarPct}%`,
                      backgroundColor: deltaColor,
                    }}
                  />
                </div>
              </div>

              {/* Center Gear + Flanking Thin Brake / Throttle Strips */}
              <div className="flex-1 flex items-center justify-between gap-1.5 my-1 min-h-0">
                {showPedalStrips ? (
                  <div className="w-1.5 h-full max-h-[82px] rounded-full bg-black/70 overflow-hidden flex items-end">
                    <div
                      className="w-full"
                      style={{
                        height: `${Math.round(p.brake * 100)}%`,
                        backgroundColor: p.absActive ? theme.palette.warn : theme.palette.brake,
                      }}
                    />
                  </div>
                ) : (
                  <span className="w-1.5" />
                )}

                <div
                  className="text-[62px] font-black leading-none select-none"
                  style={{ color: shiftNow ? '#38bdf8' : '#ffffff' }}
                >
                  {formatGear(p.gear)}
                </div>

                {showPedalStrips ? (
                  <div className="w-1.5 h-full max-h-[82px] rounded-full bg-black/70 overflow-hidden flex items-end">
                    <div
                      className="w-full"
                      style={{
                        height: `${Math.round(p.throttle * 100)}%`,
                        backgroundColor: theme.palette.throttle,
                      }}
                    />
                  </div>
                ) : (
                  <span className="w-1.5" />
                )}
              </div>

              {/* Bottom Speed & RPM */}
              <div className="pt-1 border-t border-white/[0.06] flex items-baseline justify-between px-1">
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-black text-white leading-none">{speed.value}</span>
                  <span className="text-[8.5px] text-slate-400 font-bold">{speed.unit}</span>
                </div>
                <div className="text-[10px] text-slate-400 font-semibold">
                  {Math.round(p.rpm).toLocaleString('fr-FR')} <span className="text-[8px]">RPM</span>
                </div>
              </div>
            </div>
          )}

          <div className="min-h-0">{renderMfmModule(rightModule)}</div>
        </div>

        {/* ROW 4: Rotary Electronics Bar */}
        {showElectronicsBar && (
          <div
            className="grid gap-[3px] shrink-0 ov-num"
            style={{ gridTemplateColumns: `repeat(${electronicsCells.length}, minmax(0, 1fr))` }}
          >
            {electronicsCells.map((cell) => (
              <div
                key={cell.label}
                className="rounded-[3px] px-2 py-1 flex items-center justify-between border border-white/[0.05]"
                style={{
                  borderTop: `2px solid ${cell.color}`,
                  backgroundColor: cell.active ? hexToRgba(cell.color, 0.24) : '#111318',
                }}
              >
                <span className="text-[9px] font-black tracking-wider" style={{ color: cell.color }}>
                  {cell.label}
                </span>
                <span className="text-[11px] font-extrabold text-white">{cell.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
