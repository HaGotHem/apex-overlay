import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { app } from 'electron';
import type { AppConfig, PitCommandPayload } from '../src/types/overlay';
import type { DeviceMapperRuntimeState } from '../src/types/deviceMapper';
import type { TelemetryState } from '../src/types/telemetry';
import type { EndurancePlan } from '../src/types/endurance';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

export interface RemoteClientAction {
  type: 'pit' | 'auto_fuel' | 'dash_module' | 'profile' | 'mapper_profile' | 'mapper_dash_page';
  payload?: unknown;
}

export function getLocalLanAddresses(): string[] {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips.length > 0 ? ips : ['127.0.0.1'];
}

export class TelemetryServer {
  private server: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private port: number;
  private getConfig: () => AppConfig;
  private getEndurance?: () => EndurancePlan | null;
  private getMapperState?: () => DeviceMapperRuntimeState | null;
  private onRemoteAction?: (action: RemoteClientAction) => void;
  private distDir?: string;
  private lastTelemetry: TelemetryState | null = null;

  constructor(
    port: number,
    getConfig: () => AppConfig,
    optsOrDistDir?:
      | string
      | {
          distDir?: string;
          getEndurance?: () => EndurancePlan | null;
          getMapperState?: () => DeviceMapperRuntimeState | null;
          onRemoteAction?: (action: RemoteClientAction) => void;
        }
  ) {
    this.port = port;
    this.getConfig = getConfig;
    if (typeof optsOrDistDir === 'string') {
      this.distDir = optsOrDistDir;
    } else {
      this.distDir = optsOrDistDir?.distDir;
      this.getEndurance = optsOrDistDir?.getEndurance;
      this.getMapperState = optsOrDistDir?.getMapperState;
      this.onRemoteAction = optsOrDistDir?.onRemoteAction;
    }
  }

  public getPort(): number {
    return this.port;
  }

  public getClientCount(): number {
    return this.wss?.clients.size ?? 0;
  }

  private handleHttpRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    distDir: string
  ): void {
    const reqUrl = new URL(req.url ?? '/', `http://127.0.0.1:${this.port}`);
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (reqUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          clients: this.wss?.clients.size ?? 0,
          port: this.port,
          lanIps: getLocalLanAddresses(),
        })
      );
      return;
    }

    if (reqUrl.pathname === '/api/config') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(this.getConfig()));
      return;
    }

    if (reqUrl.pathname === '/api/endurance') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(this.getEndurance?.() ?? null));
      return;
    }

    if (reqUrl.pathname === '/api/mapper') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(this.getMapperState?.() ?? null));
      return;
    }

    // Friendly short-URL redirects for Companion DDU, Composite OBS & Endurance Live
    if (reqUrl.pathname === '/ddu') {
      res.writeHead(302, { Location: `/#/ddu?port=${this.port}` });
      res.end();
      return;
    }
    if (reqUrl.pathname === '/composite') {
      res.writeHead(302, { Location: `/#/composite?port=${this.port}&obs=1` });
      res.end();
      return;
    }
    if (reqUrl.pathname === '/endurance') {
      res.writeHead(302, { Location: `/#/endurance-live?port=${this.port}` });
      res.end();
      return;
    }

    // Serve built static assets for OBS Browser Source & LAN Companion
    const safePath = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
    const normalized = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
    const fullPath = path.join(distDir, normalized);

    if (fullPath.startsWith(distDir) && fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
      return;
    }

    // SPA fallback to index.html if dist exists
    const indexFile = path.join(distDir, 'index.html');
    if (fs.existsSync(indexFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(indexFile).pipe(res);
      return;
    }

    // In dev mode before first build, redirect to Vite dev server
    res.writeHead(302, { Location: `http://127.0.0.1:5178${req.url ?? '/'}` });
    res.end();
  }

  private tryListen(candidatePort: number, distDir: string, bindHost: string): Promise<http.Server | null> {
    return new Promise((resolve, reject) => {
      const srv = http.createServer((req, res) => this.handleHttpRequest(req, res, distDir));

      const onError = (err: NodeJS.ErrnoException) => {
        srv.removeListener('listening', onListening);
        try {
          srv.close();
        } catch {
          // ignore
        }
        if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
          resolve(null);
        } else {
          reject(err);
        }
      };

      const onListening = () => {
        srv.removeListener('error', onError);
        resolve(srv);
      };

      srv.once('error', onError);
      srv.once('listening', onListening);
      srv.listen(candidatePort, bindHost);
    });
  }

  public async start(): Promise<number> {
    const distDir = this.distDir ?? path.join(app.getAppPath(), 'dist');
    const basePort = this.port > 0 ? this.port : 19850;
    const bindHost = this.getConfig().settings.lanCompanionEnabled !== false ? '0.0.0.0' : '127.0.0.1';
    const candidates: number[] = [];
    for (let i = 0; i <= 20; i += 1) {
      candidates.push(basePort + i);
    }
    candidates.push(0);

    let boundServer: http.Server | null = null;
    for (const candidate of candidates) {
      boundServer = await this.tryListen(candidate, distDir, bindHost);
      if (boundServer) break;
      console.warn(`[TelemetryServer] Port ${candidate} in use, trying fallback...`);
    }

    if (!boundServer && bindHost === '0.0.0.0') {
      boundServer = await this.tryListen(basePort, distDir, '127.0.0.1');
    }

    if (!boundServer) {
      throw new Error('[TelemetryServer] Unable to bind any local HTTP/WS port.');
    }

    this.server = boundServer;
    const addr = boundServer.address() as AddressInfo | null;
    if (addr && typeof addr.port === 'number') {
      this.port = addr.port;
    }

    this.server.on('error', (err) => {
      console.error('[TelemetryServer] Error:', err);
    });

    this.wss = new WebSocketServer({ server: this.server, path: '/ws' });
    this.wss.on('error', (err) => {
      console.error('[TelemetryServer WS] Error:', err);
    });
    this.wss.on('connection', (ws) => {
      try {
        ws.send(JSON.stringify({ type: 'config', data: this.getConfig() }));
        if (this.lastTelemetry) {
          ws.send(JSON.stringify({ type: 'telemetry', data: this.lastTelemetry }));
        }
        const endurance = this.getEndurance?.();
        if (endurance) {
          ws.send(JSON.stringify({ type: 'endurance', data: endurance }));
        }
        const mapperState = this.getMapperState?.();
        if (mapperState) {
          ws.send(JSON.stringify({ type: 'mapper', data: mapperState }));
        }
      } catch {
        // ignore
      }

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            action?: RemoteClientAction['type'];
            payload?: PitCommandPayload | Record<string, unknown>;
          };
          if (msg.type === 'action' && msg.action && this.onRemoteAction) {
            this.onRemoteAction({ type: msg.action, payload: msg.payload });
          }
        } catch {
          // ignore malformed client messages
        }
      });
    });

    console.log(`[TelemetryServer] Listening on http://${bindHost}:${this.port}`);
    return this.port;
  }

  public broadcastTelemetry(state: TelemetryState): void {
    this.lastTelemetry = state;
    if (!this.wss || this.wss.clients.size === 0) return;
    const payload = JSON.stringify({ type: 'telemetry', data: state });
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  public broadcastConfig(config: AppConfig): void {
    if (!this.wss || this.wss.clients.size === 0) return;
    const payload = JSON.stringify({ type: 'config', data: config });
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  public broadcastEndurance(plan: EndurancePlan): void {
    if (!this.wss || this.wss.clients.size === 0) return;
    const payload = JSON.stringify({ type: 'endurance', data: plan });
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  public broadcastMapperState(state: DeviceMapperRuntimeState): void {
    if (!this.wss || this.wss.clients.size === 0) return;
    const payload = JSON.stringify({ type: 'mapper', data: state });
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  public stop(): void {
    this.wss?.close();
    this.server?.close();
  }
}
