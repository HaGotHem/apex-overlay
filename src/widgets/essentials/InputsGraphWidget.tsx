import React, { useEffect, useRef } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatGear, formatSpeed } from '../../utils/format';
import type { WidgetProps } from '../types';

export const InputsGraphWidget: React.FC<WidgetProps> = ({
  telemetry,
  inputHistory,
  config,
  widgetConfig,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const showSteering = widgetConfig.settings.showSteering !== false;
  const showClutch = widgetConfig.settings.showClutch === true;
  const p = telemetry.player;
  const speed = formatSpeed(p.speedKmh, config.settings.units);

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

    // Subtle horizontal grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const samples = inputHistory.slice(-180);
    if (samples.length < 2) return;
    const stepX = w / Math.max(1, 179);
    const startX = w - (samples.length - 1) * stepX;

    const drawLine = (
      getter: (s: (typeof samples)[number]) => number,
      color: string,
      width = 2.2,
      fillAlpha = 0
    ) => {
      ctx.beginPath();
      samples.forEach((s, i) => {
        const x = startX + i * stepX;
        const y = h - 4 - getter(s) * (h - 8);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (fillAlpha > 0) {
        ctx.lineTo(startX + (samples.length - 1) * stepX, h);
        ctx.lineTo(startX, h);
        ctx.closePath();
        ctx.fillStyle = color.replace('1)', `${fillAlpha})`);
        ctx.fill();
      }
    };

    // Steering centered at 50%
    if (showSteering) {
      drawLine((s) => 0.5 + s.steering * 0.45, 'rgba(148, 163, 184, 0.55)', 1.3);
    }
    if (showClutch) {
      drawLine((s) => s.clutch, 'rgba(56, 189, 248, 1)', 1.8);
    }
    // Throttle (green)
    drawLine((s) => s.throttle, 'rgba(34, 197, 94, 1)', 2.2, 0.12);
    // Brake (red)
    drawLine((s) => s.brake, 'rgba(239, 68, 68, 1)', 2.4, 0.14);

    // Highlight ABS bursts in amber
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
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
  }, [inputHistory, showSteering, showClutch]);

  return (
    <OverlayCard
      title="Inputs Graph"
      accentColor={config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
          <span className="text-emerald-400">T {Math.round(p.throttle * 100)}%</span>
          <span className="text-red-400">B {Math.round(p.brake * 100)}%</span>
          {p.absActive && (
            <span className="px-1 rounded bg-amber-400 text-black font-bold">ABS</span>
          )}
        </div>
      }
    >
      <div className="w-full h-full flex items-center gap-2.5">
        {/* Live telemetry canvas */}
        <div className="flex-1 h-full relative rounded-lg bg-black/35 border border-white/5 overflow-hidden">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        {/* Compact side bars + gear/speed */}
        <div className="w-20 h-full flex flex-col justify-between items-center py-0.5 tabular-nums">
          <div className="text-center leading-none">
            <div className="text-2xl font-black font-mono text-white">{formatGear(p.gear)}</div>
            <div className="text-[11px] font-mono text-cyan-300 font-semibold mt-0.5">
              {speed.value} <span className="text-[9px] text-slate-400">{speed.unit}</span>
            </div>
          </div>

          <div className="flex items-end gap-1.5 h-12 w-full justify-center">
            <div className="w-3 h-full bg-white/10 rounded-sm overflow-hidden flex items-end">
              <div
                className={`w-full ${p.absActive ? 'bg-amber-400' : 'bg-red-500'}`}
                style={{ height: `${Math.round(p.brake * 100)}%` }}
              />
            </div>
            <div className="w-3 h-full bg-white/10 rounded-sm overflow-hidden flex items-end">
              <div
                className="w-full bg-emerald-500"
                style={{ height: `${Math.round(p.throttle * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </OverlayCard>
  );
};
