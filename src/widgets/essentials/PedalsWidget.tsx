import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { SteeringWheelSvg } from '../shared/overlayPrimitives';
import type { WidgetProps } from '../types';

export const PedalsWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const showClutch = s.showClutch !== false;
  const showSteering = s.showSteering !== false;
  const wheelStyle = (String(s.wheelStyle ?? 'formula') === 'gt' ? 'gt' : 'formula') as
    | 'gt'
    | 'formula';
  const showPercentages = s.showPercentages !== false;
  const showAbsTcBadges = s.showAbsTcBadges !== false;
  const barStyleSetting = String(s.barStyle ?? 'auto');
  const steerDeg = Math.round((p.steeringRad * 180) / Math.PI);
  const rpmRatio =
    p.redlineRpm > 0 ? Math.min(1, Math.max(0, p.rpm / p.redlineRpm)) : 0.5;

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

  const renderBar = (pct: number, fillColor: string) => {
    if (effectiveBarStyle === 'segmented') {
      const segs = 10;
      const activeSegs = Math.round((pct / 100) * segs);
      return (
        <div className="w-full flex-1 flex flex-col-reverse gap-[2px]">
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
      );
    }

    const fillEffect =
      effectiveBarStyle === 'glossy'
        ? 'ov-gloss-bar'
        : effectiveBarStyle === 'hatched'
        ? 'ov-hatched-bar'
        : '';

    return (
      <div
        className="w-full flex-1 rounded-[5px] overflow-hidden flex items-end ov-recessed"
        style={{ backgroundColor: wellBg }}
      >
        <div
          className={`w-full transition-all duration-75 ${fillEffect}`}
          style={{ height: `${pct}%`, backgroundColor: fillColor }}
        />
      </div>
    );
  };

  return (
    <OverlayCard
      title="Pedals"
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
      <div className="h-full flex items-center justify-between gap-2.5 ov-num">
        <div className="flex-1 h-full flex items-end justify-center gap-2">
          {showClutch && (
            <div className="flex flex-col items-center h-full justify-end gap-1 w-6">
              {showPercentages && (
                <span className="text-[9px] font-semibold text-slate-400">
                  {Math.round(p.clutch * 100)}
                </span>
              )}
              {renderBar(Math.round(p.clutch * 100), theme.palette.clutch)}
              <span className="text-[9px] font-extrabold" style={{ color: theme.palette.clutch }}>
                C
              </span>
            </div>
          )}

          <div className="flex flex-col items-center h-full justify-end gap-1 w-7">
            {showPercentages && (
              <span className="text-[9px] font-semibold">
                {Math.round(p.brake * 100)}
              </span>
            )}
            {renderBar(
              Math.round(p.brake * 100),
              p.absActive ? theme.palette.warn : theme.palette.brake
            )}
            <span className="text-[9px] font-extrabold" style={{ color: theme.palette.brake }}>
              B
            </span>
          </div>

          <div className="flex flex-col items-center h-full justify-end gap-1 w-7">
            {showPercentages && (
              <span className="text-[9px] font-semibold">
                {Math.round(p.throttle * 100)}
              </span>
            )}
            {renderBar(Math.round(p.throttle * 100), theme.palette.throttle)}
            <span className="text-[9px] font-extrabold" style={{ color: theme.palette.throttle }}>
              T
            </span>
          </div>
        </div>

        {showSteering && (
          <div className="flex flex-col items-center justify-center gap-1 pr-0.5">
            <SteeringWheelSvg
              angleDeg={steerDeg}
              style={wheelStyle}
              accentColor={theme.accentColor}
              rpmRatio={rpmRatio}
              size={58}
            />
            <span className="text-[10px] font-bold text-slate-300">{steerDeg}°</span>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
