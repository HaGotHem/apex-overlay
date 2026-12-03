import React, { useEffect, useRef } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba } from '../../registry/themes';
import { formatGear, formatSpeed } from '../../utils/format';
import { normalizeWheelStyle, SteeringWheelSvg } from '../shared/overlayPrimitives';
import type { WidgetProps } from '../types';

export const InputsGraphWidget: React.FC<WidgetProps> = ({
  telemetry,
  inputHistory,
  config,
  widgetConfig,
}) => {
  const theme = useWidgetTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const s = widgetConfig.settings;
  const showSteering = s.showSteering !== false;
  const showClutch = s.showClutch === true;
  const showGearSpeed = s.showGearSpeed !== false;
  const showWheel = s.showWheel !== false;
  const wheelStyle = normalizeWheelStyle(s.wheelStyle, 'gt');
  const showPedalBars = s.showPedalBars !== false;
  const showPeakHold = s.showPeakHold !== false;
  const brakeTargetPct = Math.max(0, Math.min(100, Number(s.brakeTargetPct ?? 80)));
  const showAbsHighlights = s.showAbsHighlights !== false;
  const barFillStyleSetting = String(s.barFillStyle ?? 'auto');
  const lineWidth = Number(s.lineWidth ?? 2.2);
  const sampleCount = Number(s.sampleCount ?? 180);

  const peaksRef = useRef({ brake: { val: 0, ts: 0 }, throttle: { val: 0, ts: 0 } });
  const p = telemetry.player;
  const brakePctNow = Math.round(p.brake * 100);
  const throttlePctNow = Math.round(p.throttle * 100);
  if (showPeakHold) {
    const now = performance.now();
    if (brakePctNow >= peaksRef.current.brake.val || now - peaksRef.current.brake.ts > 1200) {
      peaksRef.current.brake = { val: brakePctNow, ts: now };
    }
    if (
      throttlePctNow >= peaksRef.current.throttle.val ||
      now - peaksRef.current.throttle.ts > 1200
    ) {
      peaksRef.current.throttle = { val: throttlePctNow, ts: now };
    }
  }
  const speed = formatSpeed(p.speedKmh, config.settings.units);
  const steerDeg = Math.round((p.steeringRad * 180) / Math.PI);
  const rpmRatio =
    p.redlineRpm > 0 ? Math.min(1, Math.max(0, p.rpm / p.redlineRpm)) : 0.5;

  const effectiveBarStyle =
    barFillStyleSetting === 'auto'
      ? theme.surfaceStyle === 'raised-glass'
        ? 'glossy'
        : theme.id === 'lumina-broadcast'
        ? 'hatched'
        : 'flat'
      : barFillStyleSetting;

  const fillClass =
    effectiveBarStyle === 'glossy'
      ? 'ov-gloss-bar'
      : effectiveBarStyle === 'hatched'
      ? 'ov-hatched-bar'
      : '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    // Reference horizontal guide lines
    ctx.strokeStyle =
      theme.mode === 'light' ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Configurable brake target dashed line
    if (brakeTargetPct > 0) {
      const targetY = h - 4 - (brakeTargetPct / 100) * (h - 8);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = hexToRgba(theme.palette.brake, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, targetY);
      ctx.lineTo(w, targetY);
      ctx.stroke();
      ctx.restore();
    }

    const samples = inputHistory.slice(-sampleCount);
    if (samples.length < 2) return;
    const stepX = w / Math.max(1, sampleCount - 1);
    const startX = w - (samples.length - 1) * stepX;

    const drawLine = (
      getter: (sample: (typeof samples)[number]) => number,
      hexColor: string,
      width: number,
      fillAlpha = 0,
      strokeAlpha = 1
    ) => {
      ctx.beginPath();
      samples.forEach((sample, i) => {
        const x = startX + i * stepX;
        const y = h - 4 - getter(sample) * (h - 8);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = strokeAlpha < 1 ? hexToRgba(hexColor, strokeAlpha) : hexColor;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      if (fillAlpha > 0) {
        ctx.lineTo(startX + (samples.length - 1) * stepX, h);
        ctx.lineTo(startX, h);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(hexColor, fillAlpha);
        ctx.fill();
      }
    };

    if (showSteering) {
      drawLine(
        (sample) => 0.5 + sample.steering * 0.44,
        theme.mode === 'light' ? '#475569' : '#94a3b8',
        Math.max(1.1, lineWidth * 0.65),
        0,
        0.55
      );
    }
    if (showClutch) {
      drawLine(
        (sample) => sample.clutch,
        theme.palette.clutch,
        Math.max(1.2, lineWidth * 0.85),
        0.08
      );
    }
    drawLine((sample) => sample.throttle, theme.palette.throttle, lineWidth, 0.14);
    drawLine((sample) => sample.brake, theme.palette.brake, lineWidth + 0.2, 0.16);

    if (showAbsHighlights) {
      ctx.strokeStyle = theme.palette.warn;
      ctx.lineWidth = lineWidth + 0.9;
      for (let i = 1; i < samples.length; i++) {
        if (samples[i].abs) {
          const x1 = startX + (i - 1) * stepX;
          const y1 = h - 4 - samples[i - 1].brake * (h - 8);
          const x2 = startX + i * stepX;
          const y2 = h - 4 - samples[i].brake * (h - 8);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
  }, [
    telemetry,
    inputHistory,
    showSteering,
    showClutch,
    showAbsHighlights,
    brakeTargetPct,
    lineWidth,
    sampleCount,
    theme.palette,
    theme.mode,
  ]);

  const isLight = theme.mode === 'light';
  const wellBg = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(0,0,0,0.42)';

  return (
    <OverlayCard
      title="Inputs"
      badge={
        <div className="flex items-center gap-2 ov-num text-[10px] font-bold">
          <span style={{ color: theme.palette.throttle }}>
            T {Math.round(p.throttle * 100)}%
          </span>
          <span style={{ color: theme.palette.brake }}>
            B {Math.round(p.brake * 100)}%
          </span>
          {p.absActive && (
            <span
              className="px-1 rounded text-[9px] font-black text-black"
              style={{ backgroundColor: theme.palette.warn }}
            >
              ABS
            </span>
          )}
        </div>
      }
    >
      <div className="w-full h-full flex items-center gap-2.5">
        {/* Live Telemetry Trace Well */}
        <div
          className="flex-1 h-full relative rounded-lg overflow-hidden ov-recessed"
          style={{ backgroundColor: wellBg }}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        {/* Vertical Pedal Bars */}
        {showPedalBars && (
          <div className="h-full flex items-end gap-1.5 shrink-0 py-0.5 ov-num">
            {showClutch && (
              <div className="flex flex-col items-center h-full justify-end gap-0.5 w-3.5">
                <div
                  className="w-full flex-1 rounded-[3px] overflow-hidden flex items-end ov-recessed"
                  style={{ backgroundColor: wellBg }}
                >
                  <div
                    className={`w-full ${fillClass}`}
                    style={{
                      height: `${Math.round(p.clutch * 100)}%`,
                      backgroundColor: theme.palette.clutch,
                    }}
                  />
                </div>
                <span className="text-[8px] font-bold" style={{ color: theme.palette.clutch }}>
                  C
                </span>
              </div>
            )}

            <div className="flex flex-col items-center h-full justify-end gap-0.5 w-4">
              <div
                className="relative w-full flex-1 rounded-[3px] overflow-hidden flex items-end ov-recessed"
                style={{ backgroundColor: wellBg }}
              >
                <div
                  className={`w-full ${fillClass}`}
                  style={{
                    height: `${brakePctNow}%`,
                    backgroundColor: p.absActive ? theme.palette.warn : theme.palette.brake,
                  }}
                />
                {brakeTargetPct > 0 && (
                  <div
                    className="absolute inset-x-0 border-t border-dashed border-white/50 pointer-events-none"
                    style={{ bottom: `${brakeTargetPct}%` }}
                  />
                )}
                {showPeakHold && peaksRef.current.brake.val > brakePctNow + 2 && (
                  <div
                    className="absolute inset-x-0 h-[2px] bg-white pointer-events-none"
                    style={{ bottom: `min(calc(100% - 2px), ${peaksRef.current.brake.val}%)` }}
                  />
                )}
              </div>
              <span className="text-[8px] font-bold" style={{ color: theme.palette.brake }}>
                B
              </span>
            </div>

            <div className="flex flex-col items-center h-full justify-end gap-0.5 w-4">
              <div
                className="relative w-full flex-1 rounded-[3px] overflow-hidden flex items-end ov-recessed"
                style={{ backgroundColor: wellBg }}
              >
                <div
                  className={`w-full ${fillClass}`}
                  style={{
                    height: `${throttlePctNow}%`,
                    backgroundColor: theme.palette.throttle,
                  }}
                />
                {showPeakHold && peaksRef.current.throttle.val > throttlePctNow + 2 && (
                  <div
                    className="absolute inset-x-0 h-[2px] bg-white pointer-events-none"
                    style={{ bottom: `min(calc(100% - 2px), ${peaksRef.current.throttle.val}%)` }}
                  />
                )}
              </div>
              <span className="text-[8px] font-bold" style={{ color: theme.palette.throttle }}>
                T
              </span>
            </div>
          </div>
        )}

        {/* Gear + Speed pod */}
        {showGearSpeed && (
          <div className="w-16 h-full flex flex-col justify-center items-center shrink-0 ov-num leading-none">
            <div
              className="text-[28px] font-black leading-none"
              style={{
                color:
                  theme.id === 'lumina-broadcast'
                    ? '#facc15'
                    : isLight
                    ? '#0f172a'
                    : '#ffffff',
              }}
            >
              {formatGear(p.gear)}
            </div>
            <div
              className="text-[12px] font-extrabold mt-1"
              style={{ color: theme.palette.speed }}
            >
              {speed.value}
            </div>
            <div className="text-[8px] uppercase tracking-wider text-slate-400 mt-0.5">
              {speed.unit}
            </div>
          </div>
        )}

        {/* Steering Wheel Icon */}
        {showWheel && (
          <div className="flex flex-col items-center justify-center shrink-0 pr-0.5">
            <SteeringWheelSvg
              angleDeg={steerDeg}
              style={wheelStyle}
              accentColor={theme.accentColor}
              rpmRatio={rpmRatio}
              size={52}
            />
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
