import { useCallback, useEffect, useState } from 'react';
import type { AppConfig, LayoutProfile, WidgetId } from '../types/overlay';
import type { RecordedSession, RecordedSessionMeta } from '../types/telemetrySession';
import {
  applyProfileToConfig,
  BUILTIN_PROFILES,
  snapshotCurrentProfile,
} from '../registry/profiles';
import { createDefaultConfig, WIDGET_REGISTRY } from '../registry/widgets';

declare global {
  interface Window {
    apexAPI?: {
      getConfig: () => Promise<AppConfig>;
      updateSettings: (patch: Partial<AppConfig['settings']>) => Promise<AppConfig>;
      updateWidget: (
        id: WidgetId,
        patch: Partial<AppConfig['widgets'][WidgetId]>
      ) => Promise<AppConfig>;
      applyProfile: (profileId: string) => Promise<AppConfig>;
      saveProfile: (name: string, description?: string) => Promise<AppConfig>;
      deleteProfile: (profileId: string) => Promise<AppConfig>;
      applyStyleToAllWidgets: (sourceId: WidgetId) => Promise<AppConfig>;
      importConfig: (incoming: Partial<AppConfig>) => Promise<AppConfig>;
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

  const applyProfile = useCallback(async (profileId: string) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.applyProfile(profileId);
      setConfig(updated);
    } else {
      setConfig((prev) => applyProfileToConfig(prev, profileId));
    }
  }, []);

  const saveProfile = useCallback(async (name: string, description?: string) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.saveProfile(name, description);
      setConfig(updated);
    } else {
      setConfig((prev) => {
        const profile = snapshotCurrentProfile(prev, name, description);
        return {
          ...prev,
          activeProfileId: profile.id,
          profiles: [...prev.profiles, profile],
        };
      });
    }
  }, []);

  const deleteProfile = useCallback(async (profileId: string) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.deleteProfile(profileId);
      setConfig(updated);
    } else {
      setConfig((prev) => {
        const target = prev.profiles.find((p) => p.id === profileId);
        if (!target || target.builtIn) return prev;
        return {
          ...prev,
          activeProfileId: prev.activeProfileId === profileId ? 'sprint' : prev.activeProfileId,
          profiles: prev.profiles.filter((p) => p.id !== profileId),
        };
      });
    }
  }, []);

  const applyStyleToAllWidgets = useCallback(async (sourceId: WidgetId) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.applyStyleToAllWidgets(sourceId);
      setConfig(updated);
    } else {
      setConfig((prev) => {
        const src = prev.widgets[sourceId];
        if (!src) return prev;
        const nextWidgets = { ...prev.widgets };
        for (const meta of WIDGET_REGISTRY) {
          nextWidgets[meta.id] = {
            ...nextWidgets[meta.id],
            opacity: src.opacity,
            scale: src.scale,
            themeOverride: src.themeOverride,
            surfaceOverride: src.surfaceOverride,
            bgColorOverride: src.bgColorOverride,
            accentOverride: src.accentOverride,
            headerMode: src.headerMode,
            footerMode: src.footerMode,
            borderRadiusOverride: src.borderRadiusOverride,
            compact: src.compact,
            fontScale: src.fontScale,
          };
        }
        return { ...prev, widgets: nextWidgets };
      });
    }
  }, []);

  const importConfig = useCallback(async (incoming: Partial<AppConfig>) => {
    if (window.apexAPI) {
      const updated = await window.apexAPI.importConfig(incoming);
      setConfig(updated);
    } else {
      const defaults = createDefaultConfig();
      const builtInIds = new Set(BUILTIN_PROFILES.map((p) => p.id));
      const customProfiles: LayoutProfile[] = Array.isArray(incoming.profiles)
        ? incoming.profiles.filter(
            (p): p is LayoutProfile =>
              Boolean(p && typeof p.id === 'string' && !builtInIds.has(p.id) && !p.builtIn)
          )
        : [];
      const mergedProfiles = [...BUILTIN_PROFILES, ...customProfiles];
      const nextWidgets = { ...defaults.widgets };
      for (const meta of WIDGET_REGISTRY) {
        const saved = incoming.widgets?.[meta.id];
        if (saved) {
          nextWidgets[meta.id] = {
            ...defaults.widgets[meta.id],
            ...saved,
            settings: {
              ...defaults.widgets[meta.id].settings,
              ...(saved.settings ?? {}),
            },
          };
        }
      }
      setConfig({
        activeProfileId:
          incoming.activeProfileId && mergedProfiles.some((p) => p.id === incoming.activeProfileId)
            ? incoming.activeProfileId
            : defaults.activeProfileId,
        profiles: mergedProfiles,
        settings: { ...defaults.settings, ...(incoming.settings ?? {}) },
        widgets: nextWidgets,
      });
    }
  }, []);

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
    applyProfile,
    saveProfile,
    deleteProfile,
    applyStyleToAllWidgets,
    importConfig,
    resetLayout,
  };
}
