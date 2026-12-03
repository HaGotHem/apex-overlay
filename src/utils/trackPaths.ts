import type { TelemetryState } from '../types/telemetry';

export interface TrackPoint {
  x: number;
  y: number;
}

export interface TrackGeometry {
  name: string;
  points: TrackPoint[];
  pitPoints?: TrackPoint[];
  source?: 'recorded' | 'library' | 'generic';
}

const STORAGE_KEY = 'apex_recorded_tracks_v1';

// Normalized [0..100] closed-loop polyline coordinates for popular iRacing circuits
const SPA_POINTS: TrackPoint[] = [
  { x: 25, y: 72 },
  { x: 18, y: 80 },
  { x: 15, y: 84 },
  { x: 22, y: 78 },
  { x: 30, y: 66 },
  { x: 36, y: 56 },
  { x: 38, y: 47 },
  { x: 48, y: 31 },
  { x: 60, y: 17 },
  { x: 67, y: 16 },
  { x: 70, y: 22 },
  { x: 64, y: 29 },
  { x: 62, y: 34 },
  { x: 73, y: 36 },
  { x: 84, y: 38 },
  { x: 88, y: 44 },
  { x: 80, y: 51 },
  { x: 75, y: 57 },
  { x: 83, y: 63 },
  { x: 81, y: 72 },
  { x: 68, y: 78 },
  { x: 54, y: 81 },
  { x: 41, y: 82 },
  { x: 36, y: 76 },
  { x: 32, y: 78 },
  { x: 28, y: 74 },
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
      source: 'library',
    },
  },
  {
    match: /monza/i,
    geometry: {
      name: 'Autodromo Nazionale Monza',
      points: MONZA_POINTS,
      source: 'library',
    },
  },
];

// --- Auto-Recorded Real Track Cache & Live Integrator ---

function makeTrackKey(trackName: string, trackId?: number): string {
  const cleanName = (trackName || 'unknown').trim().toLowerCase();
  return trackId && trackId > 0 ? `${trackId}:${cleanName}` : cleanName;
}

let cachedRecordedMap: Record<string, TrackPoint[]> | null = null;

function loadRecordedCache(): Record<string, TrackPoint[]> {
  if (cachedRecordedMap) return cachedRecordedMap;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, TrackPoint[]>;
      if (parsed && typeof parsed === 'object') {
        cachedRecordedMap = parsed;
        return cachedRecordedMap;
      }
    }
  } catch {
    // ignore storage errors
  }
  cachedRecordedMap = {};
  return cachedRecordedMap;
}

function saveRecordedTrack(key: string, points: TrackPoint[]): void {
  const cache = loadRecordedCache();
  cache[key] = points;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    }
  } catch {
    // ignore quota errors
  }
}

interface RecorderState {
  key: string;
  buckets: Array<{ x: number; y: number } | null>;
  posX: number;
  posY: number;
  lastTs: number;
  lastPct: number;
  filledCount: number;
}

const BUCKET_COUNT = 96;
let activeRecorder: RecorderState | null = null;

function finalizeRecordedBuckets(buckets: Array<{ x: number; y: number } | null>): TrackPoint[] | null {
  // Fill small missing gaps by linear interpolation
  const filled: Array<{ x: number; y: number }> = new Array(BUCKET_COUNT);
  const validIndices: number[] = [];
  for (let i = 0; i < BUCKET_COUNT; i += 1) {
    if (buckets[i]) validIndices.push(i);
  }
  if (validIndices.length < Math.floor(BUCKET_COUNT * 0.78)) return null;

  for (let i = 0; i < BUCKET_COUNT; i += 1) {
    if (buckets[i]) {
      filled[i] = { ...buckets[i]! };
    } else {
      // Find nearest previous and next valid buckets circularly
      let prevIdx = i;
      let prevDist = 0;
      while (!buckets[prevIdx] && prevDist < BUCKET_COUNT) {
        prevIdx = (prevIdx - 1 + BUCKET_COUNT) % BUCKET_COUNT;
        prevDist += 1;
      }
      let nextIdx = i;
      let nextDist = 0;
      while (!buckets[nextIdx] && nextDist < BUCKET_COUNT) {
        nextIdx = (nextIdx + 1) % BUCKET_COUNT;
        nextDist += 1;
      }
      const a = buckets[prevIdx]!;
      const b = buckets[nextIdx]!;
      const t = prevDist / Math.max(1, prevDist + nextDist);
      filled[i] = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
  }

  // Linear loop-closure drift correction so end aligns seamlessly with start
  const start = filled[0];
  const end = filled[BUCKET_COUNT - 1];
  const driftX = end.x - start.x;
  const driftY = end.y - start.y;
  const closed = filled.map((pt, i) => {
    const frac = i / (BUCKET_COUNT - 1);
    return {
      x: pt.x - driftX * frac,
      y: pt.y - driftY * frac,
    };
  });

  // Normalize to [8..92] preserving aspect ratio
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of closed) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const maxSpan = Math.max(spanX, spanY);
  const scale = 82 / maxSpan;
  const offX = 50 - (spanX * scale) / 2;
  const offY = 50 - (spanY * scale) / 2;

  return closed.map((pt) => ({
    x: Number((offX + (pt.x - minX) * scale).toFixed(2)),
    y: Number((offY + (pt.y - minY) * scale).toFixed(2)),
  }));
}

/**
 * Ingests live telemetry frames to automatically learn and cache the true track
 * outline of any iRacing circuit within 1 lap. Returns recording progress (0..100)
 * when learning a track, or null when idle / already cached.
 */
export function ingestTrackRecorderSample(telemetry: TelemetryState): number | null {
  if (telemetry.source !== 'iracing' || !telemetry.session.isOnTrack || telemetry.player.onPitRoad) {
    return null;
  }
  const key = makeTrackKey(telemetry.session.trackName, telemetry.session.trackId);
  const cache = loadRecordedCache();
  if (cache[key]) return null;

  const speedMs = telemetry.player.speedKmh / 3.6;
  if (speedMs < 4) return null;

  const now = telemetry.timestamp || Date.now();
  const pct = ((telemetry.player.lapDistPct % 1) + 1) % 1;

  if (!activeRecorder || activeRecorder.key !== key) {
    activeRecorder = {
      key,
      buckets: new Array(BUCKET_COUNT).fill(null),
      posX: 0,
      posY: 0,
      lastTs: now,
      lastPct: pct,
      filledCount: 0,
    };
  }

  const dt = Math.min(0.25, Math.max(0.004, (now - activeRecorder.lastTs) / 1000));
  activeRecorder.lastTs = now;

  // Dead-reckoning integration from real car heading (carYawRad) + speed
  const yaw = telemetry.weather.carYawRad || 0;
  activeRecorder.posX += Math.cos(yaw) * speedMs * dt;
  activeRecorder.posY -= Math.sin(yaw) * speedMs * dt;

  const bucketIdx = Math.min(BUCKET_COUNT - 1, Math.floor(pct * BUCKET_COUNT));
  if (!activeRecorder.buckets[bucketIdx]) {
    activeRecorder.filledCount += 1;
  }
  activeRecorder.buckets[bucketIdx] = { x: activeRecorder.posX, y: activeRecorder.posY };

  const wrappedStart = activeRecorder.lastPct > 0.85 && pct < 0.15;
  activeRecorder.lastPct = pct;

  if ((wrappedStart && activeRecorder.filledCount >= BUCKET_COUNT * 0.8) || activeRecorder.filledCount >= BUCKET_COUNT - 2) {
    const normalized = finalizeRecordedBuckets(activeRecorder.buckets);
    if (normalized) {
      saveRecordedTrack(key, normalized);
      activeRecorder = null;
      return null;
    }
  }

  return Math.min(99, Math.round((activeRecorder.filledCount / BUCKET_COUNT) * 100));
}

export function clearRecordedTrack(trackName: string, trackId?: number): void {
  const key = makeTrackKey(trackName, trackId);
  const cache = loadRecordedCache();
  delete cache[key];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    }
  } catch {
    // ignore
  }
}

export function getTrackGeometry(trackName: string, trackId?: number): TrackGeometry {
  const key = makeTrackKey(trackName, trackId);
  const cache = loadRecordedCache();
  if (cache[key] && cache[key].length >= 16) {
    return {
      name: trackName || 'Circuit',
      points: cache[key],
      source: 'recorded',
    };
  }

  for (const entry of TRACK_LIBRARY) {
    if (entry.match.test(trackName)) {
      return entry.geometry;
    }
  }
  return {
    name: trackName || 'Circuit',
    points: GENERIC_GP_POINTS,
    source: 'generic',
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
