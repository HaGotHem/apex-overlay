import React, { useEffect, useRef } from 'react';
import { CloudRain, Sun, TrendingDown, TrendingUp } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba } from '../../registry/themes';
import { formatTemp } from '../../utils/format';
import { speakRadio } from '../../utils/voiceEngine';
import type { WidgetProps } from '../types';

const WETNESS_SCORE: Record<string, number> = {
  Unknown: 0,
  Dry: 0,
  'Mostly Dry': 14,
  'Very Lightly Wet': 30,
  'Lightly Wet': 48,
  'Moderately Wet': 68,
  'Very Wet': 85,
  'Extremely Wet': 100,
};

interface WeatherPoint {
  t: number;
  wetPct: number;
  rainPct: number;
}

export const RainRadarWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const w = telemetry.weather;
  const s = widgetConfig.settings;
  const units = config.settings.units;

  const showRadarSweep = s.showRadarSweep !== false;
  const showTrendGraph = s.showTrendGraph !== false;
  const voiceAlertOnCrossover = s.voiceAlertOnCrossover !== false;
  const wetCrossoverPct = Number(s.wetCrossoverPct ?? 35);

  const historyRef = useRef<WeatherPoint[]>([]);
  const lastAdviceRef = useRef<'SLICKS' | 'CROSSOVER' | 'WETS' | null>(null);
  const lastPushRef = useRef<number>(0);

  const wetScore = Math.max(
    WETNESS_SCORE[w.trackWetness] ?? 0,
    Math.round(w.precipitationPct * 0.85)
  );

  const now = Date.now();
  if (now - lastPushRef.current > 2000 || historyRef.current.length === 0) {
    lastPushRef.current = now;
    const arr = historyRef.current;
    arr.push({ t: now, wetPct: wetScore, rainPct: w.precipitationPct });
    if (arr.length > 40) arr.shift();
  }

  const samples = historyRef.current;
  const deltaWet =
    samples.length >= 4
      ? samples[samples.length - 1].wetPct - samples[Math.max(0, samples.length - 6)].wetPct
      : 0;

  const trendLabel =
    deltaWet > 3 ? 'Humidification' : deltaWet < -3 ? 'Séchage piste' : 'Stable';

  const advice: 'SLICKS' | 'CROSSOVER' | 'WETS' =
    wetScore >= wetCrossoverPct + 12
      ? 'WETS'
      : wetScore >= wetCrossoverPct - 8 || (w.precipitationPct >= 25 && deltaWet > 2)
      ? 'CROSSOVER'
      : 'SLICKS';

  useEffect(() => {
    if (!voiceAlertOnCrossover || !config.settings.spotterVoiceEnabled) return;
    if (lastAdviceRef.current && lastAdviceRef.current !== advice) {
      const msg =
        advice === 'WETS'
          ? 'Piste trempée, fenêtre pneus pluie ouverte'
          : advice === 'CROSSOVER'
          ? 'Attention humidité piste en transition slicks vers pluie'
          : 'Piste sèche, fenêtre pneus slicks optimale';
      speakRadio(msg, {
        lang: config.settings.voiceLanguage,
        volume: config.settings.voiceVolume,
        priority: 'chief',
        cooldownKey: `rain-advice-${advice}`,
        cooldownMs: 30000,
      });
    }
    lastAdviceRef.current = advice;
  }, [
    advice,
    voiceAlertOnCrossover,
    config.settings.spotterVoiceEnabled,
    config.settings.voiceLanguage,
    config.settings.voiceVolume,
  ]);

  const adviceColor =
    advice === 'WETS' ? '#38bdf8' : advice === 'CROSSOVER' ? '#f59e0b' : '#22c55e';

  // Build trend sparkline path
  const sparkPath = (() => {
    if (samples.length < 2) {
      const y = 38 - (wetScore / 100) * 34;
      return `M 0 ${y.toFixed(1)} L 120 ${y.toFixed(1)}`;
    }
    return samples
      .map((pt, idx) => {
        const x = (idx / Math.max(1, samples.length - 1)) * 120;
        const y = 38 - (pt.wetPct / 100) * 34;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const crossoverY = 38 - (wetCrossoverPct / 100) * 34;

  return (
    <OverlayCard
      title="Rain Radar & Wet Strategy"
      alertColor={advice === 'WETS' ? '#38bdf8' : advice === 'CROSSOVER' ? '#f59e0b' : undefined}
      badge={
        <span
          className="px-1.5 py-[1.5px] rounded text-[9px] font-black tracking-wider uppercase"
          style={{
            backgroundColor: hexToRgba(adviceColor, 0.2),
            color: adviceColor,
          }}
        >
          {advice === 'WETS' ? 'PNEUS WETS' : advice === 'CROSSOVER' ? 'FENÊTRE MIXTE' : 'SLICKS'}
        </span>
      }
      footer={
        <div className="w-full flex items-center justify-between text-[9.5px] font-mono text-slate-400">
          <span>
            Piste {formatTemp(w.trackTempC, units)} · Air {formatTemp(w.airTempC, units)}
          </span>
          <span className="flex items-center gap-1" style={{ color: adviceColor }}>
            {deltaWet > 2 ? (
              <TrendingUp className="w-3 h-3" />
            ) : deltaWet < -2 ? (
              <TrendingDown className="w-3 h-3" />
            ) : null}
            {trendLabel}
          </span>
        </div>
      }
    >
      <div className="w-full h-full flex items-center gap-2.5 ov-num">
        {showRadarSweep && (
          <div className="relative w-24 h-24 shrink-0 rounded-full bg-slate-950/90 border border-sky-500/30 overflow-hidden flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="1" />
              <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="1" />
              <circle cx="50" cy="50" r="12" fill="none" stroke="rgba(56,189,248,0.2)" strokeWidth="1" />
              <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(56,189,248,0.12)" strokeWidth="0.8" />
              <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(56,189,248,0.12)" strokeWidth="0.8" />

              {/* Rain cells scaled by live precipitation & wetness */}
              {w.precipitationPct > 4 || wetScore > 12 ? (
                <>
                  <circle
                    cx="36"
                    cy="38"
                    r={Math.min(26, 8 + w.precipitationPct * 0.25)}
                    fill="rgba(56,189,248,0.28)"
                  />
                  <circle
                    cx="58"
                    cy="52"
                    r={Math.min(22, 6 + wetScore * 0.22)}
                    fill="rgba(14,165,233,0.36)"
                  />
                  {w.precipitationPct > 40 && (
                    <circle
                      cx="54"
                      cy="48"
                      r={Math.min(14, 4 + w.precipitationPct * 0.14)}
                      fill="rgba(250,204,21,0.45)"
                    />
                  )}
                </>
              ) : null}

              {/* Wind direction indicator */}
              <g transform={`rotate(${Math.round((w.windDirRad * 180) / Math.PI)} 50 50)`}>
                <line x1="50" y1="50" x2="50" y2="12" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
                <polygon points="50,8 46.5,15 53.5,15" fill="#38bdf8" />
              </g>
              <circle cx="50" cy="50" r="3" fill={theme.accentColor} />
            </svg>
            <div className="absolute bottom-1 inset-x-0 text-center text-[8px] font-mono text-sky-300 font-bold">
              {w.precipitationPct}% PLUIE
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded bg-white/[0.04] px-2 py-1">
              <div className="text-[8px] uppercase text-slate-400">État piste</div>
              <div className="text-[11px] font-bold text-sky-300 truncate">{w.trackWetness}</div>
            </div>
            <div className="rounded bg-white/[0.04] px-2 py-1">
              <div className="text-[8px] uppercase text-slate-400">Eau / Pluie</div>
              <div className="text-[11px] font-bold text-white flex items-center gap-1">
                {wetScore > 15 ? (
                  <CloudRain className="w-3 h-3 text-sky-400 shrink-0" />
                ) : (
                  <Sun className="w-3 h-3 text-amber-400 shrink-0" />
                )}
                {wetScore}% · {w.precipitationPct}%
              </div>
            </div>
          </div>

          {showTrendGraph && (
            <div className="flex-1 min-h-[42px] rounded bg-black/40 border border-white/5 px-1.5 py-1 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[8px] uppercase text-slate-400">
                <span>Tendance humidité</span>
                <span>Seuil Wets {wetCrossoverPct}%</span>
              </div>
              <svg viewBox="0 0 120 40" preserveAspectRatio="none" className="w-full flex-1">
                <line
                  x1="0"
                  y1={crossoverY}
                  x2="120"
                  y2={crossoverY}
                  stroke="#f59e0b"
                  strokeOpacity="0.6"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <path d={sparkPath} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>
      </div>
    </OverlayCard>
  );
};
