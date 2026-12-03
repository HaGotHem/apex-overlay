import React, { useMemo } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba, parseColumnsSetting } from '../../registry/themes';
import { RELATIVE_COLUMN_CHOICES } from '../../registry/widgets';
import type { DriverEntry } from '../../types/telemetry';
import { formatClock, formatGap, formatTemp } from '../../utils/format';
import {
  ClassIndicator,
  getRowVisualStyle,
  IRatingBadge,
  LicenseBadge,
} from '../shared/overlayPrimitives';
import type { WidgetProps } from '../types';

export const RelativeWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const carsAhead = Number(s.carsAhead ?? 4);
  const carsBehind = Number(s.carsBehind ?? 4);
  const showClassBar = s.showClassBar !== false;
  const showIRatingDelta = s.showIRatingDelta !== false;
  const highlightLapped = s.highlightLapped !== false;
  const lappedStyle = String(s.lappedStyle ?? 'auto');
  const showSessionFooter = s.showSessionFooter !== false;

  const activeColumns = useMemo(
    () => parseColumnsSetting(s.columns, RELATIVE_COLUMN_CHOICES),
    [s.columns]
  );

  const rel = telemetry.relative;
  const playerIdx = rel.findIndex((d) => d.isPlayer);
  const slice =
    playerIdx >= 0
      ? rel.slice(Math.max(0, playerIdx - carsAhead), playerIdx + carsBehind + 1)
      : rel.slice(0, carsAhead + carsBehind + 1);

  const gridTemplateColumns = activeColumns
    .map((col) => {
      switch (col) {
        case 'pos':
          return showClassBar ? '34px' : '26px';
        case 'carNumber':
          return '36px';
        case 'driver':
          return 'minmax(90px, 1fr)';
        case 'stintTag':
          return '52px';
        case 'license':
          return theme.badgeStyle === 'compact' ? '26px' : '54px';
        case 'iRating':
          return showIRatingDelta ? '68px' : '44px';
        case 'gap':
          return '50px';
        default:
          return 'auto';
      }
    })
    .join(' ');

  const rowPadClass =
    theme.density === 'compact'
      ? 'py-[3px]'
      : theme.density === 'relaxed'
      ? 'py-[7px]'
      : 'py-[5px]';

  const isLight = theme.mode === 'light';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';
  const primaryText = isLight ? 'text-slate-900' : 'text-slate-100';

  const renderCell = (col: string, d: DriverEntry, lappedTextColor?: string) => {
    switch (col) {
      case 'pos':
        return (
          <div key={col} className="flex items-center gap-1.5">
            {showClassBar && (
              <ClassIndicator
                classColor={d.classColor}
                styleMode={theme.classBarStyle}
                height={theme.density === 'compact' ? 14 : 16}
              />
            )}
            <span
              className={`ov-num text-[10.5px] font-bold ${d.isPlayer ? 'text-white' : primaryText}`}
              style={!d.isPlayer && lappedTextColor ? { color: lappedTextColor } : undefined}
            >
              P{d.classPosition}
            </span>
          </div>
        );

      case 'carNumber':
        return (
          <span
            key={col}
            className="ov-num text-[10px] font-bold px-1 py-[1.5px] rounded-[4px] text-center"
            style={{
              backgroundColor: isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.09)',
              color: d.isPlayer ? '#ffffff' : isLight ? '#0f172a' : '#e2e8f0',
            }}
          >
            #{d.carNumber}
          </span>
        );

      case 'driver':
        return (
          <div key={col} className="min-w-0 flex items-center gap-1.5">
            <span
              className={`truncate text-[11.5px] ${
                d.isPlayer ? 'text-white font-bold' : `font-semibold ${primaryText}`
              }`}
              style={!d.isPlayer && lappedTextColor ? { color: lappedTextColor } : undefined}
            >
              {d.shortName}
            </span>
          </div>
        );

      case 'stintTag':
        return (
          <div key={col} className="flex items-center justify-center">
            {d.onPitRoad ? (
              <span
                className="px-1.5 py-[1.5px] rounded-[4px] text-[8.5px] font-black uppercase tracking-wider ov-num"
                style={{
                  backgroundColor: hexToRgba(theme.palette.warn, 0.24),
                  color: theme.palette.warn,
                  border: `1px solid ${hexToRgba(theme.palette.warn, 0.6)}`,
                }}
              >
                OUT
              </span>
            ) : (
              <span
                className="px-1.5 py-[1.5px] rounded-[4px] text-[8.5px] font-semibold ov-num"
                style={{
                  border: `1px solid ${isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.14)'}`,
                  color: isLight ? '#475569' : '#94a3b8',
                }}
              >
                L{Math.max(1, d.lap)}
              </span>
            )}
          </div>
        );

      case 'license':
        return (
          <div key={col} className="flex items-center justify-center">
            <LicenseBadge licenseLevel={d.licenseLevel} theme={theme} />
          </div>
        );

      case 'iRating':
        return (
          <div key={col} className="flex items-center justify-center">
            <IRatingBadge
              iRating={d.iRating}
              delta={d.iRatingDelta}
              showDelta={showIRatingDelta}
              theme={theme}
            />
          </div>
        );

      case 'gap': {
        const gapColor = d.isPlayer
          ? '#ffffff'
          : lappedTextColor
          ? lappedTextColor
          : d.relativeGap > 0
          ? theme.palette.deltaGood
          : theme.palette.deltaBad;
        return (
          <span
            key={col}
            className="ov-num text-[11px] font-extrabold text-right"
            style={{ color: gapColor }}
          >
            {d.isPlayer ? '0.0' : formatGap(d.relativeGap, true)}
          </span>
        );
      }

      default:
        return <span key={col} />;
    }
  };

  const autoHeight = Boolean(widgetConfig.autoFitHeight);

  return (
    <OverlayCard
      title="Relative"
      noPadding
      autoHeight={autoHeight}
      badge={
        <span className={`text-[10px] ov-num font-semibold ${mutedText}`}>
          P{telemetry.player.classPosition}/{telemetry.player.totalClassCars} · {telemetry.player.className}
        </span>
      }
      footer={
        showSessionFooter ? (
          <div className={`w-full flex items-center justify-between text-[9.5px] ov-num ${mutedText}`}>
            <span>
              L{telemetry.player.lap}/{telemetry.session.sessionLapsTotal || '∞'} ·{' '}
              {formatClock(telemetry.session.sessionTimeRemain)}
            </span>
            <span>
              {formatTemp(telemetry.weather.trackTempC, config.settings.units)} · BB{' '}
              {telemetry.player.brakeBias.toFixed(1)}% · TC{telemetry.player.tcLevel}
            </span>
          </div>
        ) : undefined
      }
    >
      <div
        className={`w-full ${autoHeight ? '' : 'h-full'} flex flex-col justify-center ${
          theme.surfaceStyle === 'raised-glass'
            ? 'p-1 gap-[2px]'
            : 'divide-y divide-white/[0.045]'
        }`}
      >
        {slice.map((d, idx) => {
          const rowVis = getRowVisualStyle(theme, {
            isPlayer: d.isPlayer,
            classColor: d.classColor,
            isAlt: idx % 2 === 1,
            lapDelta: d.lapDeltaToPlayer,
            highlightLapped,
            lappedStyle,
          });
          return (
            <div
              key={d.carIdx}
              className={`ov-list-row grid items-center gap-1.5 px-2.5 ${rowPadClass} transition-colors ${
                d.onPitRoad && !d.isPlayer ? 'opacity-55' : ''
              }`}
              style={{
                gridTemplateColumns,
                ...rowVis.style,
              }}
            >
              {activeColumns.map((col) => renderCell(col, d, rowVis.lappedTextColor))}
            </div>
          );
        })}
      </div>
    </OverlayCard>
  );
};
