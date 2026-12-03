import React, { useMemo, useRef } from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import { useWidgetTheme } from '../../context/ThemeContext';
import { hexToRgba, parseColumnsSetting } from '../../registry/themes';
import { STANDINGS_COLUMN_CHOICES } from '../../registry/widgets';
import type { DriverEntry } from '../../types/telemetry';
import {
  formatClock,
  formatGap,
  formatLapTime,
  formatTemp,
} from '../../utils/format';
import {
  ClassIndicator,
  getRowVisualStyle,
  IRatingBadge,
  LicenseBadge,
  PitWallFlagChip,
} from '../shared/overlayPrimitives';
import type { WidgetProps } from '../types';

interface ClassGroup {
  classId: number;
  className: string;
  classColor: string;
  totalInClass: number;
  classSof: number;
  fastestLap: number;
  drivers: DriverEntry[];
}

export const StandingsWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const theme = useWidgetTheme();
  const s = widgetConfig.settings;
  const maxRows = Number(s.maxRows ?? 12);
  const classFilter = String(s.classFilter ?? 'all');
  const gapMode = String(s.gapMode ?? 'leader');
  const showClassSeparators = s.showClassSeparators !== false;
  const showIRatingDelta = s.showIRatingDelta !== false;
  const showFastestPurple = s.showFastestPurple !== false;
  const showCarName = s.showCarName === true;
  const showTyres = s.showTyres !== false;
  const showPitStops = s.showPitStops !== false;
  const showFooterStats = s.showFooterStats !== false;

  const activeColumns = useMemo(
    () => parseColumnsSetting(s.columns, STANDINGS_COLUMN_CHOICES),
    [s.columns]
  );

  // Track starting class position per carIdx for live gain/loss deltas
  const startGridRef = useRef<{ sessionKey: string; map: Map<number, number> }>({
    sessionKey: '',
    map: new Map(),
  });
  const sessionKey = `${telemetry.session.trackId}-${telemetry.session.sessionType}`;
  if (startGridRef.current.sessionKey !== sessionKey) {
    startGridRef.current = { sessionKey, map: new Map() };
  }
  for (const d of telemetry.drivers) {
    if (!startGridRef.current.map.has(d.carIdx)) {
      // Seed realistic small offsets in demo preview so posDelta column demonstrates gains/losses
      const demoShift =
        telemetry.source === 'demo'
          ? ((d.carIdx % 5) - 2)
          : 0;
      startGridRef.current.map.set(d.carIdx, Math.max(1, d.classPosition + demoShift));
    }
  }

  const playerClassId = telemetry.drivers.find((d) => d.isPlayer)?.classId;
  const filtered =
    classFilter === 'player' && playerClassId !== undefined
      ? telemetry.drivers.filter((d) => d.classId === playerClassId)
      : telemetry.drivers;

  const classStats = new Map<
    number,
    {
      className: string;
      classColor: string;
      list: DriverEntry[];
      sofSum: number;
      sofCount: number;
      fastestLap: number;
    }
  >();

  for (const d of filtered) {
    let bucket = classStats.get(d.classId);
    if (!bucket) {
      bucket = {
        className: d.className,
        classColor: d.classColor,
        list: [],
        sofSum: 0,
        sofCount: 0,
        fastestLap: Infinity,
      };
      classStats.set(d.classId, bucket);
    }
    bucket.list.push(d);
    if (d.iRating > 0) {
      bucket.sofSum += d.iRating;
      bucket.sofCount += 1;
    }
    if (d.bestLapTime > 0 && d.bestLapTime < bucket.fastestLap) {
      bucket.fastestLap = d.bestLapTime;
    }
  }

  for (const bucket of classStats.values()) {
    bucket.list.sort((a, b) => a.classPosition - b.classPosition || a.position - b.position);
  }

  const orderedDrivers = showClassSeparators
    ? Array.from(classStats.values()).flatMap((b) => b.list)
    : filtered;
  const visibleDrivers = orderedDrivers.slice(0, maxRows);

  const groups: ClassGroup[] = [];
  for (const d of visibleDrivers) {
    const last = groups[groups.length - 1];
    if (last && last.classId === d.classId) {
      last.drivers.push(d);
    } else {
      const meta = classStats.get(d.classId);
      groups.push({
        classId: d.classId,
        className: d.className,
        classColor: d.classColor,
        totalInClass: meta?.list.length ?? 1,
        classSof: meta && meta.sofCount > 0 ? Math.round(meta.sofSum / meta.sofCount) : 0,
        fastestLap: meta && Number.isFinite(meta.fastestLap) ? meta.fastestLap : 0,
        drivers: [d],
      });
    }
  }

  const gridTemplateColumns = activeColumns
    .map((col) => {
      switch (col) {
        case 'pos':
          return '28px';
        case 'posDelta':
          return '22px';
        case 'carNumber':
          return '34px';
        case 'driver':
          return 'minmax(76px, 1fr)';
        case 'license':
          return theme.badgeStyle === 'compact' ? '26px' : '50px';
        case 'iRating':
          return showIRatingDelta ? '66px' : '44px';
        case 'gap':
          return '44px';
        case 'bestLap':
        case 'lastLap':
          return '56px';
        case 'info':
          return '42px';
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
      : 'py-[4.5px]';

  const isLight = theme.mode === 'light';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';
  const primaryText = isLight ? 'text-slate-900' : 'text-slate-100';

  const renderHeaderLabel = (col: string) => {
    switch (col) {
      case 'pos':
        return <span key={col}>P</span>;
      case 'posDelta':
        return <span key={col} className="text-center">±</span>;
      case 'carNumber':
        return <span key={col} className="text-center">#</span>;
      case 'driver':
        return <span key={col}>Pilote</span>;
      case 'license':
        return <span key={col} className="text-center">SR</span>;
      case 'iRating':
        return <span key={col} className="text-center">iR</span>;
      case 'gap':
        return <span key={col} className="text-right">{gapMode === 'interval' ? 'Int' : 'Gap'}</span>;
      case 'bestLap':
        return <span key={col} className="text-right">Best</span>;
      case 'lastLap':
        return <span key={col} className="text-right">Last</span>;
      case 'info':
        return <span key={col} className="text-right">Info</span>;
      default:
        return <span key={col} />;
    }
  };

  const renderCell = (col: string, d: DriverEntry, group: ClassGroup) => {
    const startPos = startGridRef.current.map.get(d.carIdx) ?? d.classPosition;
    const posGain = startPos - d.classPosition;
    const gapVal = gapMode === 'interval' ? d.interval : d.gapToLeader;
    const isFastest =
      showFastestPurple &&
      group.fastestLap > 0 &&
      d.bestLapTime > 0 &&
      Math.abs(d.bestLapTime - group.fastestLap) < 0.002;

    switch (col) {
      case 'pos':
        return (
          <div key={col} className="flex items-center gap-1.5">
            <ClassIndicator
              classColor={d.classColor}
              styleMode={theme.classBarStyle}
              height={theme.density === 'compact' ? 14 : 16}
            />
            <span className={`ov-num font-extrabold text-[11px] ${d.isPlayer ? 'text-white' : primaryText}`}>
              {d.classPosition}
            </span>
          </div>
        );

      case 'posDelta':
        return (
          <div key={col} className="text-center ov-num text-[9.5px] font-bold">
            {posGain > 0 ? (
              <span style={{ color: theme.palette.deltaGood }}>▲{posGain}</span>
            ) : posGain < 0 ? (
              <span style={{ color: theme.palette.deltaBad }}>▼{Math.abs(posGain)}</span>
            ) : (
              <span className="opacity-30">—</span>
            )}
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
          <div key={col} className="min-w-0 flex flex-col leading-tight">
            <span
              className={`truncate font-semibold text-[11.5px] ${
                d.isPlayer ? 'text-white font-bold' : primaryText
              }`}
            >
              {d.shortName}
            </span>
            {showCarName && (
              <span className={`truncate text-[9px] ${mutedText}`}>
                {d.carName}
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

      case 'gap':
        return (
          <span
            key={col}
            className={`ov-num text-[10.5px] font-semibold text-right ${
              d.classPosition === 1 ? 'font-bold' : ''
            }`}
            style={{
              color:
                d.classPosition === 1
                  ? theme.accentColor
                  : d.isPlayer
                  ? '#ffffff'
                  : undefined,
            }}
          >
            {d.classPosition === 1 ? 'LDR' : `+${formatGap(gapVal)}`}
          </span>
        );

      case 'bestLap':
        return (
          <span
            key={col}
            className={`ov-num text-[10.5px] text-right ${isFastest ? 'font-extrabold' : 'font-medium'}`}
            style={{
              color: isFastest
                ? theme.palette.fastest
                : d.isPlayer
                ? '#ffffff'
                : isLight
                ? '#334155'
                : '#cbd5e1',
            }}
          >
            {d.bestLapTime > 0 ? formatLapTime(d.bestLapTime).slice(0, 8) : '--'}
          </span>
        );

      case 'lastLap':
        return (
          <span
            key={col}
            className={`ov-num text-[10.5px] text-right ${mutedText}`}
          >
            {d.lastLapTime > 0 ? formatLapTime(d.lastLapTime).slice(0, 8) : '--'}
          </span>
        );

      case 'info':
        return (
          <div key={col} className="flex items-center justify-end gap-1">
            {d.onPitRoad ? (
              <span
                className="px-1.5 py-[1.5px] rounded-[4px] text-[8.5px] font-black uppercase tracking-wider"
                style={{
                  backgroundColor: hexToRgba(theme.palette.warn, 0.22),
                  color: theme.palette.warn,
                  border: `1px solid ${hexToRgba(theme.palette.warn, 0.55)}`,
                }}
              >
                OUT
              </span>
            ) : (
              <>
                {showTyres && (
                  <span
                    className="w-4 h-4 rounded-full text-[8.5px] font-extrabold flex items-center justify-center border"
                    style={{
                      borderColor: isLight ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.28)',
                      color: d.isPlayer ? '#ffffff' : isLight ? '#0f172a' : '#e2e8f0',
                    }}
                  >
                    {d.tyreCompound}
                  </span>
                )}
                {showPitStops && d.pitStops > 0 && (
                  <span className={`text-[9px] ov-num ${mutedText}`}>{d.pitStops}P</span>
                )}
              </>
            )}
          </div>
        );

      default:
        return <span key={col} />;
    }
  };

  const autoHeight = Boolean(widgetConfig.autoFitHeight);

  return (
    <OverlayCard
      noPadding
      autoHeight={autoHeight}
      headerContent={
        <div className="w-full flex items-center justify-between gap-2 text-[10.5px]">
          <div className="flex items-center gap-2 min-w-0">
            <ClassIndicator classColor={theme.accentColor} styleMode={theme.classBarStyle} height={13} />
            <span className="font-extrabold uppercase tracking-wider truncate">
              {telemetry.session.sessionType}
            </span>
            <span className={`ov-num text-[10px] ${mutedText}`}>
              {formatClock(telemetry.session.sessionTimeRemain)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <PitWallFlagChip flag={telemetry.session.activeFlag} />
            <span
              className="px-1.5 py-[2px] rounded-[4px] text-[9.5px] font-bold ov-num"
              style={{
                backgroundColor: isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.09)',
                color: theme.accentColor,
              }}
            >
              SOF {(telemetry.session.sof / 1000).toFixed(1)}k
            </span>
          </div>
        </div>
      }
      footer={
        showFooterStats ? (
          <div className={`w-full flex items-center justify-between text-[9.5px] ov-num ${mutedText}`}>
            <span>
              L{telemetry.player.lap}/{telemetry.session.sessionLapsTotal || '∞'}
            </span>
            <span>
              TRACK {formatTemp(telemetry.weather.trackTempC, config.settings.units)} · AIR{' '}
              {formatTemp(telemetry.weather.airTempC, config.settings.units)}
            </span>
            <span>
              INC {telemetry.player.incidents}x/{telemetry.player.incidentLimit}
            </span>
          </div>
        ) : undefined
      }
    >
      <div className={`w-full ${autoHeight ? '' : 'h-full overflow-hidden'} flex flex-col`}>
        {/* Column headers */}
        <div
          className={`grid items-center gap-1 px-2 py-1 text-[8.5px] font-bold uppercase tracking-wider border-b ${mutedText}`}
          style={{
            gridTemplateColumns,
            borderColor: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.06)',
            backgroundColor: isLight ? 'rgba(15,23,42,0.03)' : 'rgba(255,255,255,0.02)',
          }}
        >
          {activeColumns.map(renderHeaderLabel)}
        </div>

        <div className={autoHeight ? '' : 'flex-1 overflow-y-auto'}>
          {groups.map((group) => (
            <div key={group.classId}>
              {showClassSeparators && (
                <div
                  className="flex items-center justify-between px-2.5 py-1 text-[10px]"
                  style={
                    theme.surfaceStyle === 'raised-glass'
                      ? {
                          backgroundColor: hexToRgba(group.classColor, 0.14),
                          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.32)`,
                          borderLeft: `3px solid ${group.classColor}`,
                        }
                      : theme.classBarStyle === 'slanted-glow'
                      ? {
                          backgroundImage: `linear-gradient(90deg, ${hexToRgba(group.classColor, 0.28)} 0%, ${hexToRgba(group.classColor, 0.06)} 45%, transparent 100%)`,
                          borderTop: `1px solid ${hexToRgba(group.classColor, 0.55)}`,
                          borderBottom: '1px solid rgba(255,255,255,0.06)',
                        }
                      : {
                          backgroundColor: hexToRgba(group.classColor, 0.16),
                          borderTop: `2px solid ${hexToRgba(group.classColor, 0.7)}`,
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                        }
                  }
                >
                  <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider">
                    <ClassIndicator
                      classColor={group.classColor}
                      styleMode={theme.classBarStyle}
                      height={11}
                    />
                    <span className={isLight ? 'text-slate-900' : 'text-white'}>{group.className}</span>
                  </div>
                  <div className={`flex items-center gap-2 text-[9.5px] ov-num ${mutedText}`}>
                    <span>{group.totalInClass} cars</span>
                    {group.classSof > 0 && <span>SOF {(group.classSof / 1000).toFixed(1)}k</span>}
                  </div>
                </div>
              )}

              <div
                className={
                  theme.surfaceStyle === 'raised-glass'
                    ? 'p-1 flex flex-col gap-[2px]'
                    : 'divide-y divide-white/[0.04]'
                }
              >
                {group.drivers.map((d, idx) => {
                  const rowVis = getRowVisualStyle(theme, {
                    isPlayer: d.isPlayer,
                    classColor: d.classColor,
                    isAlt: idx % 2 === 1,
                  });
                  return (
                    <div
                      key={d.carIdx}
                      className={`ov-list-row grid items-center gap-1 px-2 ${rowPadClass} transition-colors ${
                        d.onPitRoad && !d.isPlayer ? 'opacity-60' : ''
                      }`}
                      style={{
                        gridTemplateColumns,
                        ...rowVis.style,
                      }}
                    >
                      {activeColumns.map((col) => renderCell(col, d, group))}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </OverlayCard>
  );
};
