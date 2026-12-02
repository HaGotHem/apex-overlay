import path from 'node:path';
import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  shell,
} from 'electron';
import type { AppConfig, WidgetId } from '../src/types/overlay';
import { WIDGET_REGISTRY } from '../src/registry/widgets';
import { ConfigStore } from './configStore';
import { IRacingBridgeManager } from './bridgeManager';
import { DemoTelemetrySimulator } from './demoSimulator';
import { LiveLapRecorder, SessionStore } from './sessionStore';
import { TelemetryServer } from './telemetryServer';

let mainWindow: BrowserWindow | null = null;
const overlayWindows = new Map<WidgetId, BrowserWindow>();
let configStore: ConfigStore;
let sessionStore: SessionStore;
let liveRecorder: LiveLapRecorder;
let telemetryServer: TelemetryServer;
let bridgeManager: IRacingBridgeManager;
let demoSim: DemoTelemetrySimulator;
let tickInterval: NodeJS.Timeout | null = null;
let lastLiveTimestamp = 0;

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

  let win = overlayWindows.get(id);
  if (!win || win.isDestroyed()) {
    win = new BrowserWindow({
      x: Math.round(wCfg.x),
      y: Math.round(wCfg.y),
      width: Math.max(120, Math.round(wCfg.width)),
      height: Math.max(40, Math.round(wCfg.height)),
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
      if (boundsTimer) clearTimeout(boundsTimer);
      boundsTimer = setTimeout(() => {
        if (!win || win.isDestroyed()) return;
        const b = win.getBounds();
        const updated = configStore.updateWidget(id, {
          x: b.x,
          y: b.y,
          width: b.width,
          height: b.height,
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
    const targetX = Math.round(wCfg.x);
    const targetY = Math.round(wCfg.y);
    const targetW = Math.max(120, Math.round(wCfg.width));
    const targetH = Math.max(40, Math.round(wCfg.height));
    if (
      Math.abs(cur.x - targetX) > 2 ||
      Math.abs(cur.y - targetY) > 2 ||
      Math.abs(cur.width - targetW) > 2 ||
      Math.abs(cur.height - targetH) > 2
    ) {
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

function registerIpcHandlers(): void {
  ipcMain.handle('config:get', () => configStore.get());

  ipcMain.handle('config:updateSettings', (_e, patch: Partial<AppConfig['settings']>) => {
    const updated = configStore.updateSettings(patch);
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
}

function registerShortcuts(): void {
  globalShortcut.register('CommandOrControl+Shift+L', () => {
    const cur = configStore.get();
    const updated = configStore.updateSettings({ locked: !cur.settings.locked });
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
  });

  globalShortcut.register('CommandOrControl+Shift+H', () => {
    const cur = configStore.get();
    const updated = configStore.updateSettings({ overlaysVisible: !cur.settings.overlaysVisible });
    syncAllOverlayWindows(updated);
    broadcastConfigToAll(updated);
  });

  // Hotkeys Ctrl+Shift+1..5 : changement rapide de profil (Sprint / Endurance / Hotlap / Stream / VR)
  for (let i = 1; i <= 5; i += 1) {
    globalShortcut.register(`CommandOrControl+Shift+${i}`, () => {
      const cur = configStore.get();
      const target = cur.profiles[i - 1];
      if (!target) return;
      const updated = configStore.applyProfile(target.id);
      syncAllOverlayWindows(updated);
      broadcastConfigToAll(updated);
    });
  }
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
    sessionStore = new SessionStore();
    liveRecorder = new LiveLapRecorder(sessionStore);
    demoSim = new DemoTelemetrySimulator();
    telemetryServer = new TelemetryServer(
      configStore.get().settings.serverPort,
      () => configStore.get()
    );
    const boundPort = await telemetryServer.start();
    if (boundPort !== configStore.get().settings.serverPort) {
      configStore.updateSettings({ serverPort: boundPort });
    }

    bridgeManager = new IRacingBridgeManager(
      (liveState) => {
        lastLiveTimestamp = Date.now();
        liveRecorder.ingest(liveState);
        if (configStore.get().settings.mode === 'auto') {
          telemetryServer.broadcastTelemetry(liveState);
        }
      },
      (connected) => {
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
        telemetryServer.broadcastTelemetry(frame);
      } else if (Date.now() - lastLiveTimestamp > 2000) {
        // In auto mode with iRacing not running, keep sending a demo preview frame flagged as disconnected
        // so overlays remain inspectable with a clear "En attente d'iRacing" indicator
        const fallback = demoSim.tick();
        fallback.source = 'disconnected';
        fallback.connected = false;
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
  bridgeManager?.stop();
  telemetryServer?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
