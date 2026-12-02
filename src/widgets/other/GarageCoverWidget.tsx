import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { WidgetProps } from '../types';

export const GarageCoverWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const autoShow = s.autoShowInGarage !== false;
  const forcePreview = s.forcePreview === true;
  const showSessionInfo = s.showSessionInfo !== false;
  const shouldCover = forcePreview || (autoShow && telemetry.session.isInGarage);

  if (!shouldCover) {
    return (
      <div
        className="w-full h-full border border-dashed border-white/15 bg-black/25 flex flex-col items-center justify-center text-slate-400 text-xs p-4 text-center"
        style={{ borderRadius: `${theme.borderRadius}px` }}
      >
        <ShieldCheck className="w-6 h-6 text-emerald-400 mb-1.5" />
        <div className="font-semibold text-slate-200">Garage Cover en veille</div>
        <div className="text-[10px] text-slate-400 mt-0.5">
          S’activera automatiquement dès que vous ouvrirez le garage iRacing (IsInGarage = true).
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full border flex flex-col items-center justify-center text-center p-8 shadow-2xl"
      style={{
        borderColor: `${theme.accentColor}55`,
        borderRadius: `${theme.borderRadius}px`,
        background:
          'radial-gradient(circle at 50% 30%, rgba(15, 23, 42, 0.98), rgba(7, 9, 13, 0.99))',
      }}
    >
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 border border-white/15"
        style={{ backgroundColor: `${theme.accentColor}22` }}
      >
        <ShieldCheck className="w-9 h-9" style={{ color: theme.accentColor }} />
      </div>
      <div className="text-2xl font-black tracking-widest uppercase text-white">
        {config.settings.garageCoverTitle}
      </div>
      <div className="text-sm text-slate-400 mt-1.5">{config.settings.garageCoverSubtitle}</div>
      {showSessionInfo && (
        <div className="mt-4 px-3 py-1 rounded-full text-[11px] font-mono bg-white/5 border border-white/10 text-cyan-300">
          {telemetry.session.trackName} · {telemetry.player.carName}
        </div>
      )}
    </div>
  );
};
