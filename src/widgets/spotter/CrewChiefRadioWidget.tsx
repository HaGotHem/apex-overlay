import React, { useEffect, useRef, useState } from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import {
  createInitialCrewChiefSnapshot,
  createSeedRadioMessages,
  evaluateCrewChiefMessages,
  type CrewChiefSnapshot,
  type RadioMessage,
} from '../../utils/crewChiefEngine';
import { speakRadio } from '../../utils/voiceEngine';
import type { WidgetProps } from '../types';

const SEVERITY_STYLE: Record<
  RadioMessage['severity'],
  { border: string; badgeBg: string; badgeText: string; label: string }
> = {
  critical: {
    border: 'border-red-500/40 bg-red-500/10',
    badgeBg: 'bg-red-500/25',
    badgeText: 'text-red-300',
    label: 'URGENT',
  },
  warn: {
    border: 'border-amber-400/35 bg-amber-500/10',
    badgeBg: 'bg-amber-500/25',
    badgeText: 'text-amber-300',
    label: 'ALERTE',
  },
  positive: {
    border: 'border-emerald-400/35 bg-emerald-500/10',
    badgeBg: 'bg-emerald-500/25',
    badgeText: 'text-emerald-300',
    label: 'INFO+',
  },
  info: {
    border: 'border-white/10 bg-white/[0.04]',
    badgeBg: 'bg-cyan-500/20',
    badgeText: 'text-cyan-300',
    label: 'RADIO',
  },
};

export const CrewChiefRadioWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const engineerName = String(widgetConfig.settings.engineerName ?? 'Marc · Race Engineer');
  const voiceEnabled =
    widgetConfig.settings.voiceEnabled === true || config.settings.spotterVoiceEnabled;
  const langRaw = String(widgetConfig.settings.language ?? 'inherit');
  const lang: 'fr' | 'en' =
    langRaw === 'fr' || langRaw === 'en' ? langRaw : config.settings.voiceLanguage;
  const maxMessages = Number(widgetConfig.settings.maxMessages ?? 4);
  const showTimestamps = widgetConfig.settings.showTimestamps !== false;

  const snapshotRef = useRef<CrewChiefSnapshot>(createInitialCrewChiefSnapshot());
  const [messages, setMessages] = useState<RadioMessage[]>(() => createSeedRadioMessages(lang));
  const [txActive, setTxActive] = useState(false);

  useEffect(() => {
    const { newMessages, nextSnapshot } = evaluateCrewChiefMessages(
      telemetry,
      lang,
      snapshotRef.current
    );
    snapshotRef.current = nextSnapshot;

    if (newMessages.length > 0) {
      setMessages((prev) => [...prev, ...newMessages].slice(-12));
      setTxActive(true);
      const timer = window.setTimeout(() => setTxActive(false), 2600);

      if (voiceEnabled) {
        const latest = newMessages[newMessages.length - 1];
        speakRadio(latest.text, {
          lang,
          volume: config.settings.voiceVolume,
          priority: latest.sender === 'SPOTTER' ? 'spotter' : 'chief',
          cooldownKey: `chief-${latest.category}`,
          cooldownMs: latest.sender === 'SPOTTER' ? 3500 : 12000,
        });
      }

      return () => window.clearTimeout(timer);
    }
  }, [telemetry, lang, voiceEnabled, config.settings.voiceVolume]);

  const visible = [...messages].reverse().slice(0, maxMessages);

  const autoHeight = Boolean(widgetConfig.autoFitHeight);

  return (
    <OverlayCard
      title={`Radio · ${engineerName}`}
      autoHeight={autoHeight}
      alertColor={txActive ? '#22c55e' : undefined}
      badge={
        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          {voiceEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-slate-500" />
          )}
          <span
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
              txActive ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-slate-400'
            }`}
          >
            <Radio className={`w-3 h-3 ${txActive ? 'animate-pulse-fast' : ''}`} />
            {txActive ? 'TX' : 'CH 1'}
          </span>
        </div>
      }
    >
      <div className="h-full flex flex-col gap-2">
        {/* Audio Equalizer Strip */}
        <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-white/[0.03] border border-white/5 shrink-0">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
            {txActive ? 'Transmission en cours...' : 'Canal ingénieur actif'}
          </span>
          <div className="flex items-end gap-0.5 h-3.5">
            {[45, 85, 60, 100, 70, 90, 50, 75].map((hPct, i) => (
              <span
                key={i}
                className={`w-1 rounded-full transition-all duration-150 ${
                  txActive ? 'bg-emerald-400 animate-pulse-fast' : 'bg-slate-600'
                }`}
                style={{ height: txActive ? `${hPct}%` : '28%' }}
              />
            ))}
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5">
          {visible.map((m) => {
            const st = SEVERITY_STYLE[m.severity];
            const d = new Date(m.timestamp);
            const hhmmss = `${String(d.getMinutes()).padStart(2, '0')}:${String(
              d.getSeconds()
            ).padStart(2, '0')}`;
            return (
              <div
                key={m.id}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${st.border}`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${st.badgeBg} ${st.badgeText}`}
                  >
                    {m.sender} · {st.label}
                  </span>
                  {showTimestamps && (
                    <span className="text-[9px] font-mono text-slate-500">{hhmmss}</span>
                  )}
                </div>
                <div className="text-slate-100 font-medium">{m.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </OverlayCard>
  );
};
