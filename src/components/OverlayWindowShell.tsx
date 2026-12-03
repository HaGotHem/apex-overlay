import React, { useEffect, useRef, useState } from 'react';
import { Lock, Move } from 'lucide-react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useTelemetry } from '../hooks/useTelemetry';
import { WIDGET_MAP } from '../registry/widgets';
import type { DeviceMapperRuntimeState } from '../types/deviceMapper';
import type { WidgetId } from '../types/overlay';
import { evaluateWidgetVisibility } from '../utils/visibilityEngine';
import { WidgetRenderer } from './WidgetRenderer';

interface OverlayWindowShellProps {
  widgetId: WidgetId;
  port: number;
  isObsMode: boolean;
}

export const OverlayWindowShell: React.FC<OverlayWindowShellProps> = ({
  widgetId,
  port,
  isObsMode,
}) => {
  const { telemetry, inputHistory, remoteConfig, mapperState: wsMapperState } = useTelemetry({
    port,
    widgetId,
  });
  const { config, updateSettings } = useAppConfig(remoteConfig);
  const [ipcMapperState, setIpcMapperState] = useState<DeviceMapperRuntimeState | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lastReportedHeightRef = useRef<number>(0);
  const fitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const api = window.apexAPI;
    if (!api) return;
    api.getMapperState().then(setIpcMapperState).catch(() => {});
    const unsub = api.onMapperState(setIpcMapperState);
    return () => unsub();
  }, []);

  const mapperState = wsMapperState ?? ipcMapperState;

  const meta = WIDGET_MAP[widgetId];
  const widgetConfig = config.widgets[widgetId];
  const unlocked = !config.settings.locked && !isObsMode;

  useEffect(() => {
    if (!widgetConfig?.autoFitHeight || isObsMode || !window.apexAPI) return;
    const el = contentRef.current;
    if (!el) return;

    const sendHeight = (rawH: number) => {
      const nextH = Math.ceil(rawH);
      if (nextH < 40 || Math.abs(nextH - lastReportedHeightRef.current) <= 3) return;
      if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
      fitTimerRef.current = setTimeout(() => {
        lastReportedHeightRef.current = nextH;
        window.apexAPI?.fitOverlayHeight(widgetId, nextH).catch(() => {});
      }, 120);
    };

    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        sendHeight(entry.contentRect.height);
      }
    });
    obs.observe(el);

    return () => {
      obs.disconnect();
      if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    };
  }, [widgetId, widgetConfig?.autoFitHeight, isObsMode]);

  if (!meta || !widgetConfig) {
    return null;
  }

  const vis = evaluateWidgetVisibility(widgetId, widgetConfig, config.settings, telemetry, {
    unlocked,
    isObsMode,
  });

  const fadeMs = config.settings.lowPerformanceMode
    ? 0
    : widgetConfig.visibility?.fadeDurationMs ?? 200;

  if (!vis.visible && !unlocked && fadeMs === 0) {
    return null;
  }

  const scale = Math.max(0.5, Math.min(2, widgetConfig.scale ?? 1));
  const useAutoHeight = Boolean(widgetConfig.autoFitHeight && !isObsMode);

  return (
    <div
      className={`relative w-full h-full bg-transparent box-border overflow-hidden ${
        unlocked ? 'electron-drag cursor-move' : ''
      }`}
      style={{
        opacity: vis.visible || unlocked ? 1 : 0,
        pointerEvents: vis.visible || unlocked ? 'auto' : 'none',
        transition: fadeMs > 0 ? `opacity ${fadeMs}ms ease` : undefined,
      }}
    >
      {/* Scaled content container at exact logical dimensions */}
      <div
        ref={contentRef}
        style={{
          width: isObsMode ? '100%' : `${widgetConfig.width}px`,
          height: isObsMode ? '100%' : useAutoHeight ? 'auto' : `${widgetConfig.height}px`,
          transform: !isObsMode && scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: 'top left',
        }}
      >
        {telemetry ? (
          <WidgetRenderer
            widgetId={widgetId}
            telemetry={telemetry}
            inputHistory={inputHistory}
            config={config}
            widgetConfig={widgetConfig}
            mapperState={mapperState}
          />
        ) : (
          <div className="w-full h-full rounded-md bg-[#0a0b0e]/85 border border-white/10 flex items-center justify-center text-[11px] text-slate-400 font-mono">
            Connexion télémétrie...
          </div>
        )}
      </div>

      {/* Non-destructive unlocked editing overlay */}
      {unlocked && (
        <>
          <div
            className="pointer-events-none absolute inset-0 rounded-md"
            style={{
              outline: '1.5px dashed rgba(245, 158, 11, 0.85)',
              outlineOffset: '-2px',
            }}
          />
          {/* Corner resize visual grips (Electron native edges remain draggable) */}
          <span className="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-amber-400 rounded-tl-sm" />
          <span className="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-amber-400 rounded-tr-sm" />
          <span className="pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-amber-400 rounded-bl-sm" />
          <span className="pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-amber-400 rounded-br-sm" />

          <div className="electron-drag pointer-events-auto absolute top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#0c0d11]/92 border border-amber-400/55 text-amber-300 text-[9.5px] font-bold tracking-wider uppercase flex items-center gap-1.5 shadow-md whitespace-nowrap">
            <Move className="w-2.5 h-2.5" />
            <span>{meta.name}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                updateSettings({ locked: true });
              }}
              className="electron-no-drag ml-0.5 p-0.5 rounded hover:bg-amber-400/20 text-amber-200"
              title="Verrouiller les overlays"
            >
              <Lock className="w-2.5 h-2.5" />
            </button>
          </div>
          <div className="pointer-events-none absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded bg-[#0c0d11]/90 border border-white/15 text-[9px] font-mono text-slate-200 tabular-nums shadow">
            X:{Math.round(widgetConfig.x)} Y:{Math.round(widgetConfig.y)} ·{' '}
            {Math.round(widgetConfig.width)}×{Math.round(widgetConfig.height)} ·{' '}
            {Math.round(scale * 100)}%
          </div>
        </>
      )}
    </div>
  );
};
