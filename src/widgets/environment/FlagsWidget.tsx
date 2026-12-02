import React from 'react';
import { useWidgetTheme } from '../../context/ThemeContext';
import type { FlagType } from '../../types/telemetry';
import type { WidgetProps } from '../types';

const FLAG_STYLES: Record<FlagType, { label: string; bg: string; fg: string; sub: string }> = {
  none: { label: 'CLEAR', bg: '#1e293b', fg: '#94a3b8', sub: 'Piste libre' },
  green: { label: 'GREEN FLAG', bg: '#16a34a', fg: '#ffffff', sub: 'Course en cours' },
  yellow: { label: 'YELLOW', bg: '#eab308', fg: '#090d16', sub: 'Danger secteur' },
  yellowWaving: { label: 'DBL YELLOW', bg: '#facc15', fg: '#090d16', sub: 'Ralentir' },
  blue: { label: 'BLUE FLAG', bg: '#2563eb', fg: '#ffffff', sub: 'Voiture plus rapide' },
  white: { label: 'FINAL LAP', bg: '#f8fafc', fg: '#090d16', sub: 'Dernier tour' },
  checkered: { label: 'CHECKERED', bg: '#0f172a', fg: '#ffffff', sub: 'Arrivée' },
  black: { label: 'BLACK FLAG', bg: '#09090b', fg: '#ef4444', sub: 'Pénalité / Pit' },
  furled: { label: 'WARNING', bg: '#334155', fg: '#facc15', sub: 'Avertissement' },
  repair: { label: 'MEATBALL', bg: '#09090b', fg: '#f97316', sub: 'Réparation obligatoire' },
  debris: { label: 'DEBRIS', bg: '#ca8a04', fg: '#ffffff', sub: 'Débris en piste' },
  caution: { label: 'FCY / SC', bg: '#eab308', fg: '#090d16', sub: 'Full Course Yellow' },
  red: { label: 'RED FLAG', bg: '#dc2626', fg: '#ffffff', sub: 'Session interrompue' },
};

export const FlagsWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const flashActive = s.flashActive !== false;
  const hideOnGreen = s.hideOnGreen === true;
  const showSubtitle = s.showSubtitle !== false;

  const flag = telemetry.session.activeFlag ?? 'green';
  if (hideOnGreen && (flag === 'green' || flag === 'none')) {
    return null;
  }

  const style = FLAG_STYLES[flag] ?? FLAG_STYLES.green;
  const flash =
    flashActive &&
    (flag === 'yellow' || flag === 'yellowWaving' || flag === 'blue' || flag === 'red');

  return (
    <div
      className={`w-full h-full border border-white/20 flex flex-col items-center justify-center px-3 shadow-2xl ${
        flash ? 'animate-pulse' : ''
      }`}
      style={{
        backgroundColor: style.bg,
        color: style.fg,
        opacity: theme.effectiveOpacity,
        borderRadius: `${theme.borderRadius}px`,
        fontSize: `${theme.fontScale * 100}%`,
      }}
    >
      <div className="text-lg font-black tracking-wider leading-tight">{style.label}</div>
      {showSubtitle && (
        <div className="text-[10px] font-semibold uppercase opacity-85 mt-0.5">{style.sub}</div>
      )}
    </div>
  );
};
