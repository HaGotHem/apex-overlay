import { useCallback, useEffect, useRef, useState } from 'react';
import type { InputSample, TelemetryState } from '../types/telemetry';
import type { DeviceMapperRuntimeState } from '../types/deviceMapper';
import type { AppConfig, WidgetId } from '../types/overlay';
import type { EndurancePlan } from '../types/endurance';

const HIGH_FREQ_WIDGETS = new Set<WidgetId>([
  'pedals',
  'inputs-graph',
  'speed-gear-rpm',
  'race-dashboard',
  'delta',
  'friction-circle',
  'radar',
  'side-bars',
  'car-alongside',
  'spotter-hud',
  'spotter-proximity-arcs',
  'bottoming-detector',
  'electronics-hud',
  'wheel-mapper-hud',
  'pit-stall-assist',
  'pit-lights',
  'boost-battery',
]);

export function getRecommendedFpsForWidget(widgetId?: WidgetId): number {
  if (!widgetId) return 20; // Control Panel / composite default
  return HIGH_FREQ_WIDGETS.has(widgetId) ? 60 : 12;
}

const RING_CAPACITY = 260;

class InputRingBuffer {
  private buf: Array<InputSample | undefined> = new Array(RING_CAPACITY);
  private head = 0;
  private count = 0;
  private cached: InputSample[] = [];
  private dirty = false;

  public push(sample: InputSample): void {
    this.buf[this.head] = sample;
    this.head = (this.head + 1) % RING_CAPACITY;
    if (this.count < RING_CAPACITY) {
      this.count += 1;
    }
    this.dirty = true;
  }

  public toArray(): InputSample[] {
    if (!this.dirty) return this.cached;
    const out = new Array<InputSample>(this.count);
    const start = (this.head - this.count + RING_CAPACITY) % RING_CAPACITY;
    for (let i = 0; i < this.count; i += 1) {
      out[i] = this.buf[(start + i) % RING_CAPACITY] as InputSample;
    }
    this.cached = out;
    this.dirty = false;
    return out;
  }
}

export interface UseTelemetryOptions {
  port?: number;
  maxFps?: number;
  widgetId?: WidgetId;
  host?: string;
  trackInputs?: boolean;
}

interface UseTelemetryResult {
  telemetry: TelemetryState | null;
  inputHistory: InputSample[];
  wsConnected: boolean;
  remoteConfig: AppConfig | null;
  remoteEndurance: EndurancePlan | null;
  mapperState: DeviceMapperRuntimeState | null;
  sendWsMessage: (payload: Record<string, unknown>) => boolean;
}

export function useTelemetry(portOrOpts: number | UseTelemetryOptions = 19850): UseTelemetryResult {
  const opts: UseTelemetryOptions =
    typeof portOrOpts === 'number' ? { port: portOrOpts } : portOrOpts;
  const port = opts.port ?? 19850;
  const host =
    opts.host ??
    (typeof window !== 'undefined' &&
    window.location.hostname &&
    window.location.protocol.startsWith('http')
      ? window.location.hostname
      : '127.0.0.1');
  const maxFps = opts.maxFps ?? getRecommendedFpsForWidget(opts.widgetId);
  const trackInputs =
    opts.trackInputs ?? (!opts.widgetId || opts.widgetId === 'inputs-graph');

  const [frameState, setFrameState] = useState<{
    telemetry: TelemetryState | null;
    inputHistory: InputSample[];
  }>({ telemetry: null, inputHistory: [] });
  const [remoteConfig, setRemoteConfig] = useState<AppConfig | null>(null);
  const [remoteEndurance, setRemoteEndurance] = useState<EndurancePlan | null>(null);
  const [mapperState, setMapperState] = useState<DeviceMapperRuntimeState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const ringRef = useRef<InputRingBuffer>(new InputRingBuffer());
  const wsRef = useRef<WebSocket | null>(null);
  const lastCommitRef = useRef<number>(0);
  const pendingStateRef = useRef<TelemetryState | null>(null);
  const rafRef = useRef<number | null>(null);

  const sendWsMessage = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;
    const minIntervalMs = maxFps >= 60 ? 0 : Math.floor(1000 / Math.max(1, maxFps));

    const flush = () => {
      rafRef.current = null;
      if (disposed || !pendingStateRef.current) return;
      const now = performance.now();
      if (minIntervalMs > 0 && now - lastCommitRef.current < minIntervalMs) {
        rafRef.current = window.requestAnimationFrame(flush);
        return;
      }
      const next = pendingStateRef.current;
      pendingStateRef.current = null;
      lastCommitRef.current = now;
      setFrameState({
        telemetry: next,
        inputHistory: trackInputs ? ringRef.current.toArray() : [],
      });
    };

    const connect = () => {
      if (disposed) return;
      try {
        const wsProto =
          typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss' : 'ws';
        ws = new WebSocket(`${wsProto}://${host}:${port}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!disposed) setWsConnected(true);
        };

        ws.onmessage = (event) => {
          if (disposed) return;
          try {
            const msg = JSON.parse(event.data as string) as
              | { type: 'telemetry'; data: TelemetryState }
              | { type: 'config'; data: AppConfig }
              | { type: 'endurance'; data: EndurancePlan }
              | { type: 'mapper'; data: DeviceMapperRuntimeState };
            if (msg.type === 'telemetry') {
              const state = msg.data;
              if (trackInputs) {
                const p = state.player;
                ringRef.current.push({
                  t: state.timestamp,
                  throttle: p.throttle,
                  brake: p.brake,
                  clutch: p.clutch,
                  steering: Math.max(-1, Math.min(1, p.steeringRad / Math.max(0.5, p.steeringMaxRad))),
                  abs: p.absActive,
                  speedKmh: p.speedKmh,
                });
              }
              pendingStateRef.current = state;
              const now = performance.now();
              if (minIntervalMs === 0 || now - lastCommitRef.current >= minIntervalMs) {
                if (rafRef.current !== null) {
                  window.cancelAnimationFrame(rafRef.current);
                  rafRef.current = null;
                }
                lastCommitRef.current = now;
                pendingStateRef.current = null;
                setFrameState({
                  telemetry: state,
                  inputHistory: trackInputs ? ringRef.current.toArray() : [],
                });
              } else if (rafRef.current === null) {
                rafRef.current = window.requestAnimationFrame(flush);
              }
            } else if (msg.type === 'config') {
              setRemoteConfig(msg.data);
            } else if (msg.type === 'endurance') {
              setRemoteEndurance(msg.data);
            } else if (msg.type === 'mapper') {
              setMapperState(msg.data);
            }
          } catch {
            // ignore bad frame
          }
        };

        ws.onclose = () => {
          if (wsRef.current === ws) wsRef.current = null;
          if (!disposed) {
            setWsConnected(false);
            reconnectTimer = window.setTimeout(connect, 1500);
          }
        };

        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        reconnectTimer = window.setTimeout(connect, 2000);
      }
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      ws?.close();
      wsRef.current = null;
    };
  }, [host, port, maxFps, trackInputs]);

  return {
    telemetry: frameState.telemetry,
    inputHistory: frameState.inputHistory,
    wsConnected,
    remoteConfig,
    remoteEndurance,
    mapperState,
    sendWsMessage,
  };
}
