import React from 'react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useTelemetry } from '../hooks/useTelemetry';
import { WIDGET_REGISTRY } from '../registry/widgets';
import { evaluateWidgetVisibility } from '../utils/visibilityEngine';
import { WidgetRenderer } from './WidgetRenderer';

interface CompositeOverlayShellProps {
  port: number;
}

/**
 * Single OBS Browser Source rendering ALL enabled overlays at their configured
 * coordinates & scale on one transparent canvas (1920x1080 or custom scene size).
 */
export const CompositeOverlayShell: React.FC<CompositeOverlayShellProps> = ({ port }) => {
  const { telemetry, inputHistory, remoteConfig, mapperState } = useTelemetry({
    port,
    maxFps: 60,
    trackInputs: true,
  });
  const { config } = useAppConfig(remoteConfig);

  if (!telemetry || !config.settings.overlaysVisible) {
    return <div className="w-screen h-screen bg-transparent overflow-hidden" />;
  }

  return (
    <div className="relative w-screen h-screen bg-transparent overflow-hidden">
      {WIDGET_REGISTRY.map((meta) => {
        const wCfg = config.widgets[meta.id];
        if (!wCfg || !wCfg.enabled) return null;

        const vis = evaluateWidgetVisibility(meta.id, wCfg, config.settings, telemetry, {
          unlocked: false,
          isObsMode: true,
        });
        const fadeMs = config.settings.lowPerformanceMode
          ? 0
          : wCfg.visibility?.fadeDurationMs ?? 200;
        if (!vis.visible && fadeMs === 0) return null;

        const scale = Math.max(0.5, Math.min(2, wCfg.scale ?? 1));
        return (
          <div
            key={meta.id}
            style={{
              position: 'absolute',
              left: `${wCfg.x}px`,
              top: `${wCfg.y}px`,
              width: `${wCfg.width}px`,
              height: wCfg.autoFitHeight ? 'auto' : `${wCfg.height}px`,
              transform: scale !== 1 ? `scale(${scale})` : undefined,
              transformOrigin: 'top left',
              opacity: vis.visible ? 1 : 0,
              transition: fadeMs > 0 ? `opacity ${fadeMs}ms ease` : undefined,
              pointerEvents: 'none',
            }}
          >
            <WidgetRenderer
              widgetId={meta.id}
              telemetry={telemetry}
              inputHistory={inputHistory}
              config={config}
              widgetConfig={wCfg}
              mapperState={mapperState}
            />
          </div>
        );
      })}
    </div>
  );
};

export default CompositeOverlayShell;
