import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { TelemetryState } from '../src/types/telemetry';
import type {
  RecordedLap,
  RecordedSession,
  RecordedSessionMeta,
  TelemetrySample,
} from '../src/types/telemetrySession';

export class SessionStore {
  private dirPath: string;

  constructor() {
    this.dirPath = path.join(app.getPath('userData'), 'telemetry-sessions');
  }

  private ensureDir(): void {
    fs.mkdirSync(this.dirPath, { recursive: true });
  }

  private safeFilePath(id: string): string {
    const clean = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(this.dirPath, `${clean}.json`);
  }

  public listSessions(): RecordedSessionMeta[] {
    try {
      this.ensureDir();
      const files = fs.readdirSync(this.dirPath).filter((f) => f.endsWith('.json'));
      const metas: RecordedSessionMeta[] = [];
      for (const f of files) {
        try {
          const parsed = JSON.parse(
            fs.readFileSync(path.join(this.dirPath, f), 'utf-8')
          ) as RecordedSession;
          if (!parsed || !parsed.id) continue;
          metas.push({
            id: parsed.id,
            createdAt: parsed.createdAt,
            trackName: parsed.trackName,
            carName: parsed.carName,
            sessionType: parsed.sessionType,
            trackLengthKm: parsed.trackLengthKm,
            lapCount: parsed.laps?.length ?? parsed.lapCount ?? 0,
            bestLapSec: parsed.bestLapSec ?? 0,
            isDemo: parsed.isDemo,
          });
        } catch {
          // skip corrupt json
        }
      }
      return metas.sort((a, b) => b.createdAt - a.createdAt);
    } catch {
      return [];
    }
  }

  public loadSession(id: string): RecordedSession | null {
    try {
      const fp = this.safeFilePath(id);
      if (!fs.existsSync(fp)) return null;
      return JSON.parse(fs.readFileSync(fp, 'utf-8')) as RecordedSession;
    } catch {
      return null;
    }
  }

  public saveSession(session: RecordedSession): RecordedSessionMeta {
    this.ensureDir();
    const validTimes = session.laps.filter((l) => l.valid && l.lapTimeSec > 10).map((l) => l.lapTimeSec);
    const bestLapSec = validTimes.length > 0 ? Math.min(...validTimes) : session.bestLapSec ?? 0;
    const toWrite: RecordedSession = {
      ...session,
      lapCount: session.laps.length,
      bestLapSec,
    };
    fs.writeFileSync(this.safeFilePath(session.id), JSON.stringify(toWrite), 'utf-8');
    return {
      id: toWrite.id,
      createdAt: toWrite.createdAt,
      trackName: toWrite.trackName,
      carName: toWrite.carName,
      sessionType: toWrite.sessionType,
      trackLengthKm: toWrite.trackLengthKm,
      lapCount: toWrite.lapCount,
      bestLapSec: toWrite.bestLapSec,
      isDemo: toWrite.isDemo,
    };
  }

  public deleteSession(id: string): boolean {
    try {
      const fp = this.safeFilePath(id);
      if (fs.existsSync(fp)) {
        fs.unlinkSync(fp);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

export class LiveLapRecorder {
  private store: SessionStore;
  private currentSession: RecordedSession | null = null;
  private activeLapNum = -1;
  private activeSamples: TelemetrySample[] = [];
  private lastSampleDistPct = -1;
  private wasInGarage = false;

  constructor(store: SessionStore) {
    this.store = store;
  }

  private ensureSession(state: TelemetryState): RecordedSession {
    const keyTrack = state.session.trackName;
    const keyCar = state.player.carName;
    const keyType = state.session.sessionType;

    if (
      !this.currentSession ||
      this.currentSession.trackName !== keyTrack ||
      this.currentSession.carName !== keyCar ||
      this.currentSession.sessionType !== keyType
    ) {
      const now = Date.now();
      this.currentSession = {
        id: `live-${now}`,
        createdAt: now,
        trackName: keyTrack,
        carName: keyCar,
        sessionType: keyType,
        trackLengthKm: state.session.trackLengthKm || 5.0,
        lapCount: 0,
        bestLapSec: 0,
        laps: [],
      };
      this.activeLapNum = state.player.lap;
      this.activeSamples = [];
      this.lastSampleDistPct = -1;
    }
    return this.currentSession;
  }

  public ingest(state: TelemetryState): void {
    if (state.source !== 'iracing' || !state.connected) return;
    const sess = this.ensureSession(state);
    const p = state.player;
    const s = state.session;

    // Save automatically on entering garage
    if (s.isInGarage && !this.wasInGarage && sess.laps.length > 0) {
      this.store.saveSession(sess);
    }
    this.wasInGarage = s.isInGarage;

    if (!s.isOnTrack || s.isInGarage) return;

    // Detect lap transition
    if (p.lap > this.activeLapNum && this.activeLapNum > 0) {
      if (this.activeSamples.length >= 60) {
        const lapTime =
          p.lapLastTime > 10
            ? p.lapLastTime
            : this.activeSamples[this.activeSamples.length - 1].timeSec;
        const closedLap: RecordedLap = {
          lapNumber: this.activeLapNum,
          lapTimeSec: Number(lapTime.toFixed(3)),
          valid: lapTime > 10,
          samples: this.activeSamples,
        };
        sess.laps.push(closedLap);
        if (sess.laps.length > 20) {
          sess.laps.shift();
        }
        this.store.saveSession(sess);
      }
      this.activeLapNum = p.lap;
      this.activeSamples = [];
      this.lastSampleDistPct = -1;
    } else if (this.activeLapNum < 0) {
      this.activeLapNum = p.lap;
    }

    if (p.speedKmh <= 15) return;

    // Sample every >= 0.0025 of lap distance (~400 pts/lap)
    const distDiff =
      this.lastSampleDistPct < 0
        ? 1
        : Math.abs(p.lapDistPct - this.lastSampleDistPct);
    if (distDiff < 0.0025) return;

    this.lastSampleDistPct = p.lapDistPct;
    const trackM = (s.trackLengthKm || 5.0) * 1000;
    const b = p.bottoming;
    const sv = p.shockVelMmS;

    const sample: TelemetrySample = {
      distPct: Number(p.lapDistPct.toFixed(5)),
      distMeters: Math.round(p.lapDistPct * trackM),
      timeSec: Number(p.lapCurrentTime.toFixed(3)),
      speedKmh: Number(p.speedKmh.toFixed(1)),
      gear: p.gear,
      rpm: Math.round(p.rpm),
      throttle: Number(p.throttle.toFixed(3)),
      brake: Number(p.brake.toFixed(3)),
      clutch: Number(p.clutch.toFixed(3)),
      steeringDeg: Number(((p.steeringRad * 180) / Math.PI).toFixed(1)),
      yawRateRad: p.yawRateRad ?? 0,
      understeerDeg: p.understeerDeg ?? 0,
      latG: p.latG,
      longG: p.longG,
      vertG: p.vertG,
      absActive: p.absActive,
      tcActive: p.tcActive,
      frontRhMm: b.frontRideHeightMm,
      rearRhMm: b.rearRideHeightMm,
      rakeMm: p.rakeMm ?? Number((b.rearRideHeightMm - b.frontRideHeightMm).toFixed(1)),
      frontBottoming: b.frontBottoming,
      rearBottoming: b.rearBottoming,
      shockVelFrontMmS: Math.max(Math.abs(sv?.fl ?? 0), Math.abs(sv?.fr ?? 0)),
      shockVelRearMmS: Math.max(Math.abs(sv?.rl ?? 0), Math.abs(sv?.rr ?? 0)),
      elevationM: 0,
      tyres: {
        fl: {
          i: p.tyres.fl.tempR,
          m: p.tyres.fl.tempM,
          o: p.tyres.fl.tempL,
          pressureKpa: p.tyres.fl.pressureKpa,
          wear: p.tyres.fl.wear,
        },
        fr: {
          i: p.tyres.fr.tempL,
          m: p.tyres.fr.tempM,
          o: p.tyres.fr.tempR,
          pressureKpa: p.tyres.fr.pressureKpa,
          wear: p.tyres.fr.wear,
        },
        rl: {
          i: p.tyres.rl.tempR,
          m: p.tyres.rl.tempM,
          o: p.tyres.rl.tempL,
          pressureKpa: p.tyres.rl.pressureKpa,
          wear: p.tyres.rl.wear,
        },
        rr: {
          i: p.tyres.rr.tempL,
          m: p.tyres.rr.tempM,
          o: p.tyres.rr.tempR,
          pressureKpa: p.tyres.rr.pressureKpa,
          wear: p.tyres.rr.wear,
        },
      },
    };
    this.activeSamples.push(sample);
  }

  public getCurrentSession(): RecordedSession | null {
    if (!this.currentSession) return null;
    if (this.currentSession.laps.length > 0) {
      return this.currentSession;
    }
    if (this.activeSamples.length >= 20) {
      return {
        ...this.currentSession,
        lapCount: 1,
        laps: [
          {
            lapNumber: Math.max(1, this.activeLapNum),
            lapTimeSec: this.activeSamples[this.activeSamples.length - 1].timeSec,
            valid: false,
            samples: [...this.activeSamples],
          },
        ],
      };
    }
    return null;
  }
}
