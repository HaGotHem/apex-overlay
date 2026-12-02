/**
 * Local Web Speech API (Windows SAPI) radio synthesizer for Spotter & Crew Chief.
 * Operates 100% locally in the browser/Electron renderer with zero external API calls.
 */

const lastSpokenByKey = new Map<string, number>();

export interface SpeakRadioOptions {
  lang: 'fr' | 'en';
  volume: number;
  priority: 'spotter' | 'chief';
  cooldownKey?: string;
  cooldownMs?: number;
}

export function speakRadio(text: string, opts: SpeakRadioOptions): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  const now = Date.now();
  const key = opts.cooldownKey ?? text;
  const cooldown = opts.cooldownMs ?? (opts.priority === 'spotter' ? 4000 : 15000);
  const last = lastSpokenByKey.get(key) ?? 0;

  if (now - last < cooldown) {
    return false;
  }
  lastSpokenByKey.set(key, now);

  try {
    const synth = window.speechSynthesis;
    if (opts.priority === 'spotter') {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const targetPrefix = opts.lang === 'fr' ? 'fr' : 'en';
    const voices = synth.getVoices();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (matched) {
      utterance.voice = matched;
    }
    utterance.lang = opts.lang === 'fr' ? 'fr-FR' : 'en-US';
    utterance.volume = Math.max(0, Math.min(1, opts.volume));
    utterance.rate = opts.priority === 'spotter' ? 1.12 : 1.02;
    utterance.pitch = opts.priority === 'spotter' ? 1.05 : 0.96;

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function getSpotterCallout(
  carLeftRight: string,
  lang: 'fr' | 'en'
): { text: string; severity: 'info' | 'warn' | 'critical' | 'positive' } | null {
  if (lang === 'fr') {
    switch (carLeftRight) {
      case 'carLeft':
        return { text: 'Voiture à gauche', severity: 'warn' };
      case 'carRight':
        return { text: 'Voiture à droite', severity: 'warn' };
      case 'twoCarsLeft':
        return { text: 'Deux voitures à gauche', severity: 'critical' };
      case 'twoCarsRight':
        return { text: 'Deux voitures à droite', severity: 'critical' };
      case 'carLeftRight':
        return { text: 'Trois de front, tiens ta ligne', severity: 'critical' };
      case 'clear':
        return { text: 'C’est clair', severity: 'positive' };
      default:
        return null;
    }
  }

  switch (carLeftRight) {
    case 'carLeft':
      return { text: 'Car left', severity: 'warn' };
    case 'carRight':
      return { text: 'Car right', severity: 'warn' };
    case 'twoCarsLeft':
      return { text: 'Two cars left', severity: 'critical' };
    case 'twoCarsRight':
      return { text: 'Two cars right', severity: 'critical' };
    case 'carLeftRight':
      return { text: 'Three wide, hold your line', severity: 'critical' };
    case 'clear':
      return { text: 'Clear all around', severity: 'positive' };
    default:
      return null;
  }
}
