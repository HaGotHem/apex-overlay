import { useCallback, useEffect, useState } from 'react';
import type { AppConfig, WidgetId } from '../types/overlay';
import type { RecordedSession, RecordedSessionMeta } from '../types/telemetrySession';
import { createDefaultConfig } from '../registry/widgets';

declare global {
  interface Window {
    apexAPI?: {
      getConfig: () => Promise<AppConfig>;
      updateSettings: (patch: Partial<AppConfig['settings']>) => Promise<AppConfig>;
      updateWidget: (
        id: WidgetId,
        patch: Partial<AppConfig['widgets'][WidgetId]>
      ) => Promise<AppConfig>;
      resetLayout: () => Promise<AppConfig>;
      getIRacingStatus: () => Promise<{ connected: boolean; port: number }>;
      copyText: (text: string) => Promise<void>;
      openExternal: (url: string) => Promise<void>;
      listSessions: () => Promise<RecordedSessionMeta[]>;
      loadSession: (id: string) => Promise<RecordedSession | null>;
      saveSession: (session: RecordedSession) => Promise<RecordedSessionMeta>;
      deleteSession: (id: string) => Promise<boolean>;
      getLiveSession: () => Promise<RecordedSession | null>;
      onConfigUpdated: (cb: (config: AppConfig) => void) => () => void;
      onIRacingStatus: (cb: (connected: boolean) => void) => () => void;
    };
  }
}

export function useAppConfig(remoteConfig?: AppConfig | null) {
  const [config, setConfig] = useState<AppConfig>(() => createDefaultConfig());
  const [iracingConnected, setIracingConnected] = useState(false);

  useEffect(() => {
    const api = window.apexAPI;
    if (!api) return;

    api.getConfig().then(setConfig).catch(() => {});
    api.getIRacingStatus().then((s) => setIracingConnected(s.connected)).catch(() => {});

    const unsubCfg = api.onConfigUpdated(setConfig);
    const unsubStatus = api.onIRacingStatus(setIracingConnected);

    return () => {
      unsubCfg();
      unsubStatus();
    };
  }, []);

  useEffect(() => {
    if (!window.apexAPI && remoteConfig) {
      setConfig(remoteConfig);
    }
  }, [remoteConfig]);

  const updateSettings = useCallback(async (patch: Partial<AppConfig['settings']>) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.updateSettings(patch);
      setConfig(updated);
    } else {
      setConfig((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    }
  }, []);

  const updateWidget = useCallback(
    async (id: WidgetId, patch: Partial<AppConfig['widgets'][WidgetId]>) => {
      if (window.apexAPI) {
        const updated = await window.apexAPI.updateWidget(id, patch);
        setConfig(updated);
      } else {
        setConfig((prev) => ({
          ...prev,
          widgets: {
            ...prev.widgets,
            [id]: {
              ...prev.widgets[id],
              ...patch,
              settings: patch.settings
                ? { ...prev.widgets[id].settings, ...patch.settings }
                : prev.widgets[id].settings,
            },
          },
        }));
      }
    },
    []
  );

  const resetLayout = useCallback(async () => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.resetLayout();
      setConfig(updated);
    } else {
      setConfig(createDefaultConfig());
    }
  }, []);

  return {
    config,
    iracingConnected,
    updateSettings,
    updateWidget,
    resetLayout,
  };
}
