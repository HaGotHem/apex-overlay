import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WidgetProps } from '../types';

export const CarAlongsideWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const clr = telemetry.player.carLeftRight;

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
        return { text: 'CLEAR ALL AROUND', bg: `rgba(10, 13, 20, ${widgetConfig.opacity * 0.7})`, fg: '#64748b', left: false, right: false };
    }
  })();

  const active = clr !== 'clear' && clr !== 'off';

  return (
    <div
      className={`w-full h-full rounded-xl border flex items-center justify-between px-4 font-black tracking-wider transition-all duration-100 ${
        active ? 'border-white/50 shadow-2xl' : 'border-white/10'
      }`}
      style={{ backgroundColor: info.bg, color: info.fg }}
    >
      <ChevronLeft className={`w-7 h-7 ${info.left ? 'opacity-100 animate-pulse-fast' : 'opacity-15'}`} />
      <span className="text-base uppercase">{info.text}</span>
      <ChevronRight className={`w-7 h-7 ${info.right ? 'opacity-100 animate-pulse-fast' : 'opacity-15'}`} />
    </div>
  );
};
