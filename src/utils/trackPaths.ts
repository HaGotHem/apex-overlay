export interface TrackPoint {
  x: number;
  y: number;
}

export interface TrackGeometry {
  name: string;
  points: TrackPoint[];
  pitPoints?: TrackPoint[];
}

// Normalized [0..100] closed-loop polyline coordinates for popular iRacing circuits
const SPA_POINTS: TrackPoint[] = [
  { x: 25, y: 72 }, // Start/Finish
  { x: 18, y: 80 }, // La Source approach
  { x: 15, y: 84 }, // La Source hairpin
  { x: 22, y: 78 }, // Exit La Source
  { x: 30, y: 66 }, // Descent to Eau Rouge
  { x: 36, y: 56 }, // Eau Rouge
  { x: 38, y: 47 }, // Raidillon
  { x: 48, y: 31 }, // Kemmel straight
  { x: 60, y: 17 }, // Les Combes braking
  { x: 67, y: 16 }, // Les Combes right
  { x: 70, y: 22 }, // Malmedy
  { x: 64, y: 29 }, // Bruxelles approach
  { x: 62, y: 34 }, // Bruxelles hairpin
  { x: 73, y: 36 }, // Speaker's corner
  { x: 84, y: 38 }, // Pouhon entry
  { x: 88, y: 44 }, // Pouhon apex
  { x: 80, y: 51 }, // Fagnes entry
  { x: 75, y: 57 }, // Campus
  { x: 83, y: 63 }, // Stavelot 1
  { x: 81, y: 72 }, // Stavelot 2
  { x: 68, y: 78 }, // Blanchimont 1
  { x: 54, y: 81 }, // Blanchimont 2
  { x: 41, y: 82 }, // Bus Stop approach
  { x: 36, y: 76 }, // Bus Stop right
  { x: 32, y: 78 }, // Bus Stop left
  { x: 28, y: 74 }, // Back to S/F
];

const MONZA_POINTS: TrackPoint[] = [
  { x: 20, y: 76 },
  { x: 76, y: 76 },
  { x: 82, y: 73 },
  { x: 80, y: 67 },
  { x: 85, y: 61 },
  { x: 82, y: 45 },
  { x: 70, y: 26 },
  { x: 60, y: 22 },
  { x: 54, y: 28 },
  { x: 45, y: 24 },
  { x: 35, y: 30 },
  { x: 32, y: 44 },
  { x: 26, y: 50 },
  { x: 18, y: 52 },
  { x: 14, y: 64 },
  { x: 16, y: 74 },
];

const GENERIC_GP_POINTS: TrackPoint[] = [
  { x: 22, y: 78 },
  { x: 72, y: 78 },
  { x: 84, y: 70 },
  { x: 86, y: 54 },
  { x: 74, y: 44 },
  { x: 80, y: 28 },
  { x: 68, y: 16 },
  { x: 46, y: 18 },
  { x: 40, y: 34 },
  { x: 26, y: 26 },
  { x: 14, y: 38 },
  { x: 16, y: 64 },
];

const TRACK_LIBRARY: Array<{ match: RegExp; geometry: TrackGeometry }> = [
  {
    match: /spa|francorchamps/i,
    geometry: {
      name: 'Circuit de Spa-Francorchamps',
      points: SPA_POINTS,
      pitPoints: [
        { x: 33, y: 75 },
        { x: 25, y: 69 },
        { x: 18, y: 77 },
      ],
    },
  },
  {
    match: /monza/i,
    geometry: {
      name: 'Autodromo Nazionale Monza',
      points: MONZA_POINTS,
    },
  },
];

export function getTrackGeometry(trackName: string): TrackGeometry {
  for (const entry of TRACK_LIBRARY) {
    if (entry.match.test(trackName)) {
      return entry.geometry;
    }
  }
  return {
    name: trackName || 'Circuit',
    points: GENERIC_GP_POINTS,
  };
}

/**
 * Sample a point along a closed-loop polyline at normalized lapDistPct [0..1]
 */
export function sampleTrackPoint(points: TrackPoint[], pct: number): { x: number; y: number; angleRad: number } {
  const n = points.length;
  if (n < 2) return { x: 50, y: 50, angleRad: 0 };

  const wrapped = ((pct % 1) + 1) % 1;
  const segLengths: number[] = [];
  let total = 0;

  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    segLengths.push(d);
    total += d;
  }

  let target = wrapped * total;
  for (let i = 0; i < n; i++) {
    const len = segLengths[i];
    if (target <= len || i === n - 1) {
      const a = points[i];
      const b = points[(i + 1) % n];
      const t = len > 0 ? target / len : 0;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angleRad: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    target -= len;
  }

  return { x: points[0].x, y: points[0].y, angleRad: 0 };
}

export function buildSvgPath(points: TrackPoint[], closed = true): string {
  if (points.length === 0) return '';
  const cmds = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  if (closed) cmds.push('Z');
  return cmds.join(' ');
}
