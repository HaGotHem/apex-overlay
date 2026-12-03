import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppConfig,
  DisplayInfo,
  PitCommandPayload,
  WidgetId,
  WidgetInstanceConfig,
} from '../src/types/overlay';
import type {
  CareerDashboardData,
  LicenseCategory,
  LicenseProfile,
  RaceRecord,
} from '../src/types/dashboard';
import type {
  DashPageId,
  DeviceMapperConfig,
  DeviceMapperRuntimeState,
  LearnTargetDescriptor,
  MapperOutputAction,
  PhysicalInputRef,
} from '../src/types/deviceMapper';
import type { EndurancePlan } from '../src/types/endurance';
import type { RecordedSession, RecordedSessionMeta } from '../src/types/telemetrySession';
import type { IRacingApiSyncResult } from './iracingApi';

export interface NetworkInfo {
  port: number;
  lanIps: string[];
  clientCount: number;
}

export interface AutoFuelApplyResult {
  ok: boolean;
  liters: number;
  message: string;
}

export interface ApexElectronAPI {
  getConfig: () => Promise<AppConfig>;
  updateSettings: (patch: Partial<AppConfig['settings']>) => Promise<AppConfig>;
  updateWidget: (
    id: WidgetId,
    patch: Partial<AppConfig['widgets'][WidgetId]>
  ) => Promise<AppConfig>;
  batchUpdateWidgets: (
    patches: Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>>
  ) => Promise<AppConfig>;
  fitOverlayHeight: (id: WidgetId, logicalHeight: number) => Promise<void>;
  listDisplays: () => Promise<DisplayInfo[]>;
  applyProfile: (profileId: string) => Promise<AppConfig>;
  saveProfile: (name: string, description?: string) => Promise<AppConfig>;
  deleteProfile: (profileId: string) => Promise<AppConfig>;
  applyStyleToAllWidgets: (sourceId: WidgetId) => Promise<AppConfig>;
  importConfig: (incoming: Partial<AppConfig>) => Promise<AppConfig>;
  resetLayout: () => Promise<AppConfig>;
  getIRacingStatus: () => Promise<{ connected: boolean; port: number }>;
  getNetworkInfo: () => Promise<NetworkInfo>;
  sendPitCommand: (payload: PitCommandPayload) => Promise<{ ok: boolean }>;
  applyAutoFuelNow: () => Promise<AutoFuelApplyResult>;
  cycleDashModule: (side: 'left' | 'right') => Promise<AppConfig>;
  getEndurancePlan: () => Promise<EndurancePlan>;
  saveEndurancePlan: (plan: EndurancePlan) => Promise<EndurancePlan>;
  sendEnduranceDiscord: (
    webhookUrl: string,
    content: string,
    embed?: {
      title: string;
      description?: string;
      color?: number;
      fields?: Array<{ name: string; value: string; inline?: boolean }>;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  syncIRacingApi: (params: {
    email?: string;
    password?: string;
    cookieHeader?: string;
  }) => Promise<IRacingApiSyncResult>;
  copyText: (text: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  listSessions: () => Promise<RecordedSessionMeta[]>;
  loadSession: (id: string) => Promise<RecordedSession | null>;
  saveSession: (session: RecordedSession) => Promise<RecordedSessionMeta>;
  deleteSession: (id: string) => Promise<boolean>;
  getLiveSession: () => Promise<RecordedSession | null>;
  getDashboardData: () => Promise<CareerDashboardData>;
  addDashboardRace: (race: RaceRecord) => Promise<CareerDashboardData>;
  deleteDashboardRace: (id: string) => Promise<CareerDashboardData>;
  importDashboardRaces: (
    races: RaceRecord[],
    licensesPatch?: Partial<Record<LicenseCategory, Partial<LicenseProfile>>>,
    driverInfo?: { driverName?: string; custId?: number }
  ) => Promise<CareerDashboardData>;
  resetDashboardData: () => Promise<CareerDashboardData>;
  getMapperConfig: () => Promise<DeviceMapperConfig>;
  saveMapperConfig: (
    config: DeviceMapperConfig
  ) => Promise<{ config: DeviceMapperConfig; state: DeviceMapperRuntimeState }>;
  resetMapperPreset: (
    preset: 'moza-gs-v2p' | 'generic'
  ) => Promise<{ config: DeviceMapperConfig; state: DeviceMapperRuntimeState }>;
  getMapperState: () => Promise<DeviceMapperRuntimeState>;
  setMapperLearnMode: (target: LearnTargetDescriptor | null) => Promise<DeviceMapperRuntimeState>;
  setMapperActiveProfile: (profileId: string) => Promise<DeviceMapperRuntimeState>;
  setMapperActiveDashSlot: (slotId: string) => Promise<DeviceMapperRuntimeState>;
  setMapperDashPage: (page: DashPageId) => Promise<DeviceMapperRuntimeState>;
  simulateMapperControlSlot: (slotId: string) => Promise<DeviceMapperRuntimeState>;
  testMapperAction: (
    action: MapperOutputAction,
    delayMs?: number,
    label?: string
  ) => Promise<{ scheduledMs: number }>;
  refreshMapperDevices: () => Promise<DeviceMapperRuntimeState>;
  onConfigUpdated: (cb: (config: AppConfig) => void) => () => void;
  onIRacingStatus: (cb: (connected: boolean) => void) => () => void;
  onDashboardUpdated: (cb: (data: CareerDashboardData) => void) => () => void;
  onAutoFuelEvent: (cb: (event: AutoFuelApplyResult) => void) => () => void;
  onMapperState: (cb: (state: DeviceMapperRuntimeState) => void) => () => void;
  onMapperLearnedInput: (
    cb: (payload: { target: LearnTargetDescriptor; input: PhysicalInputRef }) => void
  ) => () => void;
}

const api: ApexElectronAPI = {
  getConfig: () => ipcRenderer.invoke('config:get'),
  updateSettings: (patch) => ipcRenderer.invoke('config:updateSettings', patch),
  updateWidget: (id, patch) => ipcRenderer.invoke('config:updateWidget', id, patch),
  batchUpdateWidgets: (patches) => ipcRenderer.invoke('config:batchUpdateWidgets', patches),
  fitOverlayHeight: (id, logicalHeight) =>
    ipcRenderer.invoke('overlay:fitHeight', id, logicalHeight),
  listDisplays: () => ipcRenderer.invoke('displays:list'),
  applyProfile: (profileId) => ipcRenderer.invoke('config:applyProfile', profileId),
  saveProfile: (name, description) => ipcRenderer.invoke('config:saveProfile', name, description),
  deleteProfile: (profileId) => ipcRenderer.invoke('config:deleteProfile', profileId),
  applyStyleToAllWidgets: (sourceId) => ipcRenderer.invoke('config:applyStyleToAll', sourceId),
  importConfig: (incoming) => ipcRenderer.invoke('config:import', incoming),
  resetLayout: () => ipcRenderer.invoke('config:reset'),
  getIRacingStatus: () => ipcRenderer.invoke('telemetry:status'),
  getNetworkInfo: () => ipcRenderer.invoke('network:info'),
  sendPitCommand: (payload) => ipcRenderer.invoke('pit:command', payload),
  applyAutoFuelNow: () => ipcRenderer.invoke('pit:applyAutoFuel'),
  cycleDashModule: (side) => ipcRenderer.invoke('dash:cycleModule', side),
  getEndurancePlan: () => ipcRenderer.invoke('endurance:get'),
  saveEndurancePlan: (plan) => ipcRenderer.invoke('endurance:save', plan),
  sendEnduranceDiscord: (webhookUrl, content, embed) =>
    ipcRenderer.invoke('endurance:discord', webhookUrl, content, embed),
  syncIRacingApi: (params) => ipcRenderer.invoke('iracing:syncApi', params),
  copyText: (text) => ipcRenderer.invoke('util:copyText', text),
  openExternal: (url) => ipcRenderer.invoke('util:openExternal', url),
  listSessions: () => ipcRenderer.invoke('sessions:list'),
  loadSession: (id) => ipcRenderer.invoke('sessions:load', id),
  saveSession: (session) => ipcRenderer.invoke('sessions:save', session),
  deleteSession: (id) => ipcRenderer.invoke('sessions:delete', id),
  getLiveSession: () => ipcRenderer.invoke('sessions:getLive'),
  getDashboardData: () => ipcRenderer.invoke('dashboard:get'),
  addDashboardRace: (race) => ipcRenderer.invoke('dashboard:addRace', race),
  deleteDashboardRace: (id) => ipcRenderer.invoke('dashboard:deleteRace', id),
  importDashboardRaces: (races, licensesPatch, driverInfo) =>
    ipcRenderer.invoke('dashboard:import', races, licensesPatch, driverInfo),
  resetDashboardData: () => ipcRenderer.invoke('dashboard:reset'),
  getMapperConfig: () => ipcRenderer.invoke('mapper:getConfig'),
  saveMapperConfig: (next) => ipcRenderer.invoke('mapper:saveConfig', next),
  resetMapperPreset: (preset) => ipcRenderer.invoke('mapper:resetPreset', preset),
  getMapperState: () => ipcRenderer.invoke('mapper:getState'),
  setMapperLearnMode: (target) => ipcRenderer.invoke('mapper:setLearn', target),
  setMapperActiveProfile: (profileId) => ipcRenderer.invoke('mapper:setActiveProfile', profileId),
  setMapperActiveDashSlot: (slotId) => ipcRenderer.invoke('mapper:setActiveDashSlot', slotId),
  setMapperDashPage: (page) => ipcRenderer.invoke('mapper:setDashPage', page),
  simulateMapperControlSlot: (slotId) => ipcRenderer.invoke('mapper:simulateSlot', slotId),
  testMapperAction: (action, delayMs, label) =>
    ipcRenderer.invoke('mapper:testAction', action, delayMs, label),
  refreshMapperDevices: () => ipcRenderer.invoke('mapper:refreshDevices'),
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
  onDashboardUpdated: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, data: CareerDashboardData) => cb(data);
    ipcRenderer.on('dashboard:updated', handler);
    return () => ipcRenderer.removeListener('dashboard:updated', handler);
  },
  onAutoFuelEvent: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, ev: AutoFuelApplyResult) => cb(ev);
    ipcRenderer.on('pit:autoFuelEvent', handler);
    return () => ipcRenderer.removeListener('pit:autoFuelEvent', handler);
  },
  onMapperState: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, st: DeviceMapperRuntimeState) => cb(st);
    ipcRenderer.on('mapper:state', handler);
    return () => ipcRenderer.removeListener('mapper:state', handler);
  },
  onMapperLearnedInput: (cb) => {
    const handler = (
      _e: Electron.IpcRendererEvent,
      payload: { target: LearnTargetDescriptor; input: PhysicalInputRef }
    ) => cb(payload);
    ipcRenderer.on('mapper:learnedInput', handler);
    return () => ipcRenderer.removeListener('mapper:learnedInput', handler);
  },
};

contextBridge.exposeInMainWorld('apexAPI', api);
