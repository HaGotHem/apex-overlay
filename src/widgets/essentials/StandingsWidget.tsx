import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { DriverEntry } from '../../types/telemetry';
import { formatGap, formatIRating, formatLapTime, getLicenseColor } from '../../utils/format';
import type { WidgetProps } from '../types';

interface ClassGroup {
  classId: number;
  className: string;
  classColor: string;
  totalInClass: number;
  classSof: number;
  drivers: DriverEntry[];
}

export const StandingsWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const s = widgetConfig.settings;
  const maxRows = Number(s.maxRows ?? 12);
  const classFilter = String(s.classFilter ?? 'all');
  const gapMode = String(s.gapMode ?? 'leader');
  const showClassSeparators = s.showClassSeparators !== false;
  const showIRating = s.showIRating !== false;
  const showLicense = s.showLicense !== false;
  const showLapTimes = s.showLapTimes !== false;
  const showCarName = s.showCarName !== false;
  const showTyres = s.showTyres !== false;
  const showPitStops = s.showPitStops !== false;

  const playerClassId = telemetry.drivers.find((d) => d.isPlayer)?.classId;
  const filtered =
    classFilter === 'player' && playerClassId !== undefined
      ? telemetry.drivers.filter((d) => d.classId === playerClassId)
      : telemetry.drivers;

  // Compute class metadata (order by class leader overall position, total count, class SOF)
  const classStats = new Map<
    number,
    { className: string; classColor: string; list: DriverEntry[]; sofSum: number; sofCount: number }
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
      };
      classStats.set(d.classId, bucket);
    }
    bucket.list.push(d);
    if (d.iRating > 0) {
      bucket.sofSum += d.iRating;
      bucket.sofCount += 1;
    }
  }

  for (const bucket of classStats.values()) {
    bucket.list.sort((a, b) => a.classPosition - b.classPosition || a.position - b.position);
  }

  const orderedDrivers = showClassSeparators
    ? Array.from(classStats.values()).flatMap((b) => b.list)
    : filtered;
  const visibleDrivers = orderedDrivers.slice(0, maxRows);

  // Build render groups preserving class order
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
        drivers: [d],
      });
    }
  }

  return (
    <OverlayCard
      title={`Standings · ${telemetry.session.sessionType}`}
      noPadding
      badge={
        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-300 tabular-nums">
          <span className="px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 font-semibold">
            SOF {telemetry.session.sof}
          </span>
          <span>
            L{telemetry.player.lap}/{telemetry.session.sessionLapsTotal || '∞'}
          </span>
        </div>
      }
    >
      <div className="w-full h-full overflow-hidden flex flex-col">
        <div className="grid grid-cols-[28px_36px_1fr_64px_46px_54px_56px] gap-1 px-2.5 py-1 text-[9px] uppercase tracking-wider text-slate-400 border-b border-white/5 bg-white/[0.02]">
          <span>P</span>
          <span>#</span>
          <span>Pilote</span>
          {showIRating || showLicense ? <span className="text-center">Lic / iR</span> : <span />}
          <span className="text-right">{gapMode === 'interval' ? 'Int' : 'Gap'}</span>
          {showLapTimes ? <span className="text-right">Best</span> : <span />}
          <span className="text-right">Info</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.classId}>
              {showClassSeparators && (
                <div
                  className="flex items-center justify-between px-2.5 py-1 text-[10px] font-mono"
                  style={{
                    backgroundColor: `${group.classColor}1f`,
                    borderTop: `2px solid ${group.classColor}88`,
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <div className="flex items-center gap-1.5 font-black uppercase tracking-wider text-white">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: group.classColor }}
                    />
                    <span>{group.className}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[9px] text-slate-300">
                    <span>{group.totalInClass} cars</span>
                    {group.classSof > 0 && <span>SOF {group.classSof}</span>}
                  </div>
                </div>
              )}

              <div className="divide-y divide-white/[0.04]">
                {group.drivers.map((d) => {
                  const licBg = getLicenseColor(d.licenseLevel);
                  const gapVal = gapMode === 'interval' ? d.interval : d.gapToLeader;
                  return (
                    <div
                      key={d.carIdx}
                      className={`grid grid-cols-[28px_36px_1fr_64px_46px_54px_56px] items-center gap-1 px-2.5 py-1 text-[11px] tabular-nums transition-colors ${
                        d.isPlayer
                          ? 'bg-cyan-500/20 text-white font-semibold'
                          : d.onPitRoad
                          ? 'opacity-65 bg-amber-500/5'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <span
                          className="w-1 h-4 rounded-sm shrink-0"
                          style={{ backgroundColor: d.classColor }}
                        />
                        <span className="font-mono font-bold text-slate-200">{d.classPosition}</span>
                      </div>

                      <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-white/10 text-center text-slate-200">
                        {d.carNumber}
                      </span>

                      <div className="min-w-0 flex flex-col leading-tight">
                        <span className="truncate text-slate-100">{d.shortName}</span>
                        {showCarName && (
                          <span className="truncate text-[9px] text-slate-400">
                            {d.className} · {d.carName}
                          </span>
                        )}
                      </div>

                      {showIRating || showLicense ? (
                        <div className="flex items-center justify-center gap-1">
                          {showLicense && (
                            <span
                              className="text-[9px] font-bold px-1 rounded text-white"
                              style={{ backgroundColor: licBg }}
                            >
                              {d.licenseLevel.charAt(0)}
                            </span>
                          )}
                          {showIRating && (
                            <span className="font-mono text-[10px] text-slate-300">
                              {formatIRating(d.iRating)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span />
                      )}

                      <span className="font-mono text-[10px] text-right text-slate-300">
                        {d.classPosition === 1 ? 'LDR' : `+${formatGap(gapVal)}`}
                      </span>

                      {showLapTimes ? (
                        <span className="font-mono text-[10px] text-right text-emerald-300">
                          {d.bestLapTime > 0 ? formatLapTime(d.bestLapTime).slice(0, 8) : '--'}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center justify-end gap-1">
                        {d.onPitRoad ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/25 text-amber-300 border border-amber-400/40">
                            PIT
                          </span>
                        ) : (
                          <>
                            {showTyres && (
                              <span className="w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center border border-white/25 text-slate-200">
                                {d.tyreCompound}
                              </span>
                            )}
                            {showPitStops && d.pitStops > 0 && (
                              <span className="text-[9px] font-mono text-slate-400">
                                {d.pitStops}P
                              </span>
                            )}
                          </>
                        )}
                      </div>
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
