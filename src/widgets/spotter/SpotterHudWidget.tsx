import React, { useEffect, useRef } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import { getSpotterCallout, speakRadio } from '../../utils/voiceEngine';
import type { WidgetProps } from '../types';

export const SpotterHudWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const voiceEnabled =
    widgetConfig.settings.voiceEnabled === true || config.settings.spotterVoiceEnabled;
  const langRaw = String(widgetConfig.settings.language ?? 'inherit');
  const lang: 'fr' | 'en' =
    langRaw === 'fr' || langRaw === 'en' ? langRaw : config.settings.voiceLanguage;
  const showDistances = widgetConfig.settings.showDistances !== false;
  const hideWhenClear = widgetConfig.settings.hideWhenClear === true;

  const clr = telemetry.player.carLeftRight;
  const cars = telemetry.radarCars;
  const prevClrRef = useRef<string>(clr);

  useEffect(() => {
    if (clr !== prevClrRef.current) {
      if (voiceEnabled && clr !== 'off') {
        if (!(clr === 'clear' && prevClrRef.current === 'off')) {
          const call = getSpotterCallout(clr, lang);
          if (call) {
            speakRadio(call.text, {
              lang,
              volume: config.settings.voiceVolume,
              priority: 'spotter',
              cooldownKey: `spotter-${clr}`,
              cooldownMs: 3200,
            });
          }
        }
      }
      prevClrRef.current = clr;
    }
  }, [clr, voiceEnabled, lang, config.settings.voiceVolume]);

  const leftActive = clr === 'carLeft' || clr === 'twoCarsLeft' || clr === 'carLeftRight';
  const rightActive = clr === 'carRight' || clr === 'twoCarsRight' || clr === 'carLeftRight';
  const twoLeft = clr === 'twoCarsLeft';
  const twoRight = clr === 'twoCarsRight';

  // Proximity blind-spot quadrants from radarCars
  const frontLeft = cars.some((c) => c.x < -0.7 && c.y >= 1.5 && c.y <= 9);
  const frontRight = cars.some((c) => c.x > 0.7 && c.y >= 1.5 && c.y <= 9);
  const rearLeft = cars.some((c) => c.x < -0.7 && c.y <= -1.5 && c.y >= -9);
  const rearRight = cars.some((c) => c.x > 0.7 && c.y <= -1.5 && c.y >= -9);

  const aheadCars = cars.filter((c) => c.y > 0.5).sort((a, b) => a.y - b.y);
  const behindCars = cars.filter((c) => c.y < -0.5).sort((a, b) => b.y - a.y);
  const nearestAheadM = aheadCars[0]?.y;
  const nearestBehindM = behindCars[0] ? Math.abs(behindCars[0].y) : undefined;

  const isClear = clr === 'clear' || clr === 'off';
  if (hideWhenClear && isClear && cars.length === 0) {
    return null;
  }

  const callout = getSpotterCallout(clr, lang) ?? {
    text: lang === 'fr' ? 'C’est clair' : 'Clear',
    severity: 'positive' as const,
  };

  const statusColor =
    callout.severity === 'critical'
      ? '#ef4444'
      : callout.severity === 'warn'
      ? '#f59e0b'
      : '#22c55e';

  return (
    <OverlayCard
      title="Spotter 360° HUD"
      alertColor={!isClear ? statusColor : undefined}
      badge={
        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          {voiceEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-slate-500" />
          )}
          <span
            className="px-1.5 py-0.5 rounded font-bold uppercase"
            style={{
              backgroundColor: `${statusColor}26`,
              color: statusColor,
            }}
          >
            {isClear ? 'CLEAR' : clr.toUpperCase()}
          </span>
        </div>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        {/* Central 360 vehicle schematic */}
        <div className="flex-1 min-h-0 flex items-center justify-center relative">
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-[145px]">
            {/* Blind spot corner wedges */}
            <path
              d="M 52 16 L 68 34 L 46 42 L 34 26 Z"
              fill={frontLeft ? '#f59e0b' : 'rgba(255,255,255,0.06)'}
              opacity={frontLeft ? 0.9 : 1}
            />
            <path
              d="M 128 16 L 112 34 L 134 42 L 146 26 Z"
              fill={frontRight ? '#f59e0b' : 'rgba(255,255,255,0.06)'}
              opacity={frontRight ? 0.9 : 1}
            />
            <path
              d="M 52 104 L 68 86 L 46 78 L 34 94 Z"
              fill={rearLeft ? '#f59e0b' : 'rgba(255,255,255,0.06)'}
              opacity={rearLeft ? 0.9 : 1}
            />
            <path
              d="M 128 104 L 112 86 L 134 78 L 146 94 Z"
              fill={rearRight ? '#f59e0b' : 'rgba(255,255,255,0.06)'}
              opacity={rearRight ? 0.9 : 1}
            />

            {/* Left side bar */}
            <rect
              x="22"
              y="32"
              width="14"
              height="56"
              rx="7"
              fill={leftActive ? (twoLeft ? '#ef4444' : '#f59e0b') : 'rgba(255,255,255,0.08)'}
            />
            {/* Right side bar */}
            <rect
              x="144"
              y="32"
              width="14"
              height="56"
              rx="7"
              fill={rightActive ? (twoRight ? '#ef4444' : '#f59e0b') : 'rgba(255,255,255,0.08)'}
            />

            {/* Ahead & Behind proximity chevrons */}
            <polygon
              points="90,6 76,18 104,18"
              fill={nearestAheadM !== undefined && nearestAheadM < 8 ? '#f59e0b' : 'rgba(255,255,255,0.1)'}
            />
            <polygon
              points="90,114 76,102 104,102"
              fill={nearestBehindM !== undefined && nearestBehindM < 8 ? '#ef4444' : 'rgba(255,255,255,0.1)'}
            />

            {/* Player racecar silhouette */}
            <rect
              x="74"
              y="28"
              width="32"
              height="64"
              rx="8"
              fill="rgba(0, 212, 255, 0.2)"
              stroke="#00d4ff"
              strokeWidth="2"
            />
            <rect x="80" y="42" width="20" height="22" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
            <text x="90" y="81" textAnchor="middle" fontSize="9" fontWeight="800" fill="#e2e8f0" fontFamily="monospace">
              #{telemetry.player.carNumber}
            </text>
          </svg>
        </div>

        {/* Callout Banner */}
        <div
          className="rounded-lg px-3 py-1.5 text-center font-black text-xs uppercase tracking-wider border"
          style={{
            backgroundColor: `${statusColor}22`,
            borderColor: `${statusColor}66`,
            color: statusColor,
          }}
        >
          {callout.text}
        </div>

        {showDistances && (
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>
              AV: {nearestAheadM !== undefined ? `${nearestAheadM.toFixed(1)}m` : '--'}
            </span>
            <span>PROCHES: {cars.length}</span>
            <span>
              AR: {nearestBehindM !== undefined ? `${nearestBehindM.toFixed(1)}m` : '--'}
            </span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
