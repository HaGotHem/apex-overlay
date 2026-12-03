import type { RecordedLap, RecordedSession, TelemetrySample, TyreSample } from '../types/telemetrySession';

const IRSDK_CHAR = 0;
const IRSDK_BOOL = 1;
const IRSDK_INT = 2;
const IRSDK_BITFIELD = 3;
const IRSDK_FLOAT = 4;
const IRSDK_DOUBLE = 5;

interface IbtVar {
  type: number;
  offset: number;
  count: number;
  name: string;
}

function readAsciiZ(bytes: Uint8Array, start: number, maxLen: number): string {
  let end = start;
  const limit = Math.min(bytes.length, start + maxLen);
  while (end < limit && bytes[end] !== 0) end += 1;
  let s = '';
  for (let i = start; i < end; i += 1) {
    s += String.fromCharCode(bytes[i]);
  }
  return s;
}

function readScalar(dv: DataView, base: number, v: IbtVar | undefined, fallback = 0): number {
  if (!v) return fallback;
  const pos = base + v.offset;
  if (pos < 0 || pos + 1 > dv.byteLength) return fallback;
  switch (v.type) {
    case IRSDK_BOOL:
    case IRSDK_CHAR:
      return dv.getUint8(pos);
    case IRSDK_INT:
      return pos + 4 <= dv.byteLength ? dv.getInt32(pos, true) : fallback;
    case IRSDK_BITFIELD:
      return pos + 4 <= dv.byteLength ? dv.getUint32(pos, true) : fallback;
    case IRSDK_FLOAT: {
      if (pos + 4 > dv.byteLength) return fallback;
      const val = dv.getFloat32(pos, true);
      return Number.isFinite(val) ? val : fallback;
    }
    case IRSDK_DOUBLE: {
      if (pos + 8 > dv.byteLength) return fallback;
      const val = dv.getFloat64(pos, true);
      return Number.isFinite(val) ? val : fallback;
    }
    default:
      return fallback;
  }
}

function extractYamlField(yaml: string, key: string): string | null {
  const re = new RegExp(`^\\s*${key}:\\s*(.+?)\\s*$`, 'm');
  const m = yaml.match(re);
  if (!m) return null;
  return m[1].replace(/^['"]|['"]$/g, '').trim();
}

function extractPlayerCarName(yaml: string): string {
  const idxMatch = yaml.match(/DriverCarIdx:\s*(\d+)/);
  const playerIdx = idxMatch ? Number(idxMatch[1]) : 0;
  const driversBlockIdx = yaml.indexOf('Drivers:');
  if (driversBlockIdx >= 0) {
    const sub = yaml.slice(driversBlockIdx);
    const re = new RegExp(
      `-\\s*CarIdx:\\s*${playerIdx}\\b[\\s\\S]{0,600}?CarScreenName:\\s*(.+)`,
      'm'
    );
    const m = sub.match(re);
    if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
  }
  return extractYamlField(yaml, 'CarScreenName') || 'Voiture iRacing';
}

/**
 * Pure TypeScript parser for official iRacing binary `.ibt` telemetry files.
 * Extracts YAML metadata, variable headers, and 60 Hz sample frames into a RecordedSession.
 */
export function parseIbtFile(buffer: ArrayBuffer, fileName = 'session.ibt'): RecordedSession {
  if (buffer.byteLength < 160) {
    throw new Error('Fichier .ibt trop court ou corrompu.');
  }

  const dv = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const tickRate = dv.getInt32(8, true) || 60;
  const sessionInfoLen = dv.getInt32(16, true);
  const sessionInfoOffset = dv.getInt32(20, true);
  const numVars = dv.getInt32(24, true);
  const varHeaderOffset = dv.getInt32(28, true);
  const bufLen = dv.getInt32(36, true);
  const dataOffset = dv.getInt32(52, true); // varBuf[0].bufOffset
  const recordCountHeader = dv.getInt32(140, true); // diskSubHeader.sessionRecordCount

  if (numVars <= 0 || bufLen <= 0 || dataOffset <= 0 || dataOffset >= buffer.byteLength) {
    throw new Error('En-tête binaire .ibt invalide.');
  }

  // Parse YAML session info
  let yamlText = '';
  if (sessionInfoOffset > 0 && sessionInfoLen > 0 && sessionInfoOffset + sessionInfoLen <= buffer.byteLength) {
    const decoder = new TextDecoder('latin1');
    yamlText = decoder.decode(bytes.subarray(sessionInfoOffset, sessionInfoOffset + sessionInfoLen));
  }

  const trackName =
    extractYamlField(yamlText, 'TrackDisplayName') ||
    extractYamlField(yamlText, 'TrackName') ||
    fileName.replace(/\.ibt$/i, '');
  const rawTrackLen = extractYamlField(yamlText, 'TrackLength') || '5.0 km';
  const trackLenMatch = rawTrackLen.match(/([\d.]+)/);
  const trackLengthKm = trackLenMatch ? Number(trackLenMatch[1]) || 5.0 : 5.0;
  const carName = extractPlayerCarName(yamlText);
  const sessionType = extractYamlField(yamlText, 'SessionType') || 'Practice';

  // Read variable headers (144 bytes each)
  const vars = new Map<string, IbtVar>();
  for (let i = 0; i < numVars; i += 1) {
    const off = varHeaderOffset + i * 144;
    if (off + 48 > buffer.byteLength) break;
    const type = dv.getInt32(off, true);
    const offset = dv.getInt32(off + 4, true);
    const count = dv.getInt32(off + 8, true);
    const name = readAsciiZ(bytes, off + 16, 32);
    if (name) vars.set(name, { type, offset, count, name });
  }

  const maxRecordsBySize = Math.floor((buffer.byteLength - dataOffset) / bufLen);
  const totalRecords =
    recordCountHeader > 0 ? Math.min(recordCountHeader, maxRecordsBySize) : maxRecordsBySize;

  if (totalRecords < 10) {
    throw new Error('Aucun échantillon de télémétrie trouvé dans ce fichier .ibt.');
  }

  // Cache hot variable lookups
  const vSessionTime = vars.get('SessionTime');
  const vLap = vars.get('Lap');
  const vLapDistPct = vars.get('LapDistPct');
  const vSpeed = vars.get('Speed');
  const vGear = vars.get('Gear');
  const vRpm = vars.get('RPM');
  const vThrottle = vars.get('Throttle');
  const vBrake = vars.get('Brake');
  const vClutch = vars.get('Clutch');
  const vSteer = vars.get('SteeringWheelAngle');
  const vYawRate = vars.get('YawRate');
  const vLatAccel = vars.get('LatAccel');
  const vLongAccel = vars.get('LongAccel');
  const vVertAccel = vars.get('VertAccel');
  const vAbsActive = vars.get('BrakeABSactive');
  const vAlt = vars.get('Alt');

  const vLfRh = vars.get('LFrideHeight');
  const vRfRh = vars.get('RFrideHeight');
  const vLrRh = vars.get('LRrideHeight');
  const vRrRh = vars.get('RRrideHeight');
  const vLfSv = vars.get('LFshockVel');
  const vRfSv = vars.get('RFshockVel');
  const vLrSv = vars.get('LRshockVel');
  const vRrSv = vars.get('RRshockVel');

  const tyreVars = {
    fl: {
      i: vars.get('LFtempCR') ?? vars.get('LFtempCM'),
      m: vars.get('LFtempCM'),
      o: vars.get('LFtempCL') ?? vars.get('LFtempCM'),
      p: vars.get('LFpressure') ?? vars.get('LFcoldPressure'),
      w: vars.get('LFwearM'),
    },
    fr: {
      i: vars.get('RFtempCL') ?? vars.get('RFtempCM'),
      m: vars.get('RFtempCM'),
      o: vars.get('RFtempCR') ?? vars.get('RFtempCM'),
      p: vars.get('RFpressure') ?? vars.get('RFcoldPressure'),
      w: vars.get('RFwearM'),
    },
    rl: {
      i: vars.get('LRtempCR') ?? vars.get('LRtempCM'),
      m: vars.get('LRtempCM'),
      o: vars.get('LRtempCL') ?? vars.get('LRtempCM'),
      p: vars.get('LRpressure') ?? vars.get('LRcoldPressure'),
      w: vars.get('LRwearM'),
    },
    rr: {
      i: vars.get('RRtempCL') ?? vars.get('RRtempCM'),
      m: vars.get('RRtempCM'),
      o: vars.get('RRtempCR') ?? vars.get('RRtempCM'),
      p: vars.get('RRpressure') ?? vars.get('RRcoldPressure'),
      w: vars.get('RRwearM'),
    },
  };

  const readTyre = (tv: typeof tyreVars.fl, base: number): TyreSample => {
    const m = readScalar(dv, base, tv.m, 78);
    const i = readScalar(dv, base, tv.i, m);
    const o = readScalar(dv, base, tv.o, m);
    const pRaw = readScalar(dv, base, tv.p, 165);
    const wRaw = readScalar(dv, base, tv.w, 0.96);
    return {
      i: Number(i.toFixed(1)),
      m: Number(m.toFixed(1)),
      o: Number(o.toFixed(1)),
      pressureKpa: Number((pRaw > 500 ? pRaw / 1000 : pRaw).toFixed(1)),
      wear: Number((wRaw <= 1.05 ? wRaw * 100 : wRaw).toFixed(1)),
    };
  };

  // Downsample to ~15 Hz (every 4th frame at 60 Hz) so laps have ~400-1500 crisp points without bloating RAM
  const stride = Math.max(1, Math.round(tickRate / 15));

  const lapsMap = new Map<number, { startTime: number; endTime: number; samples: TelemetrySample[] }>();

  for (let rec = 0; rec < totalRecords; rec += stride) {
    const base = dataOffset + rec * bufLen;
    const lapNum = Math.round(readScalar(dv, base, vLap, 0));
    const distPct = readScalar(dv, base, vLapDistPct, -1);
    if (lapNum <= 0 || distPct < 0 || distPct > 1) continue;

    const sessTime = readScalar(dv, base, vSessionTime, rec / tickRate);
    let bucket = lapsMap.get(lapNum);
    if (!bucket) {
      bucket = { startTime: sessTime, endTime: sessTime, samples: [] };
      lapsMap.set(lapNum, bucket);
    }
    bucket.endTime = sessTime;

    const speedMs = readScalar(dv, base, vSpeed, 0);
    const speedKmh = speedMs * 3.6;
    const steerRad = readScalar(dv, base, vSteer, 0);
    const steerDeg = (steerRad * 180) / Math.PI;
    const yawRateRad = readScalar(dv, base, vYawRate, 0);
    const latG = readScalar(dv, base, vLatAccel, 0) / 9.80665;
    const longG = readScalar(dv, base, vLongAccel, 0) / 9.80665;
    const vertG = readScalar(dv, base, vVertAccel, 9.80665) / 9.80665;

    // Estimate understeer angle: expected yaw from steering vs actual yaw
    const expectedYaw = speedMs > 8 ? (steerRad / 14.5) * (speedMs / 2.75) : 0;
    const understeerDeg =
      speedMs > 12 ? Number((((expectedYaw - yawRateRad) * 180) / Math.PI).toFixed(2)) : 0;

    // Ride heights (iRacing reports meters -> mm)
    const lfRh = readScalar(dv, base, vLfRh, 0.032) * 1000;
    const rfRh = readScalar(dv, base, vRfRh, 0.032) * 1000;
    const lrRh = readScalar(dv, base, vLrRh, 0.048) * 1000;
    const rrRh = readScalar(dv, base, vRrRh, 0.048) * 1000;
    const frontRhMm = Number(((lfRh + rfRh) / 2).toFixed(1));
    const rearRhMm = Number(((lrRh + rrRh) / 2).toFixed(1));
    const rakeMm = Number((rearRhMm - frontRhMm).toFixed(1));

    const svF =
      ((Math.abs(readScalar(dv, base, vLfSv, 0)) + Math.abs(readScalar(dv, base, vRfSv, 0))) / 2) *
      1000;
    const svR =
      ((Math.abs(readScalar(dv, base, vLrSv, 0)) + Math.abs(readScalar(dv, base, vRrSv, 0))) / 2) *
      1000;

    const rawClutch = readScalar(dv, base, vClutch, 1);

    bucket.samples.push({
      distPct: Number(distPct.toFixed(4)),
      distMeters: Math.round(distPct * trackLengthKm * 1000),
      timeSec: Number((sessTime - bucket.startTime).toFixed(3)),
      speedKmh: Number(speedKmh.toFixed(1)),
      gear: Math.round(readScalar(dv, base, vGear, 0)),
      rpm: Math.round(readScalar(dv, base, vRpm, 0)),
      throttle: Number(Math.max(0, Math.min(1, readScalar(dv, base, vThrottle, 0))).toFixed(3)),
      brake: Number(Math.max(0, Math.min(1, readScalar(dv, base, vBrake, 0))).toFixed(3)),
      clutch: Number(Math.max(0, Math.min(1, 1 - rawClutch)).toFixed(3)),
      steeringDeg: Number(steerDeg.toFixed(1)),
      yawRateRad: Number(yawRateRad.toFixed(4)),
      understeerDeg,
      latG: Number(latG.toFixed(2)),
      longG: Number(longG.toFixed(2)),
      vertG: Number(vertG.toFixed(2)),
      absActive: readScalar(dv, base, vAbsActive, 0) > 0.5,
      tcActive: false,
      frontRhMm,
      rearRhMm,
      rakeMm,
      frontBottoming: frontRhMm <= 2.5,
      rearBottoming: rearRhMm <= 2.5,
      shockVelFrontMmS: Number(svF.toFixed(1)),
      shockVelRearMmS: Number(svR.toFixed(1)),
      elevationM: Number(readScalar(dv, base, vAlt, 0).toFixed(1)),
      tyres: {
        fl: readTyre(tyreVars.fl, base),
        fr: readTyre(tyreVars.fr, base),
        rl: readTyre(tyreVars.rl, base),
        rr: readTyre(tyreVars.rr, base),
      },
    });
  }

  const laps: RecordedLap[] = [];
  for (const [lapNumber, bucket] of Array.from(lapsMap.entries()).sort((a, b) => a[0] - b[0])) {
    if (bucket.samples.length < 30) continue;
    // Sort by distPct monotonicity filter & check completeness
    const minPct = bucket.samples[0].distPct;
    const maxPct = bucket.samples[bucket.samples.length - 1].distPct;
    const lapTimeSec = Number(Math.max(1, bucket.endTime - bucket.startTime).toFixed(3));
    const complete = minPct < 0.12 && maxPct > 0.88 && lapTimeSec > 15;
    laps.push({
      lapNumber,
      lapTimeSec,
      valid: complete,
      samples: bucket.samples,
    });
  }

  if (laps.length === 0) {
    throw new Error('Aucun tour exploitable trouvé dans le fichier .ibt.');
  }

  const validTimes = laps.filter((l) => l.valid).map((l) => l.lapTimeSec);
  const bestLapSec =
    validTimes.length > 0
      ? Math.min(...validTimes)
      : Math.min(...laps.map((l) => l.lapTimeSec));

  return {
    id: `ibt-${Date.now()}`,
    createdAt: Date.now(),
    trackName,
    carName,
    sessionType,
    trackLengthKm: Number(trackLengthKm.toFixed(3)),
    lapCount: laps.length,
    bestLapSec,
    laps,
  };
}
