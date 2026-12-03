import React from 'react';
import { useWidgetTheme } from '../context/ThemeContext';

interface OverlayCardProps {
  title?: string;
  headerContent?: React.ReactNode;
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  topStripeColor?: string;
  accentColor?: string;
  alertColor?: string;
  opacity?: number;
  className?: string;
  noPadding?: boolean;
  frameless?: boolean;
  autoHeight?: boolean;
  children: React.ReactNode;
}

export const OverlayCard: React.FC<OverlayCardProps> = ({
  title,
  headerContent,
  badge,
  footer,
  topStripeColor,
  accentColor,
  alertColor,
  opacity,
  className = '',
  noPadding = false,
  frameless = false,
  autoHeight = false,
  children,
}) => {
  const theme = useWidgetTheme();
  const barColor = alertColor ?? accentColor ?? theme.accentColor;
  const finalOpacity =
    opacity !== undefined ? Math.min(opacity, theme.effectiveOpacity) : theme.effectiveOpacity;

  const patternImage =
    theme.pattern === 'carbon'
      ? 'repeating-linear-gradient(45deg, rgba(255,255,255,0.022) 0px, rgba(255,255,255,0.022) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, transparent 2px, transparent 6px)'
      : theme.pattern === 'stripe'
      ? `linear-gradient(90deg, ${barColor}18 0%, transparent 28%)`
      : undefined;

  const cardTextClass = theme.mode === 'light' ? 'text-slate-900' : 'text-slate-100';
  const titleTextClass = theme.mode === 'light' ? 'text-slate-900' : 'text-slate-200';
  const padClass = noPadding
    ? ''
    : theme.density === 'compact'
    ? 'p-1.5'
    : theme.density === 'relaxed'
    ? 'p-2.5'
    : 'p-2';

  const cssVars: React.CSSProperties = {
    ['--ov-accent' as string]: barColor,
    ['--ov-font-ui' as string]: theme.fontFamilyCss,
    ['--ov-font-num' as string]: theme.numFontCss,
    ['--ov-throttle' as string]: theme.palette.throttle,
    ['--ov-brake' as string]: theme.palette.brake,
    ['--ov-clutch' as string]: theme.palette.clutch,
    ['--ov-delta-good' as string]: theme.palette.deltaGood,
    ['--ov-delta-bad' as string]: theme.palette.deltaBad,
    ['--ov-fastest' as string]: theme.palette.fastest,
    ['--ov-warn' as string]: theme.palette.warn,
    ['--ov-recessed-shadow' as string]: theme.recessedShadow,
  };

  if (frameless) {
    return (
      <div
        data-theme-mode={theme.mode}
        data-theme-id={theme.id}
        data-surface={theme.surfaceStyle}
        data-colorblind={theme.colorblindMode}
        data-low-perf={theme.lowPerformanceMode ? 'true' : 'false'}
        data-density={theme.density}
        className={`w-full h-full flex flex-col overflow-visible ${cardTextClass} ${className}`}
        style={{
          ...cssVars,
          fontFamily: theme.fontFamilyCss,
          fontSize: `${theme.fontScale * 100}%`,
        }}
      >
        {children}
      </div>
    );
  }

  const effectiveBorderWidth = alertColor ? Math.max(1, theme.borderWidth) : theme.borderWidth;
  const effectiveBorderColor = alertColor ? `${alertColor}88` : theme.borderColor;
  const showHeaderArea = theme.showHeader && (Boolean(headerContent) || Boolean(title));
  const showFooterArea = theme.showFooter && Boolean(footer);
  const heightCls = autoHeight ? 'h-auto' : 'h-full';

  return (
    <div
      data-theme-mode={theme.mode}
      data-theme-id={theme.id}
      data-surface={theme.surfaceStyle}
      data-colorblind={theme.colorblindMode}
      data-low-perf={theme.lowPerformanceMode ? 'true' : 'false'}
      data-density={theme.density}
      className={`w-full ${heightCls} flex flex-col overflow-hidden transition-colors ${cardTextClass} ${className}`}
      style={{
        ...cssVars,
        backgroundColor: `rgba(${theme.bgRgb}, ${finalOpacity})`,
        backgroundImage: patternImage,
        borderStyle: effectiveBorderWidth > 0 ? 'solid' : 'none',
        borderWidth: `${effectiveBorderWidth}px`,
        borderColor: effectiveBorderColor,
        borderRadius: `${theme.borderRadius}px`,
        boxShadow: theme.shadow,
        backdropFilter: theme.blurEnabled ? 'blur(10px)' : 'none',
        WebkitBackdropFilter: theme.blurEnabled ? 'blur(10px)' : 'none',
        fontFamily: theme.fontFamilyCss,
        fontSize: `${theme.fontScale * 100}%`,
      }}
    >
      {topStripeColor && (
        <div
          className="h-[2.5px] w-full shrink-0"
          style={{ backgroundColor: topStripeColor }}
        />
      )}

      {showHeaderArea && (
        <div
          className="flex items-center justify-between px-2.5 py-1 min-h-[22px] max-h-[24px] border-b shrink-0"
          style={{
            backgroundColor: theme.headerBg,
            borderColor: theme.mode === 'light' ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.06)',
          }}
        >
          {headerContent ? (
            <div className="w-full min-w-0 flex items-center justify-between gap-2">
              {headerContent}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                {theme.classBarStyle === 'slanted-glow' ? (
                  <span
                    className="w-[3.5px] h-3 shrink-0 rounded-[1px]"
                    style={{
                      backgroundColor: barColor,
                      transform: 'skewX(-16deg)',
                    }}
                  />
                ) : (
                  <span
                    className="w-[3px] h-3 rounded-[1px] shrink-0"
                    style={{ backgroundColor: barColor }}
                  />
                )}
                <span
                  className={`text-[10.5px] font-bold uppercase tracking-wider truncate ${titleTextClass}`}
                >
                  {title}
                </span>
              </div>
              {badge && <div className="shrink-0 flex items-center gap-1.5">{badge}</div>}
            </>
          )}
        </div>
      )}

      <div className={`${autoHeight ? '' : 'flex-1 min-h-0'} ${padClass}`}>{children}</div>

      {showFooterArea && (
        <div
          className="flex items-center justify-between px-2.5 py-1 border-t shrink-0"
          style={{
            backgroundColor: theme.footerBg,
            borderColor: theme.mode === 'light' ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.06)',
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
};
