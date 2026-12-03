import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { THEME_LIST } from '../src/registry/themes';
import { createDefaultConfig, WIDGET_REGISTRY } from '../src/registry/widgets';
import type { AppConfig, WidgetId } from '../src/types/overlay';
import type { TelemetryState } from '../src/types/telemetry';
import { DemoTelemetrySimulator } from './demoSimulator';
import { TelemetryServer } from './telemetryServer';

const CAPTURE_PORT = 19855;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCaptureSize(id: WidgetId, defaultW: number, defaultH: number): { width: number; height: number } {
  switch (id) {
    case 'standings':
      return { width: 510, height: 480 };
    case 'race-dashboard':
      return { width: 680, height: 320 };
    case 'standings-ticker':
      return { width: 760, height: 64 };
    case 'lap-strip':
      return { width: 720, height: 64 };
    case 'garage-cover':
      return { width: 680, height: 380 };
    case 'side-bars':
      return { width: 420, height: 240 };
    case 'bottoming-detector':
      return { width: 390, height: 295 };
    default:
      return {
        width: Math.max(220, Math.min(720, defaultW) + 24),
        height: Math.max(76, Math.min(440, defaultH) + 24),
      };
  }
}

function enrichDemoFrame(frame: TelemetryState, activeWidget: WidgetId | 'theme' | 'control'): TelemetryState {
  // Make spotter, flag, pit & traffic widgets visually active in screenshots
  const f: TelemetryState = {
    ...frame,
    session: { ...frame.session },
    player: { ...frame.player },
    radarCars: [...frame.radarCars],
    relative: [...frame.relative],
  };

  if (
    activeWidget === 'radar' ||
    activeWidget === 'side-bars' ||
    activeWidget === 'car-alongside' ||
    activeWidget === 'spotter-hud' ||
    activeWidget === 'spotter-proximity-arcs'
  ) {
    f.player.carLeftRight = 'carRight';
    f.radarCars = [
      {
        carIdx: 11,
        carNumber: '14',
        classColor: '#22c55e',
        x: 2.3,
        y: 1.4,
        relSpeed: 0.8,
        distanceMeters: 2.7,
        isFasterClass: false,
      },
      {
        carIdx: 13,
        carNumber: '63',
        classColor: '#22c55e',
        x: -2.4,
        y: -5.2,
        relSpeed: -1.1,
        distanceMeters: 5.7,
        isFasterClass: false,
      },
      {
        carIdx: 1,
        carNumber: '07',
        classColor: '#ef4444',
        x: 1.9,
        y: 7.4,
        relSpeed: 9.2,
        distanceMeters: 7.6,
        isFasterClass: true,
      },
    ];
  }

  if (activeWidget === 'flags' || activeWidget === 'marshal-panel') {
    f.session.activeFlag = 'blue';
    f.session.flags = ['blue'];
  }

  if (activeWidget === 'traffic-warning') {
    const gtp = f.relative.find((d) => d.carNumber === '07');
    if (gtp) {
      gtp.relativeGap = -1.6;
    }
  }

  if (activeWidget === 'pit-lights') {
    f.player.onPitRoad = true;
    f.player.pitLimiterOn = true;
    f.player.speedKmh = 79;
  }

  if (activeWidget === 'pit-stall-assist') {
    f.player.onPitRoad = true;
    f.player.pitStallDistMeters = 12.4;
  }

  if (activeWidget === 'bottoming-detector') {
    f.player.speedKmh = 242;
    f.player.bottoming = {
      ...f.player.bottoming,
      isBottoming: true,
      frontBottoming: true,
      rearBottoming: false,
      frontRideHeightMm: 1.1,
      rearRideHeightMm: 11.4,
      splitterRideHeightMm: 1.1,
      onsetSpeedKmh: 236,
      frontOnsetSpeedKmh: 236,
      rearOnsetSpeedKmh: 259,
      lastBottomingSpeedKmh: 242,
      eventCount: 7,
      severityPct: 95,
    };
  }

  return f;
}

async function runCapture(): Promise<void> {
  const projectRoot = path.resolve(__dirname, '..');
  const distDir = path.join(projectRoot, 'dist');
  const widgetsDir = path.join(projectRoot, 'docs', 'widgets');
  const themesDir = path.join(projectRoot, 'docs', 'themes');

  fs.mkdirSync(widgetsDir, { recursive: true });
  fs.mkdirSync(themesDir, { recursive: true });

  const config: AppConfig = createDefaultConfig();
  config.settings.serverPort = CAPTURE_PORT;
  config.settings.locked = true;
  config.widgets['garage-cover'].settings.forcePreview = true;

  const simulator = new DemoTelemetrySimulator();
  // Warm up simulator internal state
  for (let i = 0; i < 60; i++) {
    simulator.tick();
  }

  let currentContext: WidgetId | 'theme' | 'control' = 'control';
  const server = new TelemetryServer(CAPTURE_PORT, () => config, distDir);
  server.start();

  const tickTimer = setInterval(() => {
    const raw = simulator.tick();
    server.broadcastTelemetry(enrichDemoFrame(raw, currentContext));
  }, 20);

  const win = new BrowserWindow({
    width: 600,
    height: 400,
    show: false,
    backgroundColor: '#090d16',
    webPreferences: {
      offscreen: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setFrameRate(30);

  const loadAndCapture = async (url: string, width: number, height: number, waitMs: number, outFile: string) => {
    win.setContentSize(width, height);
    await win.loadURL(url);
    await sleep(waitMs);
    // Double capture ensures Chromium has flushed latest paint frame
    await win.webContents.capturePage();
    await sleep(80);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(outFile, img.toPNG());
  };

  // 1. Capture all 46 widgets
  for (const meta of WIDGET_REGISTRY) {
    currentContext = meta.id;
    const size = getCaptureSize(meta.id, meta.defaultBounds.width, meta.defaultBounds.height);
    if (meta.id === 'inputs-graph') {
      win.setContentSize(size.width, size.height);
      const url = `http://127.0.0.1:${CAPTURE_PORT}/?v=${meta.id}#/overlay/${meta.id}?obs=1&port=${CAPTURE_PORT}`;
      await win.loadURL(url);
      await sleep(320);
      // Burst 165 synthetic telemetry frames so the inputs curve spans the entire chart width
      const baseFrame = simulator.tick();
      for (let i = 0; i < 165; i++) {
        const ph = (i / 165) * Math.PI * 3.0;
        const brkWave = Math.max(0, Math.sin(ph * 1.4 - 0.5) - 0.35) / 0.65;
        const brk = Math.min(1, Math.pow(brkWave, 1.2) * 0.94);
        const thr = brk > 0.1 ? Math.max(0, 0.15 - brk * 0.2) : Math.min(1, 0.35 + Math.max(0, Math.cos(ph * 1.3)) * 0.7);
        const abs = brk > 0.72 && i % 4 < 2;
        const steer = Math.sin(ph * 1.2) * 1.35;
        server.broadcastTelemetry({
          ...baseFrame,
          timestamp: Date.now() + i * 20,
          player: {
            ...baseFrame.player,
            throttle: Number(thr.toFixed(3)),
            brake: Number(brk.toFixed(3)),
            absActive: abs,
            steeringRad: Number(steer.toFixed(3)),
            speedKmh: Math.round(135 + thr * 120 - brk * 65),
            gear: thr > 0.7 ? 5 : brk > 0.5 ? 3 : 4,
          },
        });
      }
      await sleep(300);
      await win.webContents.capturePage();
      await sleep(80);
      const img = await win.webContents.capturePage();
      fs.writeFileSync(path.join(widgetsDir, `${meta.id}.png`), img.toPNG());
    } else {
      const waitMs = meta.id === 'friction-circle' ? 1400 : 520;
      const url = `http://127.0.0.1:${CAPTURE_PORT}/?v=${meta.id}#/overlay/${meta.id}?obs=1&port=${CAPTURE_PORT}`;
      await loadAndCapture(url, size.width, size.height, waitMs, path.join(widgetsDir, `${meta.id}.png`));
    }
    console.log(`[Capture] Widget ${meta.id} (${size.width}x${size.height})`);
  }

  // 2. Capture all 13 global themes using Standings widget
  currentContext = 'theme';
  for (const preset of THEME_LIST) {
    config.settings.themeId = preset.id;
    config.settings.accentColor = preset.defaultAccent;
    config.settings.borderRadius = preset.defaultRadius;
    config.settings.monoNumbers = preset.defaultMonoNumbers;
    config.settings.surfaceStyle = 'theme';
    config.settings.classBarStyle = 'theme';
    config.settings.badgeStyle = 'theme';
    config.settings.playerRowStyle = 'theme';
    config.settings.fontFamily = 'theme';
    config.settings.customBgColor = '';
    config.settings.playerHighlightColor = '';
    server.broadcastConfig(config);

    const url = `http://127.0.0.1:${CAPTURE_PORT}/?theme=${preset.id}#/overlay/standings?obs=1&port=${CAPTURE_PORT}`;
    await loadAndCapture(url, 520, 430, 520, path.join(themesDir, `${preset.id}.png`));
    console.log(`[Capture] Theme ${preset.id}`);
  }

  // Restore default theme for Control Panel shot
  config.settings.themeId = 'oled-pro';
  config.settings.accentColor = '#ef4444';
  config.settings.borderRadius = 6;
  config.settings.monoNumbers = true;
  config.settings.surfaceStyle = 'theme';
  config.settings.classBarStyle = 'theme';
  config.settings.badgeStyle = 'theme';
  config.settings.playerRowStyle = 'theme';
  config.settings.fontFamily = 'theme';
  config.settings.customBgColor = '';
  config.settings.playerHighlightColor = '';
  server.broadcastConfig(config);

  // 3. Capture Control Panel (Overlays view)
  currentContext = 'control';
  await loadAndCapture(
    `http://127.0.0.1:${CAPTURE_PORT}/?panel=1&view=overlays&port=${CAPTURE_PORT}`,
    1280,
    800,
    700,
    path.join(projectRoot, 'docs', 'control-panel.png')
  );
  console.log('[Capture] Control Panel (1280x800)');

  // 4. Capture Career Dashboard
  await loadAndCapture(
    `http://127.0.0.1:${CAPTURE_PORT}/?panel=1&view=dashboard&port=${CAPTURE_PORT}`,
    1400,
    900,
    750,
    path.join(projectRoot, 'docs', 'dashboard.png')
  );
  console.log('[Capture] Dashboard (1400x900)');

  // 5. Capture 3D Telemetry & Setup Engineering Studio
  await loadAndCapture(
    `http://127.0.0.1:${CAPTURE_PORT}/?panel=1&view=telemetry&port=${CAPTURE_PORT}`,
    1400,
    900,
    950,
    path.join(projectRoot, 'docs', 'telemetry-studio-3d.png')
  );
  console.log('[Capture] Telemetry Studio 3D (1400x900)');

  clearInterval(tickTimer);
  server.stop();
  win.destroy();
  app.quit();
}

app.whenReady().then(() => {
  runCapture().catch((err) => {
    console.error('[Capture] Failed:', err);
    process.exit(1);
  });
});
