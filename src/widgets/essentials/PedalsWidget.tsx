import React, { useEffect, useRef, useState } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { normalizeWheelStyle, SteeringWheelSvg } from '../shared/overlayPrimitives';
import type { WidgetProps } from '../types';

const PEAK_HOLD_MS = 1200;

export const PedalsWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const showClutch = s.showClutch !== false;
  const showSteering = s.showSteering !== false;
  const wheelStyle = normalizeWheelStyle(s.wheelStyle, 'formula');
  const showPercentages = s.showPercentages !== false;
  const showAbsTcBadges = s.showAbsTcBadges !== false;
  const showPeakHold = s.showPeakHold !== false;
  const brakeTargetPct = Math.max(0, Math.min(100, Number(s.brakeTargetPct ?? 80)));
  const barStyleSetting = String(s.barStyle ?? 'auto');
  const steerDeg = Math.round((p.steeringRad * 180) / Math.PI);
  const rpmRatio =
    p.redlineRpm > 0 ? Math.min(1, Math.max(0, p.rpm / p.redlineRpm)) : 0.5;

  const brakePct = Math.round(p.brake * 100);
  const throttlePct = Math.round(p.throttle * 100);
  const clutchPct = Math.round(p.clutch * 100);

  const peaksRef = useRef({
    brake: { val: 0, ts: 0 },
    throttle: { val: 0, ts: 0 },
  });
  const [peaks, setPeaks] = useState({ brake: 0, throttle: 0 });

  useEffect(() => {
    if (!showPeakHold) return;
    const now = performance.now();
    const cur = peaksRef.current;

    if (brakePct >= cur.brake.val || now - cur.brake.ts > PEAK_HOLD_MS) {
      cur.brake = { val: brakePct, ts: now };
    }
    if (throttlePct >= cur.throttle.val || now - cur.throttle.ts > PEAK_HOLD_MS) {
      cur.throttle = { val: throttlePct, ts: now };
    }

    if (cur.brake.val !== peaks.brake || cur.throttle.val !== peaks.throttle) {
      setPeaks({ brake: cur.brake.val, throttle: cur.throttle.val });
    }
  }, [brakePct, throttlePct, showPeakHold, peaks.brake, peaks.throttle]);

  const effectiveBarStyle =
    barStyleSetting === 'auto'
      ? theme.surfaceStyle === 'raised-glass'
        ? 'glossy'
        : theme.id === 'lumina-broadcast'
        ? 'hatched'
        : 'solid'
      : barStyleSetting;

  const isLight = theme.mode === 'light';
  const wellBg = isLight ? 'rgba(15,23,42,0.1)' : 'rgba(0,0,0,0.45)';
  const pillBg = isLight ? 'rgba(255,255,255,0.74)' : 'rgba(0,0,0,0.55)';

  const renderGauge = (
    key: string,
    label: string,
    pct: number,
    fillColor: string,
    labelColor: string,
    opts?: { peakPct?: number; targetPct?: number }
  ) => {
    const fillEffect =
      effectiveBarStyle === 'glossy'
        ? 'ov-gloss-bar'
        : effectiveBarStyle === 'hatched'
        ? 'ov-hatched-bar'
        : '';

    const segs = 12;
    const activeSegs = Math.round((pct / 100) * segs);
    const peakPct = opts?.peakPct ?? 0;
    const targetPct = opts?.targetPct ?? 0;

    return (
      <div
        key={key}
        className="relative flex-1 min-w-0 h-full rounded-[5px] overflow-hidden flex items-end ov-recessed"
        style={{ backgroundColor: wellBg }}
      >
        {effectiveBarStyle === 'segmented' ? (
          <div className="w-full h-full flex flex-col-reverse gap-[2px] p-[2px]">
            {Array.from({ length: segs }).map((_, idx) => (
              <div
                key={idx}
                className="w-full flex-1 rounded-[2px] transition-colors"
                style={{
                  backgroundColor:
                    idx < activeSegs
                      ? fillColor
                      : isLight
                      ? 'rgba(15,23,42,0.12)'
                      : 'rgba(255,255,255,0.09)',
                }}
              />
            ))}
          </div>
        ) : (
          <div
            className={`w-full transition-all duration-75 ${fillEffect}`}
            style={{ height: `${pct}%`, backgroundColor: fillColor }}
          />
        )}

        {/* Brake Target Reference Line */}
        {targetPct > 0 && (
          <div
            className="absolute inset-x-0 pointer-events-none z-10 border-t border-dashed"
            style={{
              bottom: `${targetPct}%`,
              borderColor: isLight ? 'rgba(15,23,42,0.55)' : 'rgba(255,255,255,0.55)',
            }}
          />
        )}

        {/* Peak Hold Marker */}
        {showPeakHold && peakPct > pct + 2 && peakPct >= 5 && (
          <div
            className="absolute inset-x-0 h-[2px] pointer-events-none z-10"
            style={{
              bottom: `min(calc(100% - 2px), ${peakPct}%)`,
              backgroundColor: '#ffffff',
              boxShadow: `0 0 6px ${fillColor}`,
            }}
          />
        )}

        {showPercentages && (
          <span
            className="absolute top-1 left-1/2 -translate-x-1/2 px-1 py-[1px] rounded text-[10px] leading-none font-bold pointer-events-none select-none z-10"
            style={{
              color: isLight ? '#0f172a' : '#f8fafc',
              backgroundColor: pillBg,
            }}
          >
            {pct}
          </span>
        )}

        <span
          className="absolute bottom-1 left-1/2 -translate-x-1/2 px-1 py-[1px] rounded text-[10px] leading-none font-black pointer-events-none select-none z-10"
          style={{
            color: labelColor,
            backgroundColor: pillBg,
          }}
        >
          {label}
        </span>
      </div>
    );
  };

  return (
    <OverlayCard
      title="Pedals"
      noPadding
      badge={
        showAbsTcBadges ? (
          <div className="flex gap-1">
            {p.absActive && (
              <span
                className={`px-1 rounded text-[9px] font-black text-black ${
                  theme.lowPerformanceMode ? '' : 'animate-pulse-fast'
                }`}
                style={{ backgroundColor: theme.palette.warn }}
              >
                ABS
              </span>
            )}
            {p.tcActive && (
              <span
                className={`px-1 rounded text-[9px] font-black text-black ${
                  theme.lowPerformanceMode ? '' : 'animate-pulse-fast'
                }`}
                style={{ backgroundColor: theme.palette.clutch }}
              >
                TC
              </span>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="w-full h-full flex items-stretch gap-1.5 p-1 ov-num">
        <div className="flex-1 min-w-0 h-full flex items-stretch gap-1">
          {showClutch &&
            renderGauge('clutch', 'C', clutchPct, theme.palette.clutch, theme.palette.clutch)}

          {renderGauge(
            'brake',
            'B',
            brakePct,
            p.absActive ? theme.palette.warn : theme.palette.brake,
            theme.palette.brake,
            { peakPct: peaks.brake, targetPct: brakeTargetPct }
          )}

          {renderGauge(
            'throttle',
            'T',
            throttlePct,
            theme.palette.throttle,
            theme.palette.throttle,
            { peakPct: peaks.throttle }
          )}
        </div>

        {showSteering && (
          <div
            className="shrink-0 h-full flex flex-col items-center justify-center gap-0.5 px-0.5"
            style={{ width: 'clamp(54px, 34%, 96px)' }}
          >
            <SteeringWheelSvg
              angleDeg={steerDeg}
              style={wheelStyle}
              accentColor={theme.accentColor}
              rpmRatio={rpmRatio}
              size="100%"
              className="max-h-[calc(100%-14px)] aspect-square"
            />
            <span
              className={`text-[10px] leading-none font-bold ${
                isLight ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              {steerDeg}°
            </span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
