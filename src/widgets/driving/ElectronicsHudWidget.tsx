import React, { useEffect, useRef, useState } from 'react';
import { Sliders } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba } from '../../registry/themes';
import type { WidgetProps } from '../types';

interface ChangeEvent {
  label: string;
  short: string;
  valueText: string;
  deltaDir: 'up' | 'down' | 'same';
  color: string;
  triggeredAt: number;
}

export const ElectronicsHudWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const durationMs = Math.max(1000, Math.round(Number(s.displayDurationSec ?? 2.5) * 1000));
  const alwaysVisible = s.alwaysVisible === true;
  const showDeltaArrow = s.showDeltaArrow !== false;
  const showProgressBar = s.showProgressBar !== false;
  const unlocked = !config.settings.locked;

  const prevRef = useRef<{
    brakeBias: number;
    tcLevel: number;
    tc2Level: number;
    absLevel: number;
    engineMap: number;
  } | null>(null);

  const [activeEvent, setActiveEvent] = useState<ChangeEvent | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const cur = {
      brakeBias: Number(p.brakeBias.toFixed(1)),
      tcLevel: p.tcLevel,
      tc2Level: p.tc2Level,
      absLevel: p.absLevel,
      engineMap: p.engineMap,
    };
    const prev = prevRef.current;
    prevRef.current = cur;
    if (!prev) return;

    const now = Date.now();
    if (Math.abs(cur.brakeBias - prev.brakeBias) >= 0.05) {
      setActiveEvent({
        label: 'BRAKE BIAS',
        short: 'BB',
        valueText: `${cur.brakeBias.toFixed(1)}%`,
        deltaDir: cur.brakeBias > prev.brakeBias ? 'up' : 'down',
        color: '#ef4444',
        triggeredAt: now,
      });
      setNowMs(now);
    } else if (cur.tcLevel !== prev.tcLevel) {
      setActiveEvent({
        label: 'TRACTION CONTROL',
        short: 'TC',
        valueText: `${cur.tcLevel}`,
        deltaDir: cur.tcLevel > prev.tcLevel ? 'up' : 'down',
        color: '#38bdf8',
        triggeredAt: now,
      });
      setNowMs(now);
    } else if (cur.tc2Level !== prev.tc2Level) {
      setActiveEvent({
        label: 'TC CUT / SLIP',
        short: 'TC2',
        valueText: `${cur.tc2Level}`,
        deltaDir: cur.tc2Level > prev.tc2Level ? 'up' : 'down',
        color: '#22d3ee',
        triggeredAt: now,
      });
      setNowMs(now);
    } else if (cur.absLevel !== prev.absLevel) {
      setActiveEvent({
        label: 'ABS LEVEL',
        short: 'ABS',
        valueText: `${cur.absLevel}`,
        deltaDir: cur.absLevel > prev.absLevel ? 'up' : 'down',
        color: '#facc15',
        triggeredAt: now,
      });
      setNowMs(now);
    } else if (cur.engineMap !== prev.engineMap) {
      setActiveEvent({
        label: 'ENGINE MAP',
        short: 'MAP',
        valueText: `M${cur.engineMap}`,
        deltaDir: cur.engineMap > prev.engineMap ? 'up' : 'down',
        color: '#22c55e',
        triggeredAt: now,
      });
      setNowMs(now);
    }
  }, [p.brakeBias, p.tcLevel, p.tc2Level, p.absLevel, p.engineMap]);

  useEffect(() => {
    if (!activeEvent) return;
    const timer = window.setInterval(() => {
      const n = Date.now();
      setNowMs(n);
      if (n - activeEvent.triggeredAt > durationMs + 150) {
        window.clearInterval(timer);
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [activeEvent, durationMs]);

  const elapsed = activeEvent ? nowMs - activeEvent.triggeredAt : Infinity;
  const isPopActive = activeEvent !== null && elapsed < durationMs;
  const remainingPct = isPopActive ? Math.max(0, 100 - (elapsed / durationMs) * 100) : 0;

  const isPreview = config.settings.mode === 'demo' || unlocked || alwaysVisible;
  const visible = isPopActive || isPreview;

  const display: ChangeEvent =
    isPopActive && activeEvent
      ? activeEvent
      : {
          label: 'BRAKE BIAS',
          short: 'BB',
          valueText: `${p.brakeBias.toFixed(1)}%`,
          deltaDir: 'same',
          color: theme.accentColor,
          triggeredAt: nowMs,
        };

  return (
    <div
      className="w-full h-full transition-all duration-200"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.95)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <OverlayCard noPadding accentColor={display.color} topStripeColor={display.color}>
        <div className="w-full h-full flex flex-col justify-between px-3 py-2 ov-num">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-7 h-7 rounded-md flex items-center justify-center font-black text-[11px] shrink-0"
                style={{
                  backgroundColor: hexToRgba(display.color, 0.22),
                  color: display.color,
                  border: `1px solid ${hexToRgba(display.color, 0.45)}`,
                }}
              >
                {display.short}
              </span>
              <div className="min-w-0">
                <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400 truncate flex items-center gap-1">
                  <Sliders className="w-2.5 h-2.5" />
                  {display.label}
                </div>
                <div className="text-[10px] text-slate-500 font-mono truncate">
                  TC {p.tcLevel} · ABS {p.absLevel} · MAP {p.engineMap}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {showDeltaArrow && display.deltaDir !== 'same' && (
                <span
                  className="text-xs font-black"
                  style={{
                    color: display.deltaDir === 'up' ? '#22c55e' : '#f59e0b',
                  }}
                >
                  {display.deltaDir === 'up' ? '▲' : '▼'}
                </span>
              )}
              <span className="text-2xl font-black tracking-tight text-white">
                {display.valueText}
              </span>
            </div>
          </div>

          {showProgressBar && (
            <div className="w-full h-[3px] rounded-full bg-white/10 overflow-hidden mt-1">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: isPopActive ? `${remainingPct}%` : '100%',
                  backgroundColor: display.color,
                  opacity: isPopActive ? 1 : 0.35,
                }}
              />
            </div>
          )}
        </div>
      </OverlayCard>
    </div>
  );
};
