import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { app } from 'electron';
import type { PitCommandPayload } from '../src/types/overlay';
import type { TelemetryState } from '../src/types/telemetry';

export class IRacingBridgeManager {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private isConnected = false;
  private lastTelemetry: TelemetryState | null = null;
  private restartTimer: NodeJS.Timeout | null = null;
  private stopped = false;
  private onTelemetry: (state: TelemetryState) => void;
  private onStatus: (connected: boolean) => void;

  constructor(
    onTelemetry: (state: TelemetryState) => void,
    onStatus: (connected: boolean) => void
  ) {
    this.onTelemetry = onTelemetry;
    this.onStatus = onStatus;
  }

  private resolveScriptPath(): string {
    if (app.isPackaged) {
      const resPath = path.join(process.resourcesPath, 'bridge', 'iracing_bridge.py');
      if (fs.existsSync(resPath)) return resPath;
    }
    return path.join(app.getAppPath(), 'bridge', 'iracing_bridge.py');
  }

  public start(): void {
    this.stopped = false;
    this.spawnBridge('python');
  }

  private spawnBridge(cmd: string): void {
    if (this.stopped) return;
    const scriptPath = this.resolveScriptPath();
    if (!fs.existsSync(scriptPath)) {
      console.warn('[IRacingBridge] Script not found:', scriptPath);
      return;
    }

    try {
      const child = spawn(cmd, ['-u', scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
      this.proc = child;

      const rl = readline.createInterface({ input: child.stdout });
      rl.on('line', (line) => {
        if (!line.trim()) return;
        try {
          const msg = JSON.parse(line) as
            | { type: 'telemetry'; data: TelemetryState }
            | { type: 'status'; connected: boolean };
          if (msg.type === 'telemetry') {
            if (!this.isConnected) {
              this.isConnected = true;
              this.onStatus(true);
            }
            this.lastTelemetry = msg.data;
            this.onTelemetry(msg.data);
          } else if (msg.type === 'status') {
            if (this.isConnected !== msg.connected) {
              this.isConnected = msg.connected;
              this.onStatus(msg.connected);
            }
          }
        } catch {
          // ignore partial lines
        }
      });

      child.stderr.on('data', (chunk) => {
        const text = chunk.toString().trim();
        if (text) console.warn('[IRacingBridge stderr]', text);
      });

      child.on('error', () => {
        if (cmd === 'python') {
          this.spawnBridge('py');
        }
      });

      child.on('exit', () => {
        this.proc = null;
        if (this.isConnected) {
          this.isConnected = false;
          this.onStatus(false);
        }
        if (!this.stopped) {
          this.restartTimer = setTimeout(() => this.spawnBridge(cmd), 4000);
        }
      });
    } catch (err) {
      console.warn('[IRacingBridge] Failed to spawn:', err);
    }
  }

  public getConnected(): boolean {
    return this.isConnected;
  }

  public getLastTelemetry(): TelemetryState | null {
    return this.lastTelemetry;
  }

  public sendPitCommand(payload: PitCommandPayload): boolean {
    if (!this.proc || !this.proc.stdin || this.proc.stdin.destroyed) {
      return false;
    }
    try {
      this.proc.stdin.write(JSON.stringify({ cmd: 'pit', ...payload }) + '\n');
      return true;
    } catch {
      return false;
    }
  }

  public stop(): void {
    this.stopped = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
      this.proc = null;
    }
  }
}
