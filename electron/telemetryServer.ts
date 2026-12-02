import fs from 'node:fs';
import http from 'node:http';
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

  public start(): void {
    const distDir = this.distDir ?? path.join(app.getAppPath(), 'dist');

    this.server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', `http://127.0.0.1:${this.port}`);
      res.setHeader('Access-Control-Allow-Origin', '*');

      if (reqUrl.pathname === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, clients: this.wss?.clients.size ?? 0 }));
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
    });

    this.wss = new WebSocketServer({ server: this.server, path: '/ws' });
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

    this.server.on('error', (err) => {
      console.error('[TelemetryServer] Error:', err);
    });

    this.server.listen(this.port, '127.0.0.1', () => {
      console.log(`[TelemetryServer] Listening on http://127.0.0.1:${this.port}`);
    });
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
