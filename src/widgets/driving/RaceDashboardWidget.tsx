import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import {
  formatDelta,
  formatGear,
  formatLapTime,
  formatSpeed,
  formatVolume,
} from '../../utils/format';
import type { WidgetProps } from '../types';

export const RaceDashboardWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const leds = Number(s.ledCount ?? 18);
  const showElectronics = s.showElectronics !== false;
  const showMiniPedals = s.showMiniPedals !== false;
  const showBestLap = s.showBestLap !== false;

  const speed = formatSpeed(p.speedKmh, config.settings.units);
  const rpmPct = Math.max(0, Math.min(1, p.rpm / Math.max(1000, p.redlineRpm)));
  const shiftNow = p.rpm >= p.shiftRpm;

  return (
    <OverlayCard alertColor={shiftNow ? '#00d4ff' : undefined}>
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        <div className="flex gap-1">
          {Array.from({ length: leds }).map((_, i) => {
            const lit = rpmPct >= ((i + 1) / leds) * 0.94;
            let cls = 'bg-slate-800/80';
            if (lit) {
              if (shiftNow) cls = 'bg-cyan-400 shadow-[0_0_10px_#00d4ff] animate-pulse-fast';
              else if (i < leds * 0.4) cls = 'bg-emerald-500';
              else if (i < leds * 0.72) cls = 'bg-amber-400';
              else cls = 'bg-red-500';
            }
            return <span key={i} className={`flex-1 h-2.5 rounded-sm ${cls}`} />;
          })}
        </div>

        <div className="flex-1 grid grid-cols-[1fr_110px_1fr] gap-2.5 items-stretch">
          <div className="flex flex-col justify-between gap-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded bg-white/[0.04] px-2 py-1 border border-white/5">
                <div className="text-[9px] text-slate-400 uppercase">Pos</div>
                <div className="font-mono text-sm font-black text-white">
                  P{p.classPosition}
                  <span className="text-[10px] text-slate-400">/{p.totalClassCars}</span>
                </div>
              </div>
              <div className="rounded bg-white/[0.04] px-2 py-1 border border-white/5">
                <div className="text-[9px] text-slate-400 uppercase">Delta</div>
                <div
                  className={`font-mono text-sm font-black ${
                    p.lapDeltaBest <= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatDelta(p.lapDeltaBest)}
                </div>
              </div>
            </div>

            {showElectronics && (
              <div className="grid grid-cols-3 gap-1 font-mono text-center">
                <div className="rounded bg-amber-500/15 border border-amber-400/25 py-1">
                  <div className="text-[8px] text-amber-300">BB</div>
                  <div className="text-xs font-bold text-white">{p.brakeBias.toFixed(1)}</div>
                </div>
                <div className="rounded bg-sky-500/15 border border-sky-400/25 py-1">
                  <div className="text-[8px] text-sky-300">TC</div>
                  <div className="text-xs font-bold text-white">{p.tcLevel}</div>
                </div>
                <div className="rounded bg-rose-500/15 border border-rose-400/25 py-1">
                  <div className="text-[8px] text-rose-300">ABS</div>
                  <div className="text-xs font-bold text-white">{p.absLevel}</div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white/[0.05] border border-white/10 flex flex-col items-center justify-center p-1">
            <div
              className={`text-5xl font-black font-mono leading-none ${
                shiftNow ? 'text-cyan-300' : 'text-white'
              }`}
            >
              {formatGear(p.gear)}
            </div>
            <div className="font-mono text-base font-bold text-cyan-300 leading-tight mt-1">
              {speed.value} <span className="text-[9px] text-slate-400">{speed.unit}</span>
            </div>
            <div className="font-mono text-[10px] text-slate-400">{Math.round(p.rpm)} rpm</div>
          </div>

          <div className="flex flex-col justify-between gap-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded bg-white/[0.04] px-2 py-1 border border-white/5">
                <div className="text-[9px] text-slate-400 uppercase">Fuel</div>
                <div className="font-mono text-sm font-bold text-amber-300">
                  {formatVolume(p.fuelLevelL, config.settings.units, 1)}
                </div>
              </div>
              <div className="rounded bg-white/[0.04] px-2 py-1 border border-white/5">
                <div className="text-[9px] text-slate-400 uppercase">Tours</div>
                <div className="font-mono text-sm font-bold text-cyan-300">
                  {p.fuelLapsRemain.toFixed(1)}
                </div>
              </div>
            </div>

            {showBestLap && (
              <div className="rounded bg-white/[0.04] px-2 py-1 border border-white/5 flex items-center justify-between font-mono text-[11px]">
                <span className="text-slate-400">BEST</span>
                <span className="font-bold text-emerald-300">{formatLapTime(p.lapBestTime)}</span>
              </div>
            )}

            {showMiniPedals && (
              <div className="flex flex-col gap-1">
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${Math.round(p.throttle * 100)}%` }}
                  />
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${p.absActive ? 'bg-amber-400' : 'bg-red-500'}`}
                    style={{ width: `${Math.round(p.brake * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </OverlayCard>
  );
};
