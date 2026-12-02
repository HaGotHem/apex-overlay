import React from 'react';
import { Move } from 'lucide-react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useTelemetry } from '../hooks/useTelemetry';
import { WIDGET_MAP } from '../registry/widgets';
import type { WidgetId } from '../types/overlay';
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
  const { telemetry, inputHistory, remoteConfig } = useTelemetry(port);
  const { config } = useAppConfig(remoteConfig);

  const meta = WIDGET_MAP[widgetId];
  const widgetConfig = config.widgets[widgetId];
  const unlocked = !config.settings.locked && !isObsMode;

  if (!meta || !widgetConfig) {
    return null;
  }

  // Hide widget when off-track if configured (globally or per-widget) and locked
  if (
    !unlocked &&
    telemetry &&
    telemetry.connected &&
    (config.settings.hideWhenNotDriving || widgetConfig.showWhenOffTrack === false) &&
    !telemetry.session.isOnTrack
  ) {
    return null;
  }

  // When locked, hide Garage Cover automatically unless inside garage or force preview
  if (
    widgetId === 'garage-cover' &&
    !unlocked &&
    telemetry &&
    !telemetry.session.isInGarage &&
    widgetConfig.settings.forcePreview !== true
  ) {
    return null;
  }

  return (
    <div
      className={`w-full h-full flex flex-col bg-transparent p-1 box-border ${
        unlocked ? 'ring-1 ring-cyan-400/60 ring-inset rounded-xl' : ''
      }`}
    >
      {unlocked && (
        <div className="electron-drag flex items-center justify-between px-2 py-0.5 mb-1 rounded-md bg-cyan-500/85 text-slate-950 text-[10px] font-bold uppercase tracking-wider cursor-move shrink-0 shadow">
          <span className="flex items-center gap-1">
            <Move className="w-3 h-3" /> {meta.name}
          </span>
          <span className="font-mono text-[9px] opacity-80">Ctrl+Shift+L verrouiller</span>
        </div>
      )}

      <div
        className={`flex-1 min-h-0 ${unlocked ? 'electron-drag' : ''}`}
        style={{
          transform: widgetConfig.scale !== 1 ? `scale(${widgetConfig.scale})` : undefined,
          transformOrigin: 'top left',
          width: widgetConfig.scale !== 1 ? `${100 / widgetConfig.scale}%` : '100%',
          height: widgetConfig.scale !== 1 ? `${100 / widgetConfig.scale}%` : '100%',
        }}
      >
        {telemetry ? (
          <WidgetRenderer
            widgetId={widgetId}
            telemetry={telemetry}
            inputHistory={inputHistory}
            config={config}
            widgetConfig={widgetConfig}
          />
        ) : (
          <div className="w-full h-full rounded-xl bg-slate-950/80 border border-white/10 flex items-center justify-center text-xs text-slate-400 font-mono">
            Connexion télémétrie...
          </div>
        )}
      </div>
    </div>
  );
};
