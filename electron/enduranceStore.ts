import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { EndurancePlan } from '../src/types/endurance';

export function createDefaultEndurancePlan(): EndurancePlan {
  return {
    eventName: '6 Hours of Spa-Francorchamps',
    trackName: 'Circuit de Spa-Francorchamps',
    carName: 'Porsche 911 GT3 R (992)',
    raceDurationHours: 6,
    tankCapacityL: 106,
    pitStopFuelOnlySec: 34,
    pitStopWithTyresSec: 58,
    tyreStintRatio: 2,
    drivers: [
      {
        id: 'drv-1',
        name: 'Pilote 1 (Vous)',
        shortName: 'P1',
        iRating: 2450,
        color: '#ef4444',
        avgLapSec: 138.4,
        fuelPerLapL: 3.45,
      },
      {
        id: 'drv-2',
        name: 'Coéquipier 2',
        shortName: 'P2',
        iRating: 2310,
        color: '#3b82f6',
        avgLapSec: 139.1,
        fuelPerLapL: 3.4,
      },
      {
        id: 'drv-3',
        name: 'Coéquipier 3',
        shortName: 'P3',
        iRating: 2180,
        color: '#22c55e',
        avgLapSec: 139.8,
        fuelPerLapL: 3.5,
      },
    ],
    stints: [],
    activeStintIndex: 0,
    activeDriverStartedAtMs: null,
    discordWebhookUrl: '',
    autoDiscordOnPit: false,
  };
}

export class EnduranceStore {
  private filePath: string;
  private plan: EndurancePlan;

  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'apex-endurance.json');
    this.plan = this.load();
  }

  private load(): EndurancePlan {
    const def = createDefaultEndurancePlan();
    try {
      if (!fs.existsSync(this.filePath)) return def;
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as Partial<EndurancePlan>;
      return {
        ...def,
        ...raw,
        drivers: Array.isArray(raw.drivers) && raw.drivers.length > 0 ? raw.drivers : def.drivers,
        stints: Array.isArray(raw.stints) ? raw.stints : [],
      };
    } catch {
      return def;
    }
  }

  public get(): EndurancePlan {
    return this.plan;
  }

  public save(next: EndurancePlan): EndurancePlan {
    this.plan = next;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.plan, null, 2), 'utf-8');
    } catch (err) {
      console.error('[EnduranceStore] Save failed:', err);
    }
    return this.plan;
  }
}

export async function sendDiscordWebhook(
  webhookUrl: string,
  content: string,
  embed?: {
    title: string;
    description?: string;
    color?: number;
    fields?: Array<{ name: string; value: string; inline?: boolean }>;
  }
): Promise<{ ok: boolean; error?: string }> {
  const url = webhookUrl.trim();
  if (!url.startsWith('https://discord.com/api/webhooks/') && !url.startsWith('https://discordapp.com/api/webhooks/')) {
    return { ok: false, error: 'URL Webhook Discord invalide.' };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'ApexOverlay Race Engineer',
        content,
        embeds: embed ? [embed] : undefined,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `Discord HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erreur réseau Discord' };
  }
}
