import React, { useEffect, useRef } from 'react';
import type { RecordedLap } from '../../types/telemetrySession';

interface TelemetryTracesPanelProps {
  lap: RecordedLap;
  refLap: RecordedLap | null;
  cursorIndex: number;
  thresholdMm: number;
  onCursorChange: (idx: number) => void;
}

export const TelemetryTracesPanel: React.FC<TelemetryTracesPanelProps> = ({
  lap,
  refLap,
  cursorIndex,
  thresholdMm,
  onCursorChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateCursorFromClientX = (clientX: number) => {
    const container = containerRef.current;
    if (!container || lap.samples.length === 0) return;
    const rect = container.getBoundingClientRect();
    const padL = 44;
    const padR = 12;
    const usable = Math.max(1, rect.width - padL - padR);
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left - padL) / usable));
    onCursorChange(Math.round(ratio * (lap.samples.length - 1)));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const samples = lap.samples;
      if (samples.length < 2) return;

      const padL = 44;
      const padR = 12;
      const plotW = Math.max(10, w - padL - padR);
      const laneGap = 8;
      const laneH = (h - laneGap * 3 - 10) / 4;

      const xForIdx = (i: number) => padL + (i / (samples.length - 1)) * plotW;

      const drawLaneFrame = (laneIdx: number, title: string) => {
        const yTop = 5 + laneIdx * (laneH + laneGap);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1;
        ctx.fillRect(padL, yTop, plotW, laneH);
        ctx.strokeRect(padL, yTop, plotW, laneH);

        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(title, 6, yTop + 12);
        return yTop;
      };

      // 1. Lane 0: Balance Sous-virage (+) / Sur-virage (-) + Volant
      const y0 = drawLaneFrame(0, 'BAL/VOL');
      const mid0 = y0 + laneH * 0.5;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(padL, mid0);
      ctx.lineTo(padL + plotW, mid0);
      ctx.stroke();

      // Fill understeer (>0 blue) & oversteer (<0 red)
      for (let i = 1; i < samples.length; i++) {
        const x1 = xForIdx(i - 1);
        const x2 = xForIdx(i);
        const v1 = Math.max(-8, Math.min(8, samples[i - 1].understeerDeg));
        const v2 = Math.max(-8, Math.min(8, samples[i].understeerDeg));
        const py1 = mid0 - (v1 / 8) * (laneH * 0.45);
        const py2 = mid0 - (v2 / 8) * (laneH * 0.45);

        ctx.beginPath();
        ctx.moveTo(x1, mid0);
        ctx.lineTo(x1, py1);
        ctx.lineTo(x2, py2);
        ctx.lineTo(x2, mid0);
        ctx.closePath();
        ctx.fillStyle = v2 >= 0 ? 'rgba(56, 189, 248, 0.32)' : 'rgba(239, 68, 68, 0.35)';
        ctx.fill();
      }
      // Steering overlay curve (white)
      ctx.beginPath();
      samples.forEach((s, i) => {
        const x = xForIdx(i);
        const y = mid0 - (Math.max(-140, Math.min(140, s.steeringDeg)) / 140) * (laneH * 0.45);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 2. Lane 1: Pedals (Throttle green, Brake red, ABS amber)
      const y1 = drawLaneFrame(1, 'PÉDALES');
      const plotCurve = (
        getter: (s: (typeof samples)[number]) => number,
        color: string,
        width: number
      ) => {
        ctx.beginPath();
        samples.forEach((s, i) => {
          const x = xForIdx(i);
          const y = y1 + laneH - 2 - Math.max(0, Math.min(1, getter(s))) * (laneH - 4);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      plotCurve((s) => s.throttle, '#22c55e', 1.8);
      plotCurve((s) => s.brake, '#ef4444', 1.9);

      // Highlight ABS & TC markers
      for (let i = 0; i < samples.length; i++) {
        if (samples[i].absActive) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.75)';
          ctx.fillRect(xForIdx(i) - 1, y1 + 1, 2.5, 4);
        }
        if (samples[i].tcActive) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.fillRect(xForIdx(i) - 1, y1 + laneH - 5, 2.5, 4);
        }
      }

      // 3. Lane 2: Speed (cyan) + Ref lap (dashed white)
      const y2 = drawLaneFrame(2, 'VITESSE');
      const maxSpd = Math.max(200, ...samples.map((s) => s.speedKmh));
      const minSpd = Math.min(50, ...samples.map((s) => s.speedKmh));
      const spdSpan = Math.max(40, maxSpd - minSpd);

      if (refLap && refLap.samples.length > 2) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        refLap.samples.forEach((s, i) => {
          const x = padL + (i / (refLap.samples.length - 1)) * plotW;
          const y = y2 + laneH - 3 - ((s.speedKmh - minSpd) / spdSpan) * (laneH - 6);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      samples.forEach((s, i) => {
        const x = xForIdx(i);
        const y = y2 + laneH - 3 - ((s.speedKmh - minSpd) / spdSpan) * (laneH - 6);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#00d4ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 4. Lane 3: Ride Height AV / AR & Bottoming Threshold
      const y3 = drawLaneFrame(3, 'HAUTEUR');
      const maxRh = 65;
      // Red shaded zones where bottoming occurs
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (s.speedKmh >= 120 && (s.frontRhMm <= thresholdMm || s.rearRhMm <= thresholdMm || s.frontBottoming || s.rearBottoming)) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          ctx.fillRect(xForIdx(i) - 1, y3, Math.max(2, plotW / samples.length), laneH);
        }
      }
      // Threshold line
      const thY = y3 + laneH - 2 - (thresholdMm / maxRh) * (laneH - 4);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, thY);
      ctx.lineTo(padL + plotW, thY);
      ctx.stroke();
      ctx.restore();

      const drawRh = (getter: (s: (typeof samples)[number]) => number, color: string) => {
        ctx.beginPath();
        samples.forEach((s, i) => {
          const x = xForIdx(i);
          const y = y3 + laneH - 2 - Math.min(1, Math.max(0, getter(s) / maxRh)) * (laneH - 4);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      };
      drawRh((s) => s.rearRhMm, '#a855f7');
      drawRh((s) => s.frontRhMm, '#38bdf8');

      // Vertical synchronized cursor line
      const curIdx = Math.max(0, Math.min(samples.length - 1, cursorIndex));
      const cx = xForIdx(curIdx);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, 5);
      ctx.lineTo(cx, h - 5);
      ctx.stroke();
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => ro.disconnect();
  }, [lap, refLap, cursorIndex, thresholdMm]);

  const cur = lap.samples[Math.max(0, Math.min(lap.samples.length - 1, cursorIndex))];

  return (
    <div className="w-full h-full flex flex-col rounded-xl border border-white/10 bg-[#090d14] overflow-hidden">
      <div className="px-3 py-1.5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between text-[10px] font-mono shrink-0">
        <div className="flex items-center gap-3 text-slate-300">
          <span>
            <strong className="text-sky-300">■</strong> Sous-virage / <strong className="text-rose-400">■</strong> Sur-virage / <strong className="text-white">─</strong> Volant
          </span>
          <span>
            <strong className="text-emerald-400">─</strong> Gaz / <strong className="text-red-400">─</strong> Frein
          </span>
          <span>
            <strong className="text-cyan-300">─</strong> AV / <strong className="text-purple-400">─</strong> AR (mm)
          </span>
        </div>
        {cur && (
          <div className="text-slate-200 tabular-nums">
            G{cur.gear} · {Math.round(cur.speedKmh)} km/h · T {Math.round(cur.throttle * 100)}% · B {Math.round(cur.brake * 100)}% · Vol {cur.steeringDeg.toFixed(0)}°
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        className="flex-1 min-h-0 relative cursor-crosshair select-none"
        onMouseDown={(e) => {
          draggingRef.current = true;
          updateCursorFromClientX(e.clientX);
        }}
        onMouseMove={(e) => {
          if (draggingRef.current) updateCursorFromClientX(e.clientX);
        }}
        onMouseUp={() => {
          draggingRef.current = false;
        }}
        onMouseLeave={() => {
          draggingRef.current = false;
        }}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
};
