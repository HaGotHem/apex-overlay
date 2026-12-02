import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { app } from 'electron';
import type { AppConfig } from '../src/types/overlay';
import type { TelemetryState } from '../src/types/telemetry';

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

export class TelemetryServer {
  private server: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private port: number;
  private getConfig: () => AppConfig;
  private distDir?: string;
  private lastTelemetry: TelemetryState | null = null;

  constructor(port: number, getConfig: () => AppConfig, distDir?: string) {
    this.port = port;
    this.getConfig = getConfig;
    this.distDir = distDir;
  }

  public getPort(): number {
    return this.port;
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
      res.end(JSON.stringify({ ok: true, clients: this.wss?.clients.size ?? 0, port: this.port }));
      return;
    }

    if (reqUrl.pathname === '/api/config') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(this.getConfig()));
      return;
    }

    // Serve built static assets for OBS Browser Source
    const safePath = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
    const fullPath = path.join(distDir, safePath);

    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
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

  private tryListen(candidatePort: number, distDir: string): Promise<http.Server | null> {
    return new Promise((resolve, reject) => {
      const srv = http.createServer((req, res) => this.handleHttpRequest(req, res, distDir));

      const onError = (err: NodeJS.ErrnoException) => {
        srv.removeListener('listening', onListening);
        try {
          srv.close();
        } catch {
          // ignore
        }
        if (err.code === 'EADDRINUSE') {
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
      srv.listen(candidatePort, '127.0.0.1');
    });
  }

  public async start(): Promise<number> {
    const distDir = this.distDir ?? path.join(app.getAppPath(), 'dist');
    const basePort = this.port > 0 ? this.port : 19850;
    const candidates: number[] = [];
    for (let i = 0; i <= 20; i += 1) {
      candidates.push(basePort + i);
    }
    candidates.push(0); // OS-assigned ephemeral fallback in last resort

    let boundServer: http.Server | null = null;
    for (const candidate of candidates) {
      boundServer = await this.tryListen(candidate, distDir);
      if (boundServer) break;
      console.warn(`[TelemetryServer] Port ${candidate} in use, trying fallback...`);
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

    // Attach WebSocketServer ONLY after HTTP server is bound, and always guard its error events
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
      } catch {
        // ignore
      }
    });

    console.log(`[TelemetryServer] Listening on http://127.0.0.1:${this.port}`);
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

  public stop(): void {
    this.wss?.close();
    this.server?.close();
  }
}
