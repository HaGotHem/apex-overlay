import { useEffect, useRef, useState } from 'react';
import type { InputSample, TelemetryState } from '../types/telemetry';
import type { AppConfig } from '../types/overlay';

interface UseTelemetryResult {
  telemetry: TelemetryState | null;
  inputHistory: InputSample[];
  wsConnected: boolean;
  remoteConfig: AppConfig | null;
}

export function useTelemetry(port = 19850): UseTelemetryResult {
  const [telemetry, setTelemetry] = useState<TelemetryState | null>(null);
  const [remoteConfig, setRemoteConfig] = useState<AppConfig | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const historyRef = useRef<InputSample[]>([]);
  const [, setTick] = useState(0);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      try {
        ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);

        ws.onopen = () => {
          if (!disposed) setWsConnected(true);
        };

        ws.onmessage = (event) => {
          if (disposed) return;
          try {
            const msg = JSON.parse(event.data as string) as
              | { type: 'telemetry'; data: TelemetryState }
              | { type: 'config'; data: AppConfig };
            if (msg.type === 'telemetry') {
              const state = msg.data;
              const p = state.player;
              const sample: InputSample = {
                t: state.timestamp,
                throttle: p.throttle,
                brake: p.brake,
                clutch: p.clutch,
                steering: Math.max(-1, Math.min(1, p.steeringRad / Math.max(0.5, p.steeringMaxRad))),
                abs: p.absActive,
                speedKmh: p.speedKmh,
              };
              const buf = historyRef.current;
              buf.push(sample);
              if (buf.length > 260) buf.shift();
              setTelemetry(state);
              setTick((n) => (n + 1) % 1000000);
            } else if (msg.type === 'config') {
              setRemoteConfig(msg.data);
            }
          } catch {
            // ignore bad frame
          }
        };

        ws.onclose = () => {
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
      ws?.close();
    };
  }, [port]);

  return {
    telemetry,
    inputHistory: historyRef.current,
    wsConnected,
    remoteConfig,
  };
}
