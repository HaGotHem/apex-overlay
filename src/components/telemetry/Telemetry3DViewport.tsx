import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Eye, RotateCcw } from 'lucide-react';
import type { RecordedLap } from '../../types/telemetrySession';
import type { LapSetupAnalysis } from '../../telemetry/setupAnalyzer';
import {
  drawAxes3D,
  drawBox3D,
  drawGrid3D,
  drawMarker3D,
  drawPlane3D,
  drawRibbon3D,
  projectPoint,
  type Camera3D,
  type Point3D,
  type RibbonSegment,
} from '../../telemetry/canvas3d';
import { getTrackGeometry, sampleTrackPoint } from '../../utils/trackPaths';
import { getTempColor } from '../../utils/format';

export type View3DMode = 'track' | 'aero' | 'ggv' | 'chassis';
export type TrackColorMode = 'balance' | 'inputs' | 'bottoming';

interface Telemetry3DViewportProps {
  lap: RecordedLap;
  trackName: string;
  analysis: LapSetupAnalysis;
  cursorIndex: number;
  thresholdMm: number;
  onSelectIndex: (idx: number) => void;
}

const DEFAULT_CAM: Record<View3DMode, Camera3D> = {
  track: { yaw: -0.58, pitch: 0.62, zoom: 1.62, panX: 0, panY: 4 },
  aero: { yaw: -0.68, pitch: 0.44, zoom: 1.38, panX: 0, panY: 8 },
  ggv: { yaw: 0.55, pitch: 0.52, zoom: 1.38, panX: 0, panY: 10 },
  chassis: { yaw: -0.52, pitch: 0.54, zoom: 1.35, panX: 0, panY: 8 },
};

function balanceColor(usDeg: number): string {
  if (usDeg > 1.3) return '#38bdf8'; // Sous-virage (bleu)
  if (usDeg < -1.3) return '#ef4444'; // Sur-virage (rouge)
  return '#22c55e'; // Neutre (vert)
}

export const Telemetry3DViewport: React.FC<Telemetry3DViewportProps> = ({
  lap,
  trackName,
  analysis,
  cursorIndex,
  thresholdMm,
  onSelectIndex,
}) => {
  const [mode, setMode] = useState<View3DMode>('track');
  const [trackColor, setTrackColor] = useState<TrackColorMode>('balance');
  const [cam, setCam] = useState<Camera3D>(DEFAULT_CAM.track);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number; moved: boolean }>({
    active: false,
    x: 0,
    y: 0,
    moved: false,
  });

  const handleModeChange = (nextMode: View3DMode) => {
    setMode(nextMode);
    setCam(DEFAULT_CAM[nextMode]);
  };

  // Precompute normalized 3D track coordinates
  const trackPoints3D = useMemo(() => {
    const geom = getTrackGeometry(trackName);
    const samples = lap.samples;
    const minElev = Math.min(...samples.map((s) => s.elevationM), 0);
    const maxElev = Math.max(...samples.map((s) => s.elevationM), 1);
    const elevSpan = Math.max(10, maxElev - minElev);

    return samples.map((s) => {
      const pt = sampleTrackPoint(geom.points, s.distPct);
      const x = (pt.x - 50) / 42;
      const y = -(pt.y - 50) / 42;
      const elevZ = ((s.elevationM - minElev) / elevSpan) * 0.34 - 0.35;
      return { x, y, elevZ, sample: s };
    });
  }, [lap, trackName]);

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

      const curIdx = Math.max(0, Math.min(lap.samples.length - 1, cursorIndex));
      const curSample = lap.samples[curIdx];

      if (mode === 'track') {
        drawGrid3D(ctx, cam, w, h, 1.05, 6, -0.35);

        const maxSpd = Math.max(180, ...lap.samples.map((s) => s.speedKmh));
        const segments: RibbonSegment[] = [];

        for (let i = 0; i < trackPoints3D.length; i++) {
          const a = trackPoints3D[i];
          const b = trackPoints3D[(i + 1) % trackPoints3D.length];

          let heightFactor = 0.25;
          let color = '#22c55e';
          if (trackColor === 'balance') {
            color = balanceColor(a.sample.understeerDeg);
            heightFactor = Math.min(0.55, 0.08 + Math.abs(a.sample.understeerDeg) * 0.09);
          } else if (trackColor === 'inputs') {
            heightFactor = (a.sample.speedKmh / maxSpd) * 0.55;
            if (a.sample.brake > 0.15) color = a.sample.absActive ? '#f59e0b' : '#ef4444';
            else if (a.sample.throttle > 0.7) color = '#22c55e';
            else color = '#38bdf8';
          } else {
            const fHit = a.sample.frontRhMm <= thresholdMm || a.sample.frontBottoming;
            const rHit = a.sample.rearRhMm <= thresholdMm || a.sample.rearBottoming;
            color = fHit || rHit ? '#ef4444' : a.sample.frontRhMm < 8 ? '#f59e0b' : '#00d4ff';
            heightFactor = Math.max(0.05, Math.min(0.52, (a.sample.frontRhMm / 45) * 0.5));
          }

          const bFactor =
            trackColor === 'inputs'
              ? (b.sample.speedKmh / maxSpd) * 0.55
              : trackColor === 'bottoming'
              ? Math.max(0.05, Math.min(0.52, (b.sample.frontRhMm / 45) * 0.5))
              : Math.min(0.55, 0.08 + Math.abs(b.sample.understeerDeg) * 0.09);

          segments.push({
            p0: { x: a.x, y: a.y, z: a.elevZ + heightFactor },
            p1: { x: b.x, y: b.y, z: b.elevZ + bFactor },
            baseZ: a.elevZ,
            color,
            alpha: 0.36,
          });
        }

        drawRibbon3D(ctx, cam, w, h, segments, curIdx);

        // Corner labels with overlap avoidance
        ctx.save();
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        const placedLabels: Array<{ x: number; y: number }> = [];
        for (const c of analysis.corners) {
          const pt = trackPoints3D[c.apexIdx];
          if (!pt) continue;
          const pr = projectPoint({ x: pt.x, y: pt.y, z: pt.elevZ - 0.02 }, cam, w, h);
          const lx = pr.sx + 4;
          const ly = pr.sy + 11;
          if (placedLabels.some((p) => Math.abs(p.x - lx) < 52 && Math.abs(p.y - ly) < 15)) {
            continue;
          }
          placedLabels.push({ x: lx, y: ly });
          const text = c.name.split(' ')[0];
          const tw = ctx.measureText(text).width;
          ctx.fillStyle = 'rgba(6, 8, 12, 0.72)';
          ctx.fillRect(lx - 2, ly - 9, tw + 4, 12);
          ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.fillText(text, lx, ly);
        }
        ctx.restore();

        const curPt = trackPoints3D[curIdx];
        if (curPt) {
          drawMarker3D(
            ctx,
            cam,
            w,
            h,
            { x: curPt.x, y: curPt.y, z: curPt.elevZ + 0.35 },
            '#00d4ff',
            `${Math.round(curSample.speedKmh)} km/h`
          );
        }
      } else if (mode === 'aero') {
        drawGrid3D(ctx, cam, w, h, 0.95, 5, -0.35);
        drawAxes3D(ctx, cam, w, h, { x: -0.95, y: -0.95, z: -0.35 }, [
          { dir: { x: 1.9, y: 0, z: 0 }, label: 'Vitesse (60→280 km/h)', color: '#38bdf8' },
          { dir: { x: 0, y: 1.9, z: 0 }, label: 'Charge Lat/Frein (G)', color: '#a855f7' },
          { dir: { x: 0, y: 0, z: 1.05 }, label: 'Hauteur Caisse (0→60mm)', color: '#f59e0b' },
        ]);

        const zFromMm = (mm: number) => -0.35 + Math.max(0, Math.min(1.0, mm / 60));
        const thZ = zFromMm(thresholdMm);

        // Translucent red bottoming threshold plane
        drawPlane3D(
          ctx,
          cam,
          w,
          h,
          [
            { x: -0.95, y: -0.95, z: thZ },
            { x: 0.95, y: -0.95, z: thZ },
            { x: 0.95, y: 0.95, z: thZ },
            { x: -0.95, y: 0.95, z: thZ },
          ],
          'rgba(239, 68, 68, 0.14)',
          '#ef4444',
          `Seuil ${thresholdMm.toFixed(1)}mm`
        );

        const toAeroPt = (s: (typeof lap.samples)[number], isRear: boolean): Point3D => {
          const x = -0.95 + Math.max(0, Math.min(1, (s.speedKmh - 50) / 235)) * 1.9;
          const loadG = Math.min(2.5, Math.hypot(s.latG, Math.min(0, s.longG)));
          const y = -0.85 + (loadG / 2.5) * 1.7;
          const z = zFromMm(isRear ? s.rearRhMm : s.frontRhMm);
          return { x, y, z };
        };

        // Rear trajectory (subtle purple) + Front trajectory (cyan/red on bottoming)
        const rearSegs: RibbonSegment[] = [];
        const frontSegs: RibbonSegment[] = [];
        for (let i = 0; i < lap.samples.length - 1; i++) {
          const s0 = lap.samples[i];
          const s1 = lap.samples[i + 1];
          rearSegs.push({
            p0: toAeroPt(s0, true),
            p1: toAeroPt(s1, true),
            baseZ: -0.35,
            color: '#a855f7',
            alpha: 0.08,
          });
          const fHit = s0.frontRhMm <= thresholdMm || s0.frontBottoming;
          frontSegs.push({
            p0: toAeroPt(s0, false),
            p1: toAeroPt(s1, false),
            baseZ: -0.35,
            color: fHit ? '#ef4444' : '#00d4ff',
            alpha: fHit ? 0.35 : 0.16,
          });
        }
        drawRibbon3D(ctx, cam, w, h, rearSegs);
        drawRibbon3D(ctx, cam, w, h, frontSegs, curIdx);

        if (curSample) {
          const curPt = toAeroPt(curSample, false);
          drawMarker3D(
            ctx,
            cam,
            w,
            h,
            curPt,
            curSample.frontRhMm <= thresholdMm ? '#ef4444' : '#00d4ff',
            `AV ${curSample.frontRhMm.toFixed(1)}mm @ ${Math.round(curSample.speedKmh)} km/h`
          );
        }
      } else if (mode === 'ggv') {
        drawGrid3D(ctx, cam, w, h, 0.95, 5, -0.35);
        drawAxes3D(ctx, cam, w, h, { x: 0, y: 0, z: -0.35 }, [
          { dir: { x: 0.95, y: 0, z: 0 }, label: 'G-Lat (+Droite)', color: '#38bdf8' },
          { dir: { x: 0, y: 0.95, z: 0 }, label: 'G-Long (+Acc / -Frn)', color: '#22c55e' },
          { dir: { x: 0, y: 0, z: 1.05 }, label: 'Vitesse (Z)', color: '#f59e0b' },
        ]);

        const toGgv = (s: (typeof lap.samples)[number]): Point3D => ({
          x: Math.max(-0.95, Math.min(0.95, s.latG / 2.6)),
          y: Math.max(-0.95, Math.min(0.95, s.longG / 2.4)),
          z: -0.35 + Math.max(0, Math.min(1.0, (s.speedKmh - 50) / 235)),
        });

        const segs: RibbonSegment[] = [];
        for (let i = 0; i < lap.samples.length - 1; i++) {
          const s0 = lap.samples[i];
          const s1 = lap.samples[i + 1];
          segs.push({
            p0: toGgv(s0),
            p1: toGgv(s1),
            baseZ: -0.35,
            color: balanceColor(s0.understeerDeg),
            alpha: 0.12,
          });
        }
        drawRibbon3D(ctx, cam, w, h, segs, curIdx);

        if (curSample) {
          drawMarker3D(
            ctx,
            cam,
            w,
            h,
            toGgv(curSample),
            balanceColor(curSample.understeerDeg),
            `${curSample.latG.toFixed(2)}g / ${curSample.longG.toFixed(2)}g`
          );
        }
      } else if (mode === 'chassis' && curSample) {
        drawGrid3D(ctx, cam, w, h, 0.95, 5, -0.35);

        // 4 corners: FL (+X, +Y), FR (-X, +Y) wait let's place Front at +Y, Left at -X, Right at +X
        const corners = [
          { label: 'FL', x: -0.52, y: 0.52, rh: curSample.frontRhMm, t: curSample.tyres.fl },
          { label: 'FR', x: 0.52, y: 0.52, rh: curSample.frontRhMm, t: curSample.tyres.fr },
          { label: 'RL', x: -0.52, y: -0.52, rh: curSample.rearRhMm, t: curSample.tyres.rl },
          { label: 'RR', x: 0.52, y: -0.52, rh: curSample.rearRhMm, t: curSample.tyres.rr },
        ];

        // Chassis frame connector lines at ride height
        const fz = -0.25 + (curSample.frontRhMm / 60) * 0.45;
        const rz = -0.25 + (curSample.rearRhMm / 60) * 0.45;
        const fL = projectPoint({ x: -0.45, y: 0.52, z: fz }, cam, w, h);
        const fR = projectPoint({ x: 0.45, y: 0.52, z: fz }, cam, w, h);
        const rL = projectPoint({ x: -0.45, y: -0.52, z: rz }, cam, w, h);
        const rR = projectPoint({ x: 0.45, y: -0.52, z: rz }, cam, w, h);

        ctx.save();
        ctx.strokeStyle =
          curSample.frontBottoming || curSample.rearBottoming ? '#ef4444' : '#00d4ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fL.sx, fL.sy);
        ctx.lineTo(fR.sx, fR.sy);
        ctx.lineTo(rR.sx, rR.sy);
        ctx.lineTo(rL.sx, rL.sy);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // Draw 3 thermal I/M/O boxes per corner + ride height pillar
        for (const c of corners) {
          const isLeft = c.x < 0;
          const temps = isLeft ? [c.t.o, c.t.m, c.t.i] : [c.t.i, c.t.m, c.t.o];
          temps.forEach((temp, idx) => {
            const xOff = (idx - 1) * 0.11;
            const heightZ = 0.16 + Math.max(0, Math.min(0.45, ((temp - 40) / 80) * 0.45));
            drawBox3D(
              ctx,
              cam,
              w,
              h,
              { x: c.x + xOff, y: c.y, z: -0.35 },
              { x: 0.095, y: 0.24, z: heightZ },
              getTempColor(temp),
              idx === 1 ? `${c.label} ${Math.round(temp)}°` : undefined
            );
          });

          // Ride height column next to tyre
          const rhHeight = Math.max(0.06, Math.min(0.55, (c.rh / 60) * 0.55));
          drawBox3D(
            ctx,
            cam,
            w,
            h,
            { x: c.x + (isLeft ? 0.22 : -0.22), y: c.y, z: -0.35 },
            { x: 0.07, y: 0.07, z: rhHeight },
            c.rh <= thresholdMm ? '#ef4444' : '#38bdf8',
            `${c.rh.toFixed(1)}mm`
          );
        }
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => ro.disconnect();
  }, [mode, trackColor, cam, trackPoints3D, lap, analysis, cursorIndex, thresholdMm]);

  const curSample = lap.samples[Math.max(0, Math.min(lap.samples.length - 1, cursorIndex))];

  return (
    <div className="w-full h-full flex flex-col rounded-xl border border-white/10 bg-[#090d14] overflow-hidden">
      {/* 3D Toolbar */}
      <div className="px-3 py-2 border-b border-white/10 bg-white/[0.03] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'track', label: 'Circuit 3D' },
              { id: 'aero', label: 'Aéro & Bottoming 3D' },
              { id: 'ggv', label: 'G-G-V 3D' },
              { id: 'chassis', label: 'Châssis & Pneus 3D' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => handleModeChange(t.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                mode === t.id
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                  : 'text-slate-400 hover:text-white bg-white/[0.03] border border-transparent'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {mode === 'track' && (
            <select
              value={trackColor}
              onChange={(e) => setTrackColor(e.target.value as TrackColorMode)}
              className="px-2 py-1 rounded bg-black/50 border border-white/10 text-[11px] font-semibold text-slate-200"
            >
              <option value="balance" className="bg-[#0b0e14]">Couleur : Sous / Sur-virage</option>
              <option value="inputs" className="bg-[#0b0e14]">Couleur : Pédales &amp; Vitesse</option>
              <option value="bottoming" className="bg-[#0b0e14]">Couleur : Bottoming &amp; Hauteur</option>
            </select>
          )}

          {/* Camera presets */}
          <div className="flex items-center rounded bg-black/40 border border-white/10 p-0.5 text-[10px] font-mono">
            <button
              onClick={() => setCam(DEFAULT_CAM[mode])}
              className="px-2 py-0.5 rounded hover:bg-white/10 text-slate-300"
            >
              Iso
            </button>
            <button
              onClick={() => setCam((c) => ({ ...c, pitch: 1.5, yaw: 0 }))}
              className="px-2 py-0.5 rounded hover:bg-white/10 text-slate-300"
            >
              Dessus
            </button>
            <button
              onClick={() => setCam((c) => ({ ...c, pitch: 0.12, yaw: 0 }))}
              className="px-2 py-0.5 rounded hover:bg-white/10 text-slate-300"
            >
              Profil
            </button>
            <button
              onClick={() => setCam(DEFAULT_CAM[mode])}
              className="p-1 rounded hover:bg-white/10 text-slate-400"
              title="Réinitialiser caméra 3D"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* 3D Canvas Area */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 relative cursor-grab active:cursor-grabbing select-none"
        onMouseDown={(e) => {
          dragRef.current = { active: true, x: e.clientX, y: e.clientY, moved: false };
        }}
        onMouseMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true;
          dragRef.current.x = e.clientX;
          dragRef.current.y = e.clientY;
          setCam((c) => ({
            ...c,
            yaw: c.yaw + dx * 0.008,
            pitch: Math.max(0.05, Math.min(1.54, c.pitch + dy * 0.007)),
          }));
        }}
        onMouseUp={(e) => {
          const wasClick = dragRef.current.active && !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasClick && mode === 'track' && containerRef.current) {
            // Click nearest track point
            const rect = containerRef.current.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            let bestIdx = cursorIndex;
            let bestDist = Infinity;
            for (let i = 0; i < trackPoints3D.length; i++) {
              const p = trackPoints3D[i];
              const pr = projectPoint({ x: p.x, y: p.y, z: p.elevZ }, cam, rect.width, rect.height);
              const d = Math.hypot(pr.sx - mx, pr.sy - my);
              if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
              }
            }
            if (bestDist < 42) onSelectIndex(bestIdx);
          }
        }}
        onMouseLeave={() => {
          dragRef.current.active = false;
        }}
        onWheel={(e) => {
          e.preventDefault();
          setCam((c) => ({
            ...c,
            zoom: Math.max(0.55, Math.min(2.4, c.zoom - e.deltaY * 0.001)),
          }));
        }}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Legend overlay */}
        <div className="absolute top-2.5 left-3 flex flex-wrap items-center gap-3 text-[10px] font-mono bg-black/55 border border-white/10 rounded-lg px-2.5 py-1 pointer-events-none">
          {mode === 'track' && trackColor === 'balance' && (
            <>
              <span className="flex items-center gap-1 text-sky-300"><span className="w-2 h-2 rounded-full bg-sky-400" />Sous-virage (+°)</span>
              <span className="flex items-center gap-1 text-emerald-300"><span className="w-2 h-2 rounded-full bg-emerald-400" />Neutre</span>
              <span className="flex items-center gap-1 text-rose-300"><span className="w-2 h-2 rounded-full bg-red-500" />Sur-virage (-°)</span>
            </>
          )}
          {mode === 'track' && trackColor === 'inputs' && (
            <>
              <span className="flex items-center gap-1 text-emerald-300"><span className="w-2 h-2 rounded-full bg-emerald-400" />Gaz</span>
              <span className="flex items-center gap-1 text-rose-300"><span className="w-2 h-2 rounded-full bg-red-500" />Frein</span>
              <span className="flex items-center gap-1 text-amber-300"><span className="w-2 h-2 rounded-full bg-amber-400" />ABS</span>
            </>
          )}
          {mode === 'track' && trackColor === 'bottoming' && (
            <>
              <span className="flex items-center gap-1 text-cyan-300"><span className="w-2 h-2 rounded-full bg-cyan-400" />Garde OK</span>
              <span className="flex items-center gap-1 text-amber-300"><span className="w-2 h-2 rounded-full bg-amber-400" />Proche (&lt;8mm)</span>
              <span className="flex items-center gap-1 text-rose-300"><span className="w-2 h-2 rounded-full bg-red-500" />Talonnage</span>
            </>
          )}
          {mode === 'aero' && (
            <>
              <span className="flex items-center gap-1 text-cyan-300"><span className="w-2 h-2 rounded-full bg-cyan-400" />Hauteur AV</span>
              <span className="flex items-center gap-1 text-purple-300"><span className="w-2 h-2 rounded-full bg-purple-400" />Hauteur AR</span>
              <span className="flex items-center gap-1 text-rose-300"><span className="w-2 h-2 rounded-full bg-red-500" />Plan Seuil ({thresholdMm}mm)</span>
            </>
          )}
          {mode === 'ggv' && (
            <>
              <span className="flex items-center gap-1 text-sky-300"><span className="w-2 h-2 rounded-full bg-sky-400" />Sous-virage</span>
              <span className="flex items-center gap-1 text-emerald-300"><span className="w-2 h-2 rounded-full bg-emerald-400" />Neutre</span>
              <span className="flex items-center gap-1 text-rose-300"><span className="w-2 h-2 rounded-full bg-red-500" />Sur-virage</span>
            </>
          )}
          {mode === 'chassis' && (
            <>
              <span className="text-slate-300">Prismes I / M / O = Température pneus · Colonnes = Garde au sol</span>
            </>
          )}
        </div>

        {/* Bottom right interaction hint & live cursor telemetry */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-400 pointer-events-none">
          <span className="flex items-center gap-1 bg-black/50 px-2 py-0.5 rounded border border-white/10">
            <Eye className="w-3 h-3 text-cyan-400" /> Glisser : orbite 3D · Molette : zoom
          </span>
          {curSample && (
            <span className="bg-black/65 px-2.5 py-0.5 rounded border border-white/10 text-slate-200">
              {Math.round(curSample.distPct * 100)}% · {Math.round(curSample.speedKmh)} km/h · Bal{' '}
              <strong
                className={
                  curSample.understeerDeg > 1.2
                    ? 'text-sky-300'
                    : curSample.understeerDeg < -1.2
                    ? 'text-rose-400'
                    : 'text-emerald-300'
                }
              >
                {curSample.understeerDeg >= 0 ? `+${curSample.understeerDeg.toFixed(1)}° US` : `${curSample.understeerDeg.toFixed(1)}° OS`}
              </strong>{' '}
              · AV {curSample.frontRhMm.toFixed(1)}mm
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
