import React from 'react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const MarshalPanelWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const showMatrixDots = s.showMatrixDots !== false;
  const showFooterLabel = s.showFooterLabel !== false;
  const brightness = Number(s.brightness ?? 1.0);

  const flag = telemetry.session.activeFlag;
  const colorMap: Record<string, string> = {
    green: '#22c55e',
    yellow: '#facc15',
    yellowWaving: '#facc15',
    caution: '#facc15',
    blue: '#3b82f6',
    red: '#ef4444',
    white: '#f8fafc',
    black: '#ef4444',
    repair: '#f97316',
  };
  const ledColor = colorMap[flag] ?? '#22c55e';
  const labelMap: Record<string, string> = {
    green: 'GRN',
    yellow: 'YEL',
    yellowWaving: 'SC',
    caution: 'FCY',
    blue: 'BLU',
    red: 'RED',
    white: 'WHT',
    checkered: 'FIN',
    repair: 'BOX',
    black: 'PEN',
  };
  const text = labelMap[flag] ?? 'CLR';

  return (
    <div
      className="w-full h-full border-2 border-slate-700 bg-[#05070b] p-2.5 flex flex-col items-center justify-center relative overflow-hidden shadow-2xl"
      style={{
        opacity: theme.effectiveOpacity,
        borderRadius: `${theme.borderRadius}px`,
        filter: `brightness(${brightness})`,
      }}
    >
      {showMatrixDots && (
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage: `radial-gradient(${ledColor} 1.4px, transparent 1.4px)`,
            backgroundSize: '8px 8px',
          }}
        />
      )}
      <div
        className="relative z-10 font-mono text-4xl font-black tracking-[0.2em]"
        style={{
          color: ledColor,
          textShadow: `0 0 18px ${ledColor}`,
        }}
      >
        {text}
      </div>
      {showFooterLabel && (
        <div className="relative z-10 text-[9px] font-mono uppercase tracking-widest text-slate-400 mt-1">
          FIA MARSHAL LED
        </div>
      )}
    </div>
  );
};
