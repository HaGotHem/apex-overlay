import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { AppConfig, WidgetId } from '../src/types/overlay';
import { createDefaultConfig, WIDGET_REGISTRY } from '../src/registry/widgets';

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
      const merged: AppConfig = {
        settings: { ...defaults.settings, ...(raw.settings ?? {}) },
        widgets: { ...defaults.widgets },
      };
      for (const meta of WIDGET_REGISTRY) {
        const saved = raw.widgets?.[meta.id];
        if (saved) {
          merged.widgets[meta.id] = {
            ...defaults.widgets[meta.id],
            ...saved,
            settings: {
              ...defaults.widgets[meta.id].settings,
              ...(saved.settings ?? {}),
            },
          };
        }
      }
      return merged;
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
          settings: patch.settings ? { ...cur.settings, ...patch.settings } : cur.settings,
        },
      },
    };
    this.save();
    return this.config;
  }

  public reset(): AppConfig {
    this.config = createDefaultConfig();
    this.save();
    return this.config;
  }
}
