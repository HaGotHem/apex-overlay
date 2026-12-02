import React, { useEffect, useRef } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { BottomingEvent } from '../../types/telemetry';
import { formatSpeed } from '../../utils/format';
import type { WidgetProps } from '../types';

interface LocalBottomingTracker {
  thresholdMm: number;
  minAeroSpeedKmh: number;
  onsetSpeedKmh: number | null;
  frontOnsetSpeedKmh: number | null;
  rearOnsetSpeedKmh: number | null;
  eventCount: number;
  prevHit: boolean;
  events: BottomingEvent[];
}

export const BottomingDetectorWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const thresholdMm = Number(s.thresholdMm ?? 2.5);
  const minAeroSpeedKmh = Number(s.minAeroSpeedKmh ?? 140);
  const showCarProfile = s.showCarProfile !== false;
  const showAxleBreakdown = s.showAxleBreakdown !== false;
  const showEventHistory = s.showEventHistory !== false;
  const alertFlash = s.alertFlash !== false;

  const p = telemetry.player;
  const b = p.bottoming;
  const units = config.settings.units;

  const trackerRef = useRef<LocalBottomingTracker>({
    thresholdMm,
    minAeroSpeedKmh,
    onsetSpeedKmh:
      b.onsetSpeedKmh !== null && b.onsetSpeedKmh >= minAeroSpeedKmh ? b.onsetSpeedKmh : null,
    frontOnsetSpeedKmh:
      b.frontOnsetSpeedKmh !== null && b.frontOnsetSpeedKmh >= minAeroSpeedKmh
        ? b.frontOnsetSpeedKmh
        : null,
    rearOnsetSpeedKmh:
      b.rearOnsetSpeedKmh !== null && b.rearOnsetSpeedKmh >= minAeroSpeedKmh
        ? b.rearOnsetSpeedKmh
        : null,
    eventCount: b.eventCount,
    prevHit: b.isBottoming,
    events: b.recentEvents,
  });

  // Reset local calibration if user adjusts threshold or min speed
  if (
    trackerRef.current.thresholdMm !== thresholdMm ||
    trackerRef.current.minAeroSpeedKmh !== minAeroSpeedKmh
  ) {
    trackerRef.current = {
      thresholdMm,
      minAeroSpeedKmh,
      onsetSpeedKmh:
        b.onsetSpeedKmh !== null && b.onsetSpeedKmh >= minAeroSpeedKmh && Math.abs(thresholdMm - 2.5) < 0.05
          ? b.onsetSpeedKmh
          : null,
      frontOnsetSpeedKmh:
        b.frontOnsetSpeedKmh !== null && b.frontOnsetSpeedKmh >= minAeroSpeedKmh && Math.abs(thresholdMm - 2.5) < 0.05
          ? b.frontOnsetSpeedKmh
          : null,
      rearOnsetSpeedKmh:
        b.rearOnsetSpeedKmh !== null && b.rearOnsetSpeedKmh >= minAeroSpeedKmh && Math.abs(thresholdMm - 2.5) < 0.05
          ? b.rearOnsetSpeedKmh
          : null,
      eventCount: Math.abs(thresholdMm - 2.5) < 0.05 ? b.eventCount : 0,
      prevHit: false,
      events: Math.abs(thresholdMm - 2.5) < 0.05 ? b.recentEvents : [],
    };
  }

  const frontHit =
    b.source === 'rideHeight'
      ? p.speedKmh >= 80 && b.frontRideHeightMm <= thresholdMm
      : b.frontBottoming;
  const rearHit =
    b.source === 'rideHeight'
      ? p.speedKmh >= 80 && b.rearRideHeightMm <= thresholdMm
      : b.rearBottoming;
  const isBottoming = frontHit || rearHit;

  useEffect(() => {
    const tr = trackerRef.current;
    if (isBottoming && p.speedKmh >= minAeroSpeedKmh) {
      if (tr.onsetSpeedKmh === null || p.speedKmh < tr.onsetSpeedKmh) {
        tr.onsetSpeedKmh = Math.round(p.speedKmh * 10) / 10;
      }
      if (frontHit && (tr.frontOnsetSpeedKmh === null || p.speedKmh < tr.frontOnsetSpeedKmh)) {
        tr.frontOnsetSpeedKmh = Math.round(p.speedKmh * 10) / 10;
      }
      if (rearHit && (tr.rearOnsetSpeedKmh === null || p.speedKmh < tr.rearOnsetSpeedKmh)) {
        tr.rearOnsetSpeedKmh = Math.round(p.speedKmh * 10) / 10;
      }
      if (!tr.prevHit) {
        tr.eventCount += 1;
        const zone: 'front' | 'rear' | 'both' =
          frontHit && rearHit ? 'both' : frontHit ? 'front' : 'rear';
        tr.events = [
          ...tr.events,
          {
            speedKmh: Math.round(p.speedKmh),
            zone,
            minHeightMm: Math.round(Math.min(b.frontRideHeightMm, b.rearRideHeightMm) * 10) / 10,
            lap: p.lap,
            lapDistPct: p.lapDistPct,
          },
        ].slice(-8);
      }
    }
    tr.prevHit = isBottoming;
  }, [isBottoming, frontHit, rearHit, p.speedKmh, p.lap, p.lapDistPct, b.frontRideHeightMm, b.rearRideHeightMm, minAeroSpeedKmh]);

  const tr = trackerRef.current;
  const effectiveOnsetKmh = tr.onsetSpeedKmh ?? (b.onsetSpeedKmh && b.onsetSpeedKmh >= minAeroSpeedKmh ? b.onsetSpeedKmh : null);
  const effectiveFrontOnsetKmh = tr.frontOnsetSpeedKmh ?? (b.frontOnsetSpeedKmh && b.frontOnsetSpeedKmh >= minAeroSpeedKmh ? b.frontOnsetSpeedKmh : null);
  const effectiveRearOnsetKmh = tr.rearOnsetSpeedKmh ?? (b.rearOnsetSpeedKmh && b.rearOnsetSpeedKmh >= minAeroSpeedKmh ? b.rearOnsetSpeedKmh : null);
  const displayEvents = (tr.events.length > 0 ? tr.events : b.recentEvents).slice(-3).reverse();

  const onsetFormatted =
    effectiveOnsetKmh !== null ? formatSpeed(effectiveOnsetKmh, units) : null;
  const curSpeed = formatSpeed(p.speedKmh, units);
  const frontOnsetFmt =
    effectiveFrontOnsetKmh !== null ? formatSpeed(effectiveFrontOnsetKmh, units) : null;
  const rearOnsetFmt =
    effectiveRearOnsetKmh !== null ? formatSpeed(effectiveRearOnsetKmh, units) : null;

  const statusText =
    frontHit && rearHit
      ? 'TALONNAGE AV + AR'
      : frontHit
      ? 'TALONNAGE AVANT'
      : rearHit
      ? 'TALONNAGE ARRIÈRE'
      : effectiveOnsetKmh !== null
      ? 'OK · TALONNAGE DÉTECTÉ'
      : 'OK · PAS DE TALONNAGE';

  // Map ride heights (0..60mm) to vertical SVG offset on ground y=84
  const frontOffsetPx = Math.max(0, Math.min(18, (b.frontRideHeightMm / 50) * 18));
  const rearOffsetPx = Math.max(0, Math.min(20, (b.rearRideHeightMm / 60) * 20));
  const frontY = 74 - frontOffsetPx;
  const rearY = 74 - rearOffsetPx;

  return (
    <OverlayCard
      title="Bottoming / Talonnage"
      alertColor={isBottoming ? '#ef4444' : undefined}
      badge={
        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
            {b.source === 'rideHeight' ? 'RH' : 'SUSP'}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded font-bold ${
              isBottoming
                ? `bg-red-500 text-white ${alertFlash ? 'animate-pulse-fast' : ''}`
                : effectiveOnsetKmh !== null
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-emerald-500/20 text-emerald-300'
            }`}
          >
            {isBottoming ? 'BOTTOMING!' : effectiveOnsetKmh !== null ? `${tr.eventCount}x` : 'CLEAN'}
          </span>
        </div>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        {/* Status Banner */}
        <div
          className={`rounded-lg border px-2.5 py-1 flex items-center justify-between text-[11px] font-black tracking-wide ${
            isBottoming
              ? `bg-red-500/25 border-red-500 text-red-300 ${alertFlash ? 'animate-pulse-fast' : ''}`
              : effectiveOnsetKmh !== null
              ? 'bg-amber-500/10 border-amber-400/30 text-amber-300'
              : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
          }`}
        >
          <span>{statusText}</span>
          <span className="font-mono text-[10px]">
            {curSpeed.value} {curSpeed.unit}
          </span>
        </div>

        {/* Dynamic Side-Profile Car SVG */}
        {showCarProfile && (
          <div className="rounded-lg bg-black/30 border border-white/5 px-2 py-1">
            <svg viewBox="0 0 260 88" className="w-full h-[76px] overflow-visible">
              {/* Ground asphalt line */}
              <line x1="10" y1="78" x2="250" y2="78" stroke="rgba(148,163,184,0.35)" strokeWidth="2" />

              {/* Side profile chassis polygon reacting to front & rear ride heights */}
              <path
                d={`M 38 ${rearY} L 222 ${frontY} L 226 ${frontY - 9} L 185 ${frontY - 18} L 146 ${
                  (frontY + rearY) / 2 - 34
                } L 84 ${rearY - 34} L 42 ${rearY - 22} Z`}
                fill={isBottoming ? 'rgba(239, 68, 68, 0.28)' : `${theme.accentColor}26`}
                stroke={isBottoming ? '#ef4444' : theme.accentColor}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Cockpit glass */}
              <path
                d={`M 92 ${rearY - 30} L 142 ${(frontY + rearY) / 2 - 30} L 166 ${(frontY + rearY) / 2 - 18} L 88 ${rearY - 18} Z`}
                fill="rgba(15, 23, 42, 0.85)"
                stroke="rgba(148,163,184,0.45)"
                strokeWidth="1"
              />
              {/* Rear & Front wheels */}
              <circle cx="68" cy="66" r="12" fill="#0f172a" stroke="#64748b" strokeWidth="2.5" />
              <circle cx="194" cy="66" r="12" fill="#0f172a" stroke="#64748b" strokeWidth="2.5" />

              {/* Sparks under splitter when front bottoming */}
              {frontHit && (
                <g stroke="#f59e0b" strokeWidth="2" strokeLinecap="round">
                  <line x1="215" y1="77" x2="194" y2="70" />
                  <line x1="220" y1="77" x2="202" y2="66" stroke="#ef4444" />
                  <line x1="210" y1="77" x2="186" y2="74" stroke="#facc15" />
                  <circle cx="222" cy="77" r="3" fill="#facc15" stroke="none" />
                </g>
              )}

              {/* Sparks under diffuser when rear bottoming */}
              {rearHit && (
                <g stroke="#f59e0b" strokeWidth="2" strokeLinecap="round">
                  <line x1="42" y1="77" x2="22" y2="70" />
                  <line x1="46" y1="77" x2="28" y2="65" stroke="#ef4444" />
                  <circle cx="44" cy="77" r="3" fill="#facc15" stroke="none" />
                </g>
              )}

              {/* Height callouts */}
              <text x="42" y="16" fontSize="10" fontFamily="monospace" fontWeight="700" fill={rearHit ? '#f87171' : '#94a3b8'}>
                AR {b.rearRideHeightMm.toFixed(1)}mm
              </text>
              <text x="172" y="16" fontSize="10" fontFamily="monospace" fontWeight="700" fill={frontHit ? '#f87171' : '#7dd3fc'}>
                AV {b.frontRideHeightMm.toFixed(1)}mm
              </text>
            </svg>
          </div>
        )}

        {/* Key KPIs: Onset speed & Axle breakdown */}
        <div className="grid grid-cols-3 gap-1.5 font-mono text-center">
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5">
            <div className="text-[8.5px] uppercase text-slate-400">Dès quelle vitesse</div>
            <div
              className={`text-sm font-black ${
                onsetFormatted ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {onsetFormatted ? `${Math.round(onsetFormatted.value)} ${onsetFormatted.unit}` : '--'}
            </div>
          </div>

          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5">
            <div className="text-[8.5px] uppercase text-slate-400">Hauteur AV / AR</div>
            <div className="text-xs font-bold text-white mt-0.5">
              <span className={frontHit ? 'text-red-400' : 'text-cyan-300'}>
                {b.frontRideHeightMm.toFixed(1)}
              </span>
              <span className="text-slate-500"> / </span>
              <span className={rearHit ? 'text-red-400' : 'text-slate-200'}>
                {b.rearRideHeightMm.toFixed(1)}
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-1.5">
            <div className="text-[8.5px] uppercase text-slate-400">Seuil / Touches</div>
            <div className="text-xs font-bold text-slate-200 mt-0.5">
              {thresholdMm.toFixed(1)}mm · {tr.eventCount}x
            </div>
          </div>
        </div>

        {/* Axle breakdown & recent events */}
        {showAxleBreakdown && (
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 border-t border-white/5 pt-1">
            <span>
              AV dès:{' '}
              <strong className="text-amber-300">
                {frontOnsetFmt ? `${Math.round(frontOnsetFmt.value)} ${frontOnsetFmt.unit}` : '--'}
              </strong>
            </span>
            <span>
              AR dès:{' '}
              <strong className="text-cyan-300">
                {rearOnsetFmt ? `${Math.round(rearOnsetFmt.value)} ${rearOnsetFmt.unit}` : '--'}
              </strong>
            </span>
          </div>
        )}

        {showEventHistory && displayEvents.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-hidden text-[9.5px] font-mono">
            {displayEvents.map((ev, idx) => {
              const evSpd = formatSpeed(ev.speedKmh, units);
              return (
                <span
                  key={idx}
                  className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/5 text-slate-300 truncate"
                >
                  L{ev.lap} · {Math.round(evSpd.value)} {ev.zone === 'front' ? 'AV' : ev.zone === 'rear' ? 'AR' : 'AV+AR'} ({ev.minHeightMm}mm)
                </span>
              );
            })}
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
