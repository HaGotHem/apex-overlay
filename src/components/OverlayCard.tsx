import React from 'react';
import { useWidgetTheme } from '../context/ThemeContext';

interface OverlayCardProps {
  title?: string;
  badge?: React.ReactNode;
  accentColor?: string;
  alertColor?: string;
  opacity?: number;
  className?: string;
  noPadding?: boolean;
  children: React.ReactNode;
}

export const OverlayCard: React.FC<OverlayCardProps> = ({
  title,
  badge,
  accentColor,
  alertColor,
  opacity,
  className = '',
  noPadding = false,
  children,
}) => {
  const theme = useWidgetTheme();
  const barColor = alertColor ?? accentColor ?? theme.accentColor;
  const finalOpacity = opacity !== undefined ? Math.min(opacity, theme.effectiveOpacity) : theme.effectiveOpacity;

  const patternImage =
    theme.pattern === 'carbon'
      ? 'repeating-linear-gradient(45deg, rgba(255,255,255,0.022) 0px, rgba(255,255,255,0.022) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, transparent 2px, transparent 6px)'
      : theme.pattern === 'stripe'
      ? `linear-gradient(90deg, ${barColor}18 0%, transparent 28%)`
      : undefined;

  const cardTextClass = theme.mode === 'light' ? 'text-slate-900' : 'text-slate-100';
  const titleTextClass = theme.mode === 'light' ? 'text-slate-900' : 'text-slate-200';
  const padClass = noPadding ? '' : theme.compact ? 'p-1.5' : 'p-2.5';

  return (
    <div
      data-theme-mode={theme.mode}
      data-theme-id={theme.id}
      className={`w-full h-full flex flex-col border overflow-hidden transition-colors ${cardTextClass} ${className}`}
      style={{
        backgroundColor: `rgba(${theme.bgRgb}, ${finalOpacity})`,
        backgroundImage: patternImage,
        borderColor: alertColor ? `${alertColor}88` : theme.borderColor,
        borderRadius: `${theme.borderRadius}px`,
        boxShadow: theme.shadow,
        backdropFilter: theme.blurEnabled ? 'blur(10px)' : 'none',
        fontSize: `${theme.fontScale * 100}%`,
      }}
    >
      {title && theme.showHeader && (
        <div
          className={`flex items-center justify-between px-3 ${
            theme.compact ? 'py-1' : 'py-1.5'
          } border-b shrink-0`}
          style={{
            backgroundColor: theme.headerBg,
            borderColor: theme.borderColor,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-1.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: barColor }}
            />
            <span
              className={`text-[11px] font-bold uppercase tracking-wider truncate ${titleTextClass}`}
            >
              {title}
            </span>
          </div>
          {badge && <div className="shrink-0 flex items-center gap-1.5">{badge}</div>}
        </div>
      )}
      <div className={`flex-1 min-h-0 ${padClass}`}>{children}</div>
    </div>
  );
};
