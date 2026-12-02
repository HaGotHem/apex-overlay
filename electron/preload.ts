import { contextBridge, ipcRenderer } from 'electron';
import type { AppConfig, WidgetId } from '../src/types/overlay';
import type { RecordedSession, RecordedSessionMeta } from '../src/types/telemetrySession';

export interface ApexElectronAPI {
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
}

const api: ApexElectronAPI = {
  getConfig: () => ipcRenderer.invoke('config:get'),
  updateSettings: (patch) => ipcRenderer.invoke('config:updateSettings', patch),
  updateWidget: (id, patch) => ipcRenderer.invoke('config:updateWidget', id, patch),
  resetLayout: () => ipcRenderer.invoke('config:reset'),
  getIRacingStatus: () => ipcRenderer.invoke('telemetry:status'),
  copyText: (text) => ipcRenderer.invoke('util:copyText', text),
  openExternal: (url) => ipcRenderer.invoke('util:openExternal', url),
  listSessions: () => ipcRenderer.invoke('sessions:list'),
  loadSession: (id) => ipcRenderer.invoke('sessions:load', id),
  saveSession: (session) => ipcRenderer.invoke('sessions:save', session),
  deleteSession: (id) => ipcRenderer.invoke('sessions:delete', id),
  getLiveSession: () => ipcRenderer.invoke('sessions:getLive'),
  onConfigUpdated: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, cfg: AppConfig) => cb(cfg);
    ipcRenderer.on('config:updated', handler);
    return () => ipcRenderer.removeListener('config:updated', handler);
  },
  onIRacingStatus: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, connected: boolean) => cb(connected);
    ipcRenderer.on('telemetry:status', handler);
    return () => ipcRenderer.removeListener('telemetry:status', handler);
  },
};

contextBridge.exposeInMainWorld('apexAPI', api);
