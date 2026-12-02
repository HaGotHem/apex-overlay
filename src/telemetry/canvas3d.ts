export interface Camera3D {
  yaw: number; // radians around vertical Z
  pitch: number; // radians (0 = side profile, ~0.65 = isometric, ~1.52 = top-down)
  zoom: number;
  panX: number;
  panY: number;
}

export interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export function projectPoint(
  pt: Point3D,
  cam: Camera3D,
  width: number,
  height: number
): ProjectedPoint {
  const cosYaw = Math.cos(cam.yaw);
  const sinYaw = Math.sin(cam.yaw);
  const cosPitch = Math.cos(cam.pitch);
  const sinPitch = Math.sin(cam.pitch);

  const rx = pt.x * cosYaw - pt.y * sinYaw;
  const ry = pt.x * sinYaw + pt.y * cosYaw;

  const up = pt.z * cosPitch + ry * sinPitch;
  const depth = Math.max(0.4, 3.2 + ry * cosPitch - pt.z * sinPitch);

  const focal = Math.min(width, height) * 0.72 * cam.zoom;
  const scale = focal / depth;

  return {
    sx: width * 0.5 + cam.panX + rx * scale,
    sy: height * 0.54 + cam.panY - up * scale,
    depth,
    scale,
  };
}

export function drawGrid3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  size = 1.0,
  steps = 6,
  z = -0.35
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;

  for (let i = -steps; i <= steps; i++) {
    const t = (i / steps) * size;
    const a = projectPoint({ x: -size, y: t, z }, cam, w, h);
    const b = projectPoint({ x: size, y: t, z }, cam, w, h);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();

    const c = projectPoint({ x: t, y: -size, z }, cam, w, h);
    const d = projectPoint({ x: t, y: size, z }, cam, w, h);
    ctx.beginPath();
    ctx.moveTo(c.sx, c.sy);
    ctx.lineTo(d.sx, d.sy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawAxes3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  origin: Point3D,
  axes: Array<{ dir: Point3D; label: string; color: string }>
): void {
  ctx.save();
  ctx.font = '600 10px "JetBrains Mono", monospace';
  const o = projectPoint(origin, cam, w, h);
  for (const ax of axes) {
    const end = projectPoint(
      {
        x: origin.x + ax.dir.x,
        y: origin.y + ax.dir.y,
        z: origin.z + ax.dir.z,
      },
      cam,
      w,
      h
    );
    ctx.strokeStyle = ax.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(o.sx, o.sy);
    ctx.lineTo(end.sx, end.sy);
    ctx.stroke();

    ctx.fillStyle = ax.color;
    ctx.fillText(ax.label, end.sx + 5, end.sy + 3);
  }
  ctx.restore();
}

export function drawPlane3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  corners: [Point3D, Point3D, Point3D, Point3D],
  fill: string,
  stroke: string,
  label?: string
): void {
  const pts = corners.map((c) => projectPoint(c, cam, w, h));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  if (label) {
    ctx.setLineDash([]);
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillStyle = stroke;
    ctx.fillText(label, pts[1].sx + 6, pts[1].sy + 3);
  }
  ctx.restore();
}

export interface RibbonSegment {
  p0: Point3D;
  p1: Point3D;
  baseZ: number;
  color: string;
  alpha?: number;
}

export function drawRibbon3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  segments: RibbonSegment[],
  highlightedIdx?: number
): void {
  const projected = segments.map((seg, idx) => {
    const top0 = projectPoint(seg.p0, cam, w, h);
    const top1 = projectPoint(seg.p1, cam, w, h);
    const bot0 = projectPoint({ x: seg.p0.x, y: seg.p0.y, z: seg.baseZ }, cam, w, h);
    const bot1 = projectPoint({ x: seg.p1.x, y: seg.p1.y, z: seg.baseZ }, cam, w, h);
    const avgDepth = (top0.depth + top1.depth + bot0.depth + bot1.depth) / 4;
    return { idx, seg, top0, top1, bot0, bot1, avgDepth };
  });

  // Painter's sort back-to-front
  projected.sort((a, b) => b.avgDepth - a.avgDepth);

  ctx.save();
  for (const item of projected) {
    const { top0, top1, bot0, bot1, seg, idx } = item;
    ctx.beginPath();
    ctx.moveTo(bot0.sx, bot0.sy);
    ctx.lineTo(top0.sx, top0.sy);
    ctx.lineTo(top1.sx, top1.sy);
    ctx.lineTo(bot1.sx, bot1.sy);
    ctx.closePath();
    ctx.globalAlpha = seg.alpha ?? 0.34;
    ctx.fillStyle = seg.color;
    ctx.fill();

    ctx.globalAlpha = idx === highlightedIdx ? 1 : 0.95;
    ctx.strokeStyle = idx === highlightedIdx ? '#ffffff' : seg.color;
    ctx.lineWidth = idx === highlightedIdx ? 3.5 : 2.4;
    ctx.beginPath();
    ctx.moveTo(top0.sx, top0.sy);
    ctx.lineTo(top1.sx, top1.sy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBox3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  center: Point3D,
  size: Point3D,
  color: string,
  topLabel?: string
): void {
  const hx = size.x / 2;
  const hy = size.y / 2;
  const z0 = center.z;
  const z1 = center.z + size.z;

  const corners: Point3D[] = [
    { x: center.x - hx, y: center.y - hy, z: z0 },
    { x: center.x + hx, y: center.y - hy, z: z0 },
    { x: center.x + hx, y: center.y + hy, z: z0 },
    { x: center.x - hx, y: center.y + hy, z: z0 },
    { x: center.x - hx, y: center.y - hy, z: z1 },
    { x: center.x + hx, y: center.y - hy, z: z1 },
    { x: center.x + hx, y: center.y + hy, z: z1 },
    { x: center.x - hx, y: center.y + hy, z: z1 },
  ];

  const p = corners.map((c) => projectPoint(c, cam, w, h));
  const faces: Array<{ idx: [number, number, number, number]; shade: number }> = [
    { idx: [0, 1, 2, 3], shade: 0.45 }, // bottom
    { idx: [0, 1, 5, 4], shade: 0.72 }, // front
    { idx: [1, 2, 6, 5], shade: 0.85 }, // right
    { idx: [2, 3, 7, 6], shade: 0.65 }, // back
    { idx: [3, 0, 4, 7], shade: 0.78 }, // left
    { idx: [4, 5, 6, 7], shade: 1.0 }, // top
  ];

  const sorted = faces
    .map((f) => ({
      ...f,
      depth: f.idx.reduce((s, k) => s + p[k].depth, 0) / 4,
    }))
    .sort((a, b) => b.depth - a.depth);

  ctx.save();
  for (const f of sorted) {
    ctx.beginPath();
    ctx.moveTo(p[f.idx[0]].sx, p[f.idx[0]].sy);
    for (let i = 1; i < 4; i++) ctx.lineTo(p[f.idx[i]].sx, p[f.idx[i]].sy);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75 * f.shade;
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (topLabel) {
    const topCenter = projectPoint({ x: center.x, y: center.y, z: z1 + 0.04 }, cam, w, h);
    ctx.globalAlpha = 1;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(topLabel, topCenter.sx, topCenter.sy);
  }
  ctx.restore();
}

export function drawMarker3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  pt: Point3D,
  color = '#00d4ff',
  label?: string
): void {
  const p = projectPoint(pt, cam, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, 11, 0, Math.PI * 2);
  ctx.fillStyle = `${color}44`;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(p.sx, p.sy, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (label) {
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, p.sx + 10, p.sy - 6);
  }
  ctx.restore();
}
