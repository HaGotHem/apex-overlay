import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const CarAlongsideWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const showArrows = s.showArrows !== false;
  const hideWhenClear = s.hideWhenClear === true;
  const pulseOn3Wide = s.pulseOn3Wide !== false;

  const clr = telemetry.player.carLeftRight;
  const active = clr !== 'clear' && clr !== 'off';

  if (hideWhenClear && !active) {
    return null;
  }

  const info = (() => {
    switch (clr) {
      case 'carLeft':
        return { text: 'CAR LEFT', bg: 'rgba(245, 158, 11, 0.92)', fg: '#090d16', left: true, right: false };
      case 'twoCarsLeft':
        return { text: '2 CARS LEFT', bg: 'rgba(239, 68, 68, 0.95)', fg: '#ffffff', left: true, right: false };
      case 'carRight':
        return { text: 'CAR RIGHT', bg: 'rgba(245, 158, 11, 0.92)', fg: '#090d16', left: false, right: true };
      case 'twoCarsRight':
        return { text: '2 CARS RIGHT', bg: 'rgba(239, 68, 68, 0.95)', fg: '#ffffff', left: false, right: true };
      case 'carLeftRight':
        return { text: '3-WIDE · HOLD LINE', bg: 'rgba(239, 68, 68, 0.96)', fg: '#ffffff', left: true, right: true };
      default:
        return {
          text: 'CLEAR ALL AROUND',
          bg: `rgba(${theme.bgRgb}, ${theme.effectiveOpacity})`,
          fg: theme.mode === 'light' ? '#334155' : '#94a3b8',
          left: false,
          right: false,
        };
    }
  })();

  const shouldPulse = clr === 'carLeftRight' && pulseOn3Wide;

  return (
    <div
      data-theme-mode={theme.mode}
      className={`w-full h-full border flex items-center justify-between px-4 font-black tracking-wider transition-all duration-100 ${
        active ? 'border-white/50 shadow-2xl' : ''
      } ${shouldPulse ? 'animate-pulse-fast' : ''}`}
      style={{
        backgroundColor: info.bg,
        color: info.fg,
        borderColor: active ? undefined : theme.borderColor,
        borderRadius: `${theme.borderRadius}px`,
        fontSize: `${theme.fontScale * 100}%`,
      }}
    >
      {showArrows ? (
        <ChevronLeft className={`w-7 h-7 ${info.left ? 'opacity-100 animate-pulse-fast' : 'opacity-15'}`} />
      ) : (
        <span />
      )}
      <span className="text-base uppercase">{info.text}</span>
      {showArrows ? (
        <ChevronRight className={`w-7 h-7 ${info.right ? 'opacity-100 animate-pulse-fast' : 'opacity-15'}`} />
      ) : (
        <span />
      )}
    </div>
  );
};
