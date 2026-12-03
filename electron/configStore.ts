import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type {
  AppConfig,
  LayoutProfile,
  WidgetId,
  WidgetInstanceConfig,
} from '../src/types/overlay';
import {
  applyProfileToConfig,
  BUILTIN_PROFILES,
  snapshotCurrentProfile,
} from '../src/registry/profiles';
import { createDefaultConfig, WIDGET_REGISTRY } from '../src/registry/widgets';
import { isAutoHeightWidget } from '../src/utils/layoutEngine';
import { normalizeVisibilityRules } from '../src/utils/visibilityEngine';

function mergeIncomingConfig(raw: Partial<AppConfig>): AppConfig {
  const defaults = createDefaultConfig();
  const builtInIds = new Set(BUILTIN_PROFILES.map((p) => p.id));
  const customProfiles: LayoutProfile[] = Array.isArray(raw.profiles)
    ? raw.profiles.filter(
        (p): p is LayoutProfile =>
          Boolean(p && typeof p.id === 'string' && !builtInIds.has(p.id) && !p.builtIn)
      )
    : [];
  const mergedProfiles = [...BUILTIN_PROFILES, ...customProfiles];
  const activeProfileId =
    raw.activeProfileId && mergedProfiles.some((p) => p.id === raw.activeProfileId)
      ? raw.activeProfileId
      : defaults.activeProfileId;

  const merged: AppConfig = {
    activeProfileId,
    profiles: mergedProfiles,
    settings: {
      ...defaults.settings,
      ...(raw.settings ?? {}),
      hotkeys: {
        ...defaults.settings.hotkeys,
        ...(raw.settings?.hotkeys ?? {}),
      },
      gamepadBindings: {
        ...defaults.settings.gamepadBindings,
        ...(raw.settings?.gamepadBindings ?? {}),
      },
      autoFuel: {
        ...defaults.settings.autoFuel,
        ...(raw.settings?.autoFuel ?? {}),
      },
    },
    widgets: { ...defaults.widgets },
  };
  for (const meta of WIDGET_REGISTRY) {
    const saved = raw.widgets?.[meta.id];
    if (saved) {
      merged.widgets[meta.id] = {
        ...defaults.widgets[meta.id],
        ...saved,
        autoFitHeight:
          typeof saved.autoFitHeight === 'boolean'
            ? saved.autoFitHeight
            : isAutoHeightWidget(meta.id),
        visibility: normalizeVisibilityRules(meta.id, saved.visibility),
        settings: {
          ...defaults.widgets[meta.id].settings,
          ...(saved.settings ?? {}),
        },
      };
    }
  }
  return merged;
}

export class ConfigStore {
  private filePath: string;
  private config: AppConfig;

  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'apex-overlay-config.json');
    this.config = this.load();
  }

  private load(): AppConfig {
    const defaults = createDefaultConfig();
    try {
      if (!fs.existsSync(this.filePath)) {
        return defaults;
      }
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as Partial<AppConfig>;
      return mergeIncomingConfig(raw);
    } catch {
      return defaults;
    }
  }

  public get(): AppConfig {
    return this.config;
  }

  public save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (err) {
      console.error('[ConfigStore] Save failed:', err);
    }
  }

  public updateSettings(patch: Partial<AppConfig['settings']>): AppConfig {
    this.config = {
      ...this.config,
      settings: {
        ...this.config.settings,
        ...patch,
      },
    };
    this.save();
    return this.config;
  }

  public updateWidget(
    id: WidgetId,
    patch: Partial<AppConfig['widgets'][WidgetId]>
  ): AppConfig {
    const cur = this.config.widgets[id];
    if (!cur) return this.config;
    this.config = {
      ...this.config,
      widgets: {
        ...this.config.widgets,
        [id]: {
          ...cur,
          ...patch,
          visibility: patch.visibility
            ? normalizeVisibilityRules(id, { ...cur.visibility, ...patch.visibility })
            : cur.visibility,
          settings: patch.settings ? { ...cur.settings, ...patch.settings } : cur.settings,
        },
      },
    };
    this.save();
    return this.config;
  }

  public batchUpdateWidgets(
    patches: Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>>
  ): AppConfig {
    const nextWidgets = { ...this.config.widgets };
    for (const [rawId, patch] of Object.entries(patches)) {
      const id = rawId as WidgetId;
      const cur = nextWidgets[id];
      if (!cur || !patch) continue;
      nextWidgets[id] = {
        ...cur,
        ...patch,
        visibility: patch.visibility
          ? normalizeVisibilityRules(id, { ...cur.visibility, ...patch.visibility })
          : cur.visibility,
        settings: patch.settings ? { ...cur.settings, ...patch.settings } : cur.settings,
      };
    }
    this.config = {
      ...this.config,
      widgets: nextWidgets,
    };
    this.save();
    return this.config;
  }

  public applyProfile(profileId: string): AppConfig {
    this.config = applyProfileToConfig(this.config, profileId);
    this.save();
    return this.config;
  }

  public saveProfile(name: string, description?: string): AppConfig {
    const profile = snapshotCurrentProfile(this.config, name, description);
    this.config = {
      ...this.config,
      activeProfileId: profile.id,
      profiles: [...this.config.profiles, profile],
    };
    this.save();
    return this.config;
  }

  public deleteProfile(profileId: string): AppConfig {
    const target = this.config.profiles.find((p) => p.id === profileId);
    if (!target || target.builtIn) return this.config;
    const nextProfiles = this.config.profiles.filter((p) => p.id !== profileId);
    this.config = {
      ...this.config,
      activeProfileId:
        this.config.activeProfileId === profileId ? 'sprint' : this.config.activeProfileId,
      profiles: nextProfiles,
    };
    this.save();
    return this.config;
  }

  public applyStyleToAllWidgets(sourceId: WidgetId): AppConfig {
    const src = this.config.widgets[sourceId];
    if (!src) return this.config;
    const nextWidgets = { ...this.config.widgets };
    for (const meta of WIDGET_REGISTRY) {
      const cur = nextWidgets[meta.id];
      nextWidgets[meta.id] = {
        ...cur,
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
    this.config = {
      ...this.config,
      widgets: nextWidgets,
    };
    this.save();
    return this.config;
  }

  public importConfig(incoming: Partial<AppConfig>): AppConfig {
    this.config = mergeIncomingConfig(incoming);
    this.save();
    return this.config;
  }

  public reset(): AppConfig {
    this.config = createDefaultConfig();
    this.save();
    return this.config;
  }
}
