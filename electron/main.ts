import path from 'node:path';
import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  screen,
  shell,
} from 'electron';
import type {
  AppConfig,
  DisplayInfo,
  PitCommandPayload,
  WidgetId,
  WidgetInstanceConfig,
} from '../src/types/overlay';
import type { LicenseCategory, LicenseProfile, RaceRecord } from '../src/types/dashboard';
import type { EndurancePlan } from '../src/types/endurance';
import type { TelemetryState } from '../src/types/telemetry';
import { WIDGET_REGISTRY } from '../src/registry/widgets';
import { snapPosition, type RectBox } from '../src/utils/layoutEngine';
import type {
  DashPageId,
  DeviceMapperConfig,
  LearnTargetDescriptor,
  MapperOutputAction,
} from '../src/types/deviceMapper';
import { CareerStore, CareerTracker } from './careerStore';
import { ConfigStore } from './configStore';
import { DeviceMapperManager } from './deviceMapperManager';
import { IRacingBridgeManager } from './bridgeManager';
import { DemoTelemetrySimulator } from './demoSimulator';
import { EnduranceStore, sendDiscordWebhook } from './enduranceStore';
import { syncWithIRacingApi } from './iracingApi';
import { LiveLapRecorder, SessionStore } from './sessionStore';
import { getLocalLanAddresses, TelemetryServer, type RemoteClientAction } from './telemetryServer';

let mainWindow: BrowserWindow | null = null;
const overlayWindows = new Map<WidgetId, BrowserWindow>();
const suppressPersistUntil = new Map<WidgetId, number>();
let configStore: ConfigStore;
let careerStore: CareerStore;
let careerTracker: CareerTracker;
let enduranceStore: EnduranceStore;
let sessionStore: SessionStore;
let liveRecorder: LiveLapRecorder;
let telemetryServer: TelemetryServer;
let bridgeManager: IRacingBridgeManager;
let deviceMapperManager: DeviceMapperManager;
let demoSim: DemoTelemetrySimulator;
let tickInterval: NodeJS.Timeout | null = null;
let lastLiveTimestamp = 0;
let lastTelemetryFrame: TelemetryState | null = null;
let wasOnPitRoad = false;

const isDev = !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL || !process.argv.includes('--prod'));

function getRendererUrl(hashPath = ''): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL ?? 'http://127.0.0.1:5178';
  if (isDev && !app.isPackaged) {
    // Check if vite dev server is being used via dev script
    const distIndex = path.join(app.getAppPath(), 'dist', 'index.html');
    const useDevServer = process.argv.includes('--dev') || process.env.npm_lifecycle_event === 'dev:electron';
    if (useDevServer) {
      return `${devUrl}/${hashPath ? `#${hashPath}` : ''}`;
    }
    return `file://${distIndex}${hashPath ? `#${hashPath}` : ''}`;
  }
  const distIndex = path.join(app.getAppPath(), 'dist', 'index.html');
  return `file://${distIndex}${hashPath ? `#${hashPath}` : ''}`;
}

function createControlPanelWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#07090d',
    title: 'ApexOverlay — iRacing Telemetry & Overlays',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(getRendererUrl());

  mainWindow.on('closed', () => {
    mainWindow = null;
    // Close all overlays when control panel exits
    for (const win of overlayWindows.values()) {
      if (!win.isDestroyed()) win.close();
    }
    overlayWindows.clear();
  });
}

function getTargetDisplay(cfg: AppConfig) {
  const displays = screen.getAllDisplays();
  if (cfg.settings.targetDisplayId !== null && cfg.settings.targetDisplayId !== undefined) {
    const match = displays.find((d) => d.id === cfg.settings.targetDisplayId);
    if (match) return match;
  }
  return screen.getPrimaryDisplay();
}

function getAllDisplaysInfo(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    label: d.label || `Écran ${idx + 1}${d.id === primary.id ? ' (Principal)' : ''}`,
    bounds: d.bounds,
    isPrimary: d.id === primary.id,
  }));
}

function createOrUpdateOverlayWindow(id: WidgetId, cfg: AppConfig): void {
  const wCfg = cfg.widgets[id];
  const shouldShow = wCfg.enabled && cfg.settings.overlaysVisible;

  if (!shouldShow) {
    const existing = overlayWindows.get(id);
    if (existing && !existing.isDestroyed()) {
      existing.close();
    }
    overlayWindows.delete(id);
    return;
  }

  const display = getTargetDisplay(cfg);
  const scale = Math.max(0.5, Math.min(2, wCfg.scale ?? 1));
  const targetX = Math.round(display.bounds.x + wCfg.x);
  const targetY = Math.round(display.bounds.y + wCfg.y);
  const targetW = Math.max(100, Math.round(wCfg.width * scale));
  const targetH = Math.max(36, Math.round(wCfg.height * scale));

  let win = overlayWindows.get(id);
  if (!win || win.isDestroyed()) {
    suppressPersistUntil.set(id, Date.now() + 500);
    win = new BrowserWindow({
      x: targetX,
      y: targetY,
      width: targetW,
      height: targetH,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      hasShadow: false,
      resizable: !cfg.settings.locked,
      movable: !cfg.settings.locked,
      focusable: !cfg.settings.locked,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(cfg.settings.locked, { forward: true });

    const port = telemetryServer?.getPort() ?? cfg.settings.serverPort;
    win.loadURL(getRendererUrl(`/overlay/${id}?port=${port}`));

    let boundsTimer: NodeJS.Timeout | null = null;
    const persistBounds = () => {
      if (!win || win.isDestroyed()) return;
      if ((suppressPersistUntil.get(id) ?? 0) > Date.now()) return;
      if (boundsTimer) clearTimeout(boundsTimer);
      boundsTimer = setTimeout(() => {
        if (!win || win.isDestroyed()) return;
        const curCfg = configStore.get();
        if (curCfg.settings.locked) return;
        const curW = curCfg.widgets[id];
        const curScale = Math.max(0.5, Math.min(2, curW?.scale ?? 1));
        const disp = getTargetDisplay(curCfg);
        const b = win.getBounds();
        let logicalX = Math.round(b.x - disp.bounds.x);
        let logicalY = Math.round(b.y - disp.bounds.y);
        const logicalW = Math.max(100, Math.round(b.width / curScale));
        const logicalH = Math.max(36, Math.round(b.height / curScale));

        // Magnetic snap to other enabled overlay windows & screen edges
        const others: RectBox[] = [];
        for (const [otherId, otherCfg] of Object.entries(curCfg.widgets) as Array<
          [WidgetId, WidgetInstanceConfig]
        >) {
          if (otherId === id || !otherCfg.enabled) continue;
          const os = Math.max(0.5, Math.min(2, otherCfg.scale ?? 1));
          others.push({
            id: otherId,
            x: otherCfg.x,
            y: otherCfg.y,
            width: Math.round(otherCfg.width * os),
            height: Math.round(otherCfg.height * os),
          });
        }
        const snapped = snapPosition(
          logicalX,
          logicalY,
          Math.round(logicalW * curScale),
          Math.round((curW.autoFitHeight ? curW.height : logicalH) * curScale),
          others,
          disp.bounds.width,
          disp.bounds.height,
          0,
          12
        );
        if (Math.abs(snapped.x - logicalX) > 0 || Math.abs(snapped.y - logicalY) > 0) {
          logicalX = snapped.x;
          logicalY = snapped.y;
          suppressPersistUntil.set(id, Date.now() + 260);
          win.setPosition(disp.bounds.x + logicalX, disp.bounds.y + logicalY);
        }

        if (
          Math.abs(logicalX - curW.x) <= 2 &&
          Math.abs(logicalY - curW.y) <= 2 &&
          Math.abs(logicalW - curW.width) <= 2 &&
          Math.abs(logicalH - curW.height) <= 2
        ) {
          return;
        }
        const updated = configStore.updateWidget(id, {
          x: logicalX,
          y: logicalY,
          width: logicalW,
          height: curW.autoFitHeight ? curW.height : logicalH,
        });
        broadcastConfigToAll(updated);
      }, 220);
    };

    win.on('move', persistBounds);
    win.on('resize', persistBounds);
    win.on('closed', () => {
      overlayWindows.delete(id);
    });

    overlayWindows.set(id, win);
  } else {
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(cfg.settings.locked, { forward: true });
    win.setResizable(!cfg.settings.locked);
    win.setMovable(!cfg.settings.locked);
    win.setFocusable(!cfg.settings.locked);

    const cur = win.getBounds();
    if (
      Math.abs(cur.x - targetX) > 2 ||
      Math.abs(cur.y - targetY) > 2 ||
      Math.abs(cur.width - targetW) > 2 ||
      Math.abs(cur.height - targetH) > 2
    ) {
      suppressPersistUntil.set(id, Date.now() + 350);
      win.setBounds({ x: targetX, y: targetY, width: targetW, height: targetH });
    }
  }
}

function syncAllOverlayWindows(cfg: AppConfig): void {
  for (const meta of WIDGET_REGISTRY) {
    createOrUpdateOverlayWindow(meta.id, cfg);
  }
}

function broadcastConfigToAll(cfg: AppConfig): void {
  telemetryServer?.broadcastConfig(cfg);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('config:updated', cfg);
  }
  for (const win of overlayWindows.values()) {
    if (!win.isDestroyed()) {
      win.webContents.send('config:updated', cfg);
    }
  }
}

function computeAutoFuelLiters(frame: TelemetryState | null, cfg: AppConfig): number {
  if (!frame) return 0;
  const p = frame.player;
  const af = cfg.settings.autoFuel;
  const burn = p.fuelUseAvg5L > 0 ? p.fuelUseAvg5L : p.fuelUsePerLapL;
  const safety = (af?.safetyLaps ?? cfg.settings.fuelSafetyLaps ?? 1.0) * burn;
  const rawNeeded = Math.max(0, p.fuelToFinishL + safety - p.fuelLevelL);
  const maxAddable = Math.max(0, p.fuelMaxL - p.fuelLevelL);
  return Math.max(0, Math.ceil(Math.min(rawNeeded, maxAddable)));
}

function triggerAutoFuel(reason: string): { ok: boolean; liters: number; message: string } {
  const cfg = configStore.get();
  const af = cfg.settings.autoFuel;
  const liters = computeAutoFuelLiters(lastTelemetryFrame, cfg);
  const payload: PitCommandPayload = {
    action: 'auto_fuel_bundle',
    liters,
    tyrePolicy: af?.tyrePolicy ?? 'keep',
    windshieldTearoff: af?.windshieldTearoff !== false,
    fastRepair: Boolean(af?.fastRepair),
  };
  const sent = bridgeManager?.sendPitCommand(payload) ?? false;
  const result = {
    ok: sent,
    liters,
    message: sent
      ? `Auto-Fuel (${reason}) : +${liters} L envoyé au SDK iRacing`
      : `Auto-Fuel calculé (+${liters} L) — en attente d’iRacing`,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('pit:autoFuelEvent', result);
  }
  return result;
}

const LEFT_MFM_ORDER = ['timing', 'tyres', 'relative', 'engine'] as const;
const RIGHT_MFM_ORDER = ['fuel', 'tyres', 'relative', 'timing'] as const;

function cycleRaceDashModule(side: 'left' | 'right'): AppConfig {
  const cur = configStore.get();
  const dash = cur.widgets['race-dashboard'];
  const key = side === 'left' ? 'leftModule' : 'rightModule';
  const list = side === 'left' ? LEFT_MFM_ORDER : RIGHT_MFM_ORDER;
  const currentVal = String(dash.settings[key] ?? list[0]);
  const idx = list.indexOf(currentVal as never);
  const nextVal = list[(idx + 1) % list.length];
  const updated = configStore.updateWidget('race-dashboard', {
    settings: { ...dash.settings, [key]: nextVal },
  });
  broadcastConfigToAll(updated);
  return updated;
}

function setRaceDashModule(
  side: 'left' | 'right',
  moduleName: 'cycle' | 'timing' | 'fuel' | 'tyres' | 'relative' | 'engine'
): AppConfig {
  if (moduleName === 'cycle') {
    return cycleRaceDashModule(side);
  }
  const cur = configStore.get();
  const dash = cur.widgets['race-dashboard'];
  const key = side === 'left' ? 'leftModule' : 'rightModule';
  const updated = configStore.updateWidget('race-dashboard', {
    settings: { ...dash.settings, [key]: moduleName },
  });
  broadcastConfigToAll(updated);
  return updated;
}

function handleRemoteClientAction(action: RemoteClientAction): void {
  if (action.type === 'pit' && action.payload) {
    bridgeManager?.sendPitCommand(action.payload as PitCommandPayload);
  } else if (action.type === 'auto_fuel') {
    triggerAutoFuel('Companion DDU');
  } else if (action.type === 'dash_module' && action.payload) {
    const side = (action.payload as { side?: string }).side === 'right' ? 'right' : 'left';
    cycleRaceDashModule(side);
  } else if (action.type === 'profile' && action.payload) {
    const pid = String((action.payload as { profileId?: string }).profileId ?? '');
    if (pid) {
      const updated = configStore.applyProfile(pid);
      syncAllOverlayWindows(updated);
      broadcastConfigToAll(updated);
    }
  } else if (action.type === 'mapper_profile' && action.payload) {
    const pid = String((action.payload as { profileId?: string }).profileId ?? '');
    if (pid) deviceMapperManager?.setActiveProfile(pid);
  } else if (action.type === 'mapper_dash_page' && action.payload) {
    const page = String((action.payload as { page?: string }).page ?? '') as DashPageId;
    if (page) deviceMapperManager?.setDashPage(page);
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('config:get', () => configStore.get());

  ipcMain.handle('config:updateSettings', (_e, patch: Partial<AppConfig['settings']>) => {
    const updated = configStore.updateSettings(patch);
    if (patch.hotkeys) {
      registerShortcuts();
    }
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle(
    'config:updateWidget',
    (_e, id: WidgetId, patch: Partial<AppConfig['widgets'][WidgetId]>) => {
      const updated = configStore.updateWidget(id, patch);
      createOrUpdateOverlayWindow(id, updated);
      broadcastConfigToAll(updated);
      return updated;
    }
  );

  ipcMain.handle(
    'config:batchUpdateWidgets',
    (_e, patches: Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>>) => {
      const updated = configStore.batchUpdateWidgets(patches);
      syncAllOverlayWindows(updated);
      broadcastConfigToAll(updated);
      return updated;
    }
  );

  ipcMain.handle('overlay:fitHeight', (_e, id: WidgetId, logicalHeight: number) => {
    const cfg = configStore.get();
    const wCfg = cfg.widgets[id];
    const win = overlayWindows.get(id);
    if (!wCfg || !wCfg.autoFitHeight || !win || win.isDestroyed()) return;
    const scale = Math.max(0.5, Math.min(2, wCfg.scale ?? 1));
    const clampedH = Math.max(44, Math.min(960, Math.round(logicalHeight)));
    const targetW = Math.max(100, Math.round(wCfg.width * scale));
    const targetH = Math.max(36, Math.round(clampedH * scale));
    const cur = win.getBounds();
    if (Math.abs(cur.height - targetH) > 3) {
      suppressPersistUntil.set(id, Date.now() + 300);
      win.setSize(targetW, targetH);
      configStore.updateWidget(id, { height: clampedH });
    }
  });

  ipcMain.handle('displays:list', () => getAllDisplaysInfo());

  ipcMain.handle('dashboard:get', () => careerStore.getData());
  ipcMain.handle('dashboard:addRace', (_e, race: RaceRecord) => {
    const updated = careerStore.recordRace(race);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard:updated', updated);
    }
    return updated;
  });
  ipcMain.handle('dashboard:deleteRace', (_e, id: string) => {
    const updated = careerStore.deleteRace(id);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard:updated', updated);
    }
    return updated;
  });
  ipcMain.handle(
    'dashboard:import',
    (
      _e,
      races: RaceRecord[],
      licensesPatch?: Partial<Record<LicenseCategory, Partial<LicenseProfile>>>,
      driverInfo?: { driverName?: string; custId?: number }
    ) => {
      const updated = careerStore.importRaces(races, licensesPatch, driverInfo);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('dashboard:updated', updated);
      }
      return updated;
    }
  );
  ipcMain.handle('dashboard:reset', () => {
    const updated = careerStore.resetData();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('dashboard:updated', updated);
    }
    return updated;
  });

  ipcMain.handle('config:applyProfile', (_e, profileId: string) => {
    const updated = configStore.applyProfile(profileId);
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle('config:saveProfile', (_e, name: string, description?: string) => {
    const updated = configStore.saveProfile(name, description);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle('config:deleteProfile', (_e, profileId: string) => {
    const updated = configStore.deleteProfile(profileId);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle('config:applyStyleToAll', (_e, sourceId: WidgetId) => {
    const updated = configStore.applyStyleToAllWidgets(sourceId);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle('config:import', (_e, incoming: Partial<AppConfig>) => {
    const updated = configStore.importConfig(incoming);
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle('config:reset', () => {
    const updated = configStore.reset();
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
    return updated;
  });

  ipcMain.handle('telemetry:status', () => ({
    connected: bridgeManager.getConnected(),
    port: telemetryServer?.getPort() ?? configStore.get().settings.serverPort,
  }));

  ipcMain.handle('network:info', () => ({
    port: telemetryServer?.getPort() ?? configStore.get().settings.serverPort,
    lanIps: getLocalLanAddresses(),
    clientCount: telemetryServer?.getClientCount() ?? 0,
  }));

  ipcMain.handle('pit:command', (_e, payload: PitCommandPayload) => ({
    ok: bridgeManager?.sendPitCommand(payload) ?? false,
  }));

  ipcMain.handle('pit:applyAutoFuel', () => triggerAutoFuel('Manuel'));

  ipcMain.handle('dash:cycleModule', (_e, side: 'left' | 'right') => cycleRaceDashModule(side));

  ipcMain.handle('endurance:get', () => enduranceStore.get());
  ipcMain.handle('endurance:save', (_e, plan: EndurancePlan) => {
    const saved = enduranceStore.save(plan);
    telemetryServer?.broadcastEndurance(saved);
    return saved;
  });
  ipcMain.handle(
    'endurance:discord',
    (
      _e,
      webhookUrl: string,
      content: string,
      embed?: {
        title: string;
        description?: string;
        color?: number;
        fields?: Array<{ name: string; value: string; inline?: boolean }>;
      }
    ) => sendDiscordWebhook(webhookUrl, content, embed)
  );

  ipcMain.handle(
    'iracing:syncApi',
    async (_e, params: { email?: string; password?: string; cookieHeader?: string }) => {
      const result = await syncWithIRacingApi(params);
      if (result.ok && (result.races.length > 0 || Object.keys(result.licensesPatch).length > 0)) {
        const updated = careerStore.importRaces(result.races, result.licensesPatch, {
          driverName: result.driverName,
          custId: result.custId,
        });
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('dashboard:updated', updated);
        }
      }
      return result;
    }
  );

  ipcMain.handle('util:copyText', (_e, text: string) => {
    clipboard.writeText(text);
  });

  ipcMain.handle('util:openExternal', (_e, url: string) => {
    shell.openExternal(url);
  });

  ipcMain.handle('sessions:list', () => sessionStore.listSessions());
  ipcMain.handle('sessions:load', (_e, id: string) => sessionStore.loadSession(id));
  ipcMain.handle('sessions:save', (_e, session) => sessionStore.saveSession(session));
  ipcMain.handle('sessions:delete', (_e, id: string) => sessionStore.deleteSession(id));
  ipcMain.handle('sessions:getLive', () => liveRecorder.getCurrentSession());

  ipcMain.handle('mapper:getConfig', () => deviceMapperManager.getConfig());
  ipcMain.handle('mapper:saveConfig', (_e, next: DeviceMapperConfig) =>
    deviceMapperManager.saveConfig(next)
  );
  ipcMain.handle('mapper:resetPreset', (_e, preset: 'moza-gs-v2p' | 'generic') =>
    deviceMapperManager.resetPreset(preset)
  );
  ipcMain.handle('mapper:getState', () => deviceMapperManager.getState());
  ipcMain.handle('mapper:setLearn', (_e, target: LearnTargetDescriptor | null) =>
    deviceMapperManager.setLearnMode(target)
  );
  ipcMain.handle('mapper:setActiveProfile', (_e, profileId: string) =>
    deviceMapperManager.setActiveProfile(profileId)
  );
  ipcMain.handle('mapper:setActiveDashSlot', (_e, slotId: string) =>
    deviceMapperManager.setActiveDashSlot(slotId)
  );
  ipcMain.handle('mapper:setDashPage', (_e, page: DashPageId) =>
    deviceMapperManager.setDashPage(page)
  );
  ipcMain.handle('mapper:simulateSlot', (_e, slotId: string) =>
    deviceMapperManager.simulateControlSlot(slotId)
  );
  ipcMain.handle(
    'mapper:testAction',
    (_e, action: MapperOutputAction, delayMs?: number, label?: string) =>
      deviceMapperManager.testAction(action, delayMs, label)
  );
  ipcMain.handle('mapper:refreshDevices', () => {
    deviceMapperManager.refreshDevices();
    return deviceMapperManager.getState();
  });
}

function tryRegisterShortcut(accel: string | undefined, handler: () => void): void {
  const clean = (accel ?? '').trim();
  if (!clean) return;
  try {
    globalShortcut.register(clean, handler);
  } catch (err) {
    console.warn(`[Hotkeys] Invalid shortcut "${clean}":`, err);
  }
}

function registerShortcuts(): void {
  globalShortcut.unregisterAll();
  const hk = configStore.get().settings.hotkeys;

  tryRegisterShortcut(hk?.toggleLock || 'CommandOrControl+Shift+L', () => {
    const cur = configStore.get();
    const updated = configStore.updateSettings({ locked: !cur.settings.locked });
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
  });

  tryRegisterShortcut(hk?.toggleVisibility || 'CommandOrControl+Shift+H', () => {
    const cur = configStore.get();
    const updated = configStore.updateSettings({ overlaysVisible: !cur.settings.overlaysVisible });
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
  });

  const profileKeys: Array<keyof typeof hk> = [
    'profile1',
    'profile2',
    'profile3',
    'profile4',
    'profile5',
  ];
  profileKeys.forEach((key, idx) => {
    tryRegisterShortcut(hk?.[key] || `CommandOrControl+Shift+${idx + 1}`, () => {
      const cur = configStore.get();
      const target = cur.profiles[idx];
      if (!target) return;
      const updated = configStore.applyProfile(target.id);
      syncAllOverlayWindows(updated);
      broadcastConfigToAll(updated);
    });
  });

  tryRegisterShortcut(hk?.cycleDashLeft || 'CommandOrControl+Shift+Left', () => {
    cycleRaceDashModule('left');
  });

  tryRegisterShortcut(hk?.cycleDashRight || 'CommandOrControl+Shift+Right', () => {
    cycleRaceDashModule('right');
  });

  tryRegisterShortcut(hk?.applyAutoFuel || 'CommandOrControl+Shift+F', () => {
    triggerAutoFuel('Raccourci');
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else {
      createControlPanelWindow();
      if (configStore) {
        syncAllOverlayWindows(configStore.get());
      }
    }
  });

  app.whenReady().then(async () => {
    configStore = new ConfigStore();
    careerStore = new CareerStore();
    careerTracker = new CareerTracker(careerStore, (dashboardData) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('dashboard:updated', dashboardData);
      }
    });
    sessionStore = new SessionStore();
    enduranceStore = new EnduranceStore();
    liveRecorder = new LiveLapRecorder(sessionStore);
    demoSim = new DemoTelemetrySimulator();
    deviceMapperManager = new DeviceMapperManager({
      getLayoutProfiles: () => configStore.get().profiles,
      onStateChanged: (state) => {
        telemetryServer?.broadcastMapperState(state);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('mapper:state', state);
        }
        for (const win of overlayWindows.values()) {
          if (!win.isDestroyed()) {
            win.webContents.send('mapper:state', state);
          }
        }
      },
      onLearnCapture: (target, input) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('mapper:learnedInput', { target, input });
        }
      },
      onApplyDashPage: (page) => {
        const cur = configStore.get();
        const dash = cur.widgets['race-dashboard'];
        const updated = configStore.updateWidget('race-dashboard', {
          settings: { ...dash.settings, dashPage: page },
        });
        broadcastConfigToAll(updated);
      },
      onSetDashMfm: (side, moduleName) => {
        setRaceDashModule(side, moduleName);
      },
      onApplyLayoutProfile: (profileId) => {
        const updated = configStore.applyProfile(profileId);
        syncAllOverlayWindows(updated);
        broadcastConfigToAll(updated);
      },
      onSetBrowserDashUrl: (url) => {
        const updated = configStore.updateSettings({ browserSourceUrl: url });
        broadcastConfigToAll(updated);
      },
      onPitAction: (pitAction) => {
        if (pitAction === 'auto_fuel') {
          triggerAutoFuel('Device Mapper');
        } else {
          bridgeManager?.sendPitCommand({ action: pitAction });
        }
      },
      onOverlayCmd: (cmd) => {
        const cur = configStore.get();
        const patch =
          cmd === 'toggle_lock'
            ? { locked: !cur.settings.locked }
            : { overlaysVisible: !cur.settings.overlaysVisible };
        const updated = configStore.updateSettings(patch);
        syncAllOverlayWindows(updated);
        broadcastConfigToAll(updated);
      },
    });
    telemetryServer = new TelemetryServer(
      configStore.get().settings.serverPort,
      () => configStore.get(),
      {
        getEndurance: () => enduranceStore.get(),
        getMapperState: () => deviceMapperManager?.getState() ?? null,
        onRemoteAction: handleRemoteClientAction,
      }
    );
    const boundPort = await telemetryServer.start();
    if (boundPort !== configStore.get().settings.serverPort) {
      configStore.updateSettings({ serverPort: boundPort });
    }
    deviceMapperManager.start();

    bridgeManager = new IRacingBridgeManager(
      (liveState) => {
        lastLiveTimestamp = Date.now();
        lastTelemetryFrame = liveState;
        liveRecorder.ingest(liveState);
        careerTracker.ingest(liveState);

        // Auto-Fuel trigger when entering pit road
        const onPit = Boolean(liveState.player.onPitRoad);
        if (onPit && !wasOnPitRoad) {
          const curCfg = configStore.get();
          if (curCfg.settings.autoFuel?.enabled && curCfg.settings.autoFuel?.autoApplyInPits) {
            triggerAutoFuel('Entrée Stands');
          }
          const endPlan = enduranceStore.get();
          if (endPlan.autoDiscordOnPit && endPlan.discordWebhookUrl) {
            void sendDiscordWebhook(endPlan.discordWebhookUrl, '🛑 **Entrée aux stands détectée !**', {
              title: `${endPlan.eventName} — Pit Stop`,
              color: 0xf59e0b,
              fields: [
                { name: 'Position', value: `P${liveState.player.classPosition}`, inline: true },
                { name: 'Tour', value: `${liveState.player.lap}`, inline: true },
                { name: 'Carburant', value: `${liveState.player.fuelLevelL.toFixed(1)} L`, inline: true },
              ],
            });
          }
        }
        wasOnPitRoad = onPit;

        if (configStore.get().settings.mode === 'auto') {
          telemetryServer.broadcastTelemetry(liveState);
        }
      },
      (connected) => {
        if (!connected) {
          careerTracker.flushActiveRace();
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('telemetry:status', connected);
        }
      }
    );
    bridgeManager.start();

    // 30 Hz telemetry loop for Demo mode (or fallback status when Auto has no live iRacing)
    tickInterval = setInterval(() => {
      const mode = configStore.get().settings.mode;
      if (mode === 'demo') {
        const frame = demoSim.tick();
        lastTelemetryFrame = frame;
        telemetryServer.broadcastTelemetry(frame);
      } else if (Date.now() - lastLiveTimestamp > 2000) {
        const fallback = demoSim.tick();
        fallback.source = 'disconnected';
        fallback.connected = false;
        lastTelemetryFrame = fallback;
        telemetryServer.broadcastTelemetry(fallback);
      }
    }, 33);

    registerIpcHandlers();
    registerShortcuts();
    createControlPanelWindow();
    syncAllOverlayWindows(configStore.get());
  });
}

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (tickInterval) clearInterval(tickInterval);
  deviceMapperManager?.stop();
  bridgeManager?.stop();
  telemetryServer?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
