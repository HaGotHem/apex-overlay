import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, X } from 'lucide-react';
import type { RaceRecord } from '../../types/dashboard';
import { toLocalDayKey } from '../../utils/format';

interface ActivityCalendarProps {
  races: RaceRecord[];
  selectedDayKey: string | null;
  onSelectDayKey: (dayKey: string | null) => void;
}

interface DaySummary {
  dayKey: string;
  date: Date;
  inYear: boolean;
  count: number;
  irDelta: number;
  incidents: number;
  bestFinish: number | null;
  tracks: string[];
}

const MONTH_LABELS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Jun',
  'Jul',
  'Aoû',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

function getHeatColor(count: number, irDelta: number, inYear: boolean): string {
  if (!inYear) return 'transparent';
  if (count === 0) return 'rgba(255, 255, 255, 0.045)';
  if (count === 1) {
    return irDelta < -15 ? 'rgba(244, 63, 94, 0.35)' : 'rgba(34, 197, 94, 0.28)';
  }
  if (count === 2) {
    return irDelta < -15 ? 'rgba(244, 63, 94, 0.58)' : 'rgba(34, 197, 94, 0.52)';
  }
  if (count === 3) {
    return 'rgba(34, 197, 94, 0.74)';
  }
  return '#22c55e';
}

export const ActivityCalendar: React.FC<ActivityCalendarProps> = ({
  races,
  selectedDayKey,
  onSelectDayKey,
}) => {
  const currentYear = new Date().getFullYear();
  const availableYears = useMemo(() => {
    const yrs = new Set<number>([currentYear]);
    for (const r of races) {
      const y = Number(r.dayKey.slice(0, 4));
      if (Number.isFinite(y) && y > 2010) yrs.add(y);
    }
    return Array.from(yrs).sort((a, b) => a - b);
  }, [races, currentYear]);

  const [year, setYear] = useState<number>(currentYear);
  const [hoveredDay, setHoveredDay] = useState<DaySummary | null>(null);

  const dayMap = useMemo(() => {
    const map = new Map<string, RaceRecord[]>();
    for (const r of races) {
      if (!r.dayKey.startsWith(`${year}-`)) continue;
      const arr = map.get(r.dayKey);
      if (arr) arr.push(r);
      else map.set(r.dayKey, [r]);
    }
    return map;
  }, [races, year]);

  const { weeks, monthCols, stats } = useMemo(() => {
    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);
    // Monday-based week start (0=Mon .. 6=Sun)
    const startOffset = (jan1.getDay() + 6) % 7;
    const gridStart = new Date(year, 0, 1 - startOffset);

    const endOffset = 6 - ((dec31.getDay() + 6) % 7);
    const gridEnd = new Date(year, 11, 31 + endOffset);

    const weekCols: DaySummary[][] = [];
    const monthsSeen = new Set<number>();
    const monthHeaders: Array<{ month: number; colIdx: number }> = [];

    let cur = new Date(gridStart);
    let currentWeek: DaySummary[] = [];
    let yearRaceCount = 0;
    let activeDays = 0;
    let yearIrDelta = 0;
    let maxStreak = 0;
    let curStreak = 0;

    while (cur <= gridEnd) {
      const inYear = cur.getFullYear() === year;
      const key = toLocalDayKey(cur);
      const dayRaces = inYear ? dayMap.get(key) ?? [] : [];

      if (inYear && cur.getDate() === 1 && !monthsSeen.has(cur.getMonth())) {
        monthsSeen.add(cur.getMonth());
        monthHeaders.push({ month: cur.getMonth(), colIdx: weekCols.length });
      }

      if (inYear) {
        if (dayRaces.length > 0) {
          activeDays += 1;
          yearRaceCount += dayRaces.length;
          curStreak += 1;
          if (curStreak > maxStreak) maxStreak = curStreak;
          for (const r of dayRaces) yearIrDelta += r.iRatingDelta;
        } else {
          curStreak = 0;
        }
      }

      const irDelta = dayRaces.reduce((acc, r) => acc + r.iRatingDelta, 0);
      const incidents = dayRaces.reduce((acc, r) => acc + r.incidents, 0);
      const bestFinish =
        dayRaces.length > 0 ? Math.min(...dayRaces.map((r) => r.finishPosition)) : null;
      const tracks = Array.from(new Set(dayRaces.map((r) => r.trackName)));

      currentWeek.push({
        dayKey: key,
        date: new Date(cur),
        inYear,
        count: dayRaces.length,
        irDelta,
        incidents,
        bestFinish,
        tracks,
      });

      if (currentWeek.length === 7) {
        weekCols.push(currentWeek);
        currentWeek = [];
      }

      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
    }

    if (currentWeek.length > 0) {
      weekCols.push(currentWeek);
    }

    return {
      weeks: weekCols,
      monthCols: monthHeaders,
      stats: { yearRaceCount, activeDays, maxStreak, yearIrDelta },
    };
  }, [year, dayMap]);

  const weekCount = weeks.length;
  const formattedHoverDate = hoveredDay
    ? hoveredDay.date.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <section className="rounded-lg bg-[#111318] border border-white/[0.08] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded-md bg-red-600 text-white text-xs font-black flex items-center justify-center shrink-0">
            2
          </span>
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">Activité</h2>
            <p className="text-[11px] text-slate-400">
              Chaque jour où vous avez couru cette année sur un seul calendrier
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Compact KPI pills */}
          <div className="flex items-center gap-4 text-xs tabular-nums">
            <div>
              <span className="text-slate-500 text-[10px] uppercase mr-1.5">Courses</span>
              <span className="font-mono font-bold text-white">{stats.yearRaceCount}</span>
            </div>
            <div>
              <span className="text-slate-500 text-[10px] uppercase mr-1.5">Jours actifs</span>
              <span className="font-mono font-bold text-white">{stats.activeDays}</span>
            </div>
            <div className="flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-500 text-[10px] uppercase mr-1">Série max</span>
              <span className="font-mono font-bold text-amber-300">{stats.maxStreak}j</span>
            </div>
            <div>
              <span className="text-slate-500 text-[10px] uppercase mr-1.5">Bilan iR</span>
              <span
                className={`font-mono font-bold ${
                  stats.yearIrDelta > 0
                    ? 'text-emerald-400'
                    : stats.yearIrDelta < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
                }`}
              >
                {stats.yearIrDelta > 0 ? `+${stats.yearIrDelta}` : stats.yearIrDelta}
              </span>
            </div>
          </div>

          {/* Year selector */}
          <div className="flex items-center rounded-md bg-black/40 border border-white/[0.08] p-0.5 text-xs font-mono">
            <button
              type="button"
              onClick={() => setYear((y) => Math.max(availableYears[0] - 1, y - 1))}
              className="p-1 text-slate-400 hover:text-white rounded"
              title="Année précédente"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-bold text-white">{year}</span>
            <button
              type="button"
              disabled={year >= currentYear}
              onClick={() => setYear((y) => Math.min(currentYear, y + 1))}
              className="p-1 text-slate-400 hover:text-white disabled:opacity-30 rounded"
              title="Année suivante"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Heatmap */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[740px] space-y-1">
          {/* Month labels aligned to exact week columns */}
          <div className="flex items-center gap-2">
            <div className="w-7 shrink-0" />
            <div
              className="flex-1 grid gap-[3px] text-[10px] font-medium text-slate-500"
              style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(10px, 1fr))` }}
            >
              {Array.from({ length: weekCount }).map((_, colIdx) => {
                const m = monthCols.find((x) => x.colIdx === colIdx);
                return (
                  <div key={colIdx} className="overflow-visible whitespace-nowrap leading-none">
                    {m ? MONTH_LABELS[m.month] : ''}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Day rows + Week columns */}
          <div className="flex items-stretch gap-2">
            {/* Lun / Mer / Ven axis */}
            <div className="w-7 shrink-0 grid grid-rows-7 gap-[3px] text-[9.5px] text-slate-500 font-mono">
              {['Lun', '', 'Mer', '', 'Ven', '', ''].map((lbl, idx) => (
                <div key={idx} className="flex items-center leading-none">
                  {lbl}
                </div>
              ))}
            </div>

            <div
              className="flex-1 grid gap-[3px]"
              style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(10px, 1fr))` }}
            >
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {week.map((day) => {
                    const isSelected = selectedDayKey === day.dayKey;
                    return (
                      <button
                        key={day.dayKey}
                        type="button"
                        disabled={!day.inYear}
                        onMouseEnter={() => day.inYear && setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onClick={() => {
                          if (!day.inYear || day.count === 0) return;
                          onSelectDayKey(isSelected ? null : day.dayKey);
                        }}
                        className={`w-full aspect-square rounded-[2.5px] transition-transform ${
                          day.inYear && day.count > 0
                            ? 'cursor-pointer hover:scale-125 hover:z-10'
                            : 'cursor-default'
                        } ${isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-[#111318]' : ''}`}
                        style={{
                          backgroundColor: getHeatColor(day.count, day.irDelta, day.inYear),
                        }}
                        aria-label={`${day.dayKey}: ${day.count} course(s)`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom status / hover bar + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06] text-[11px]">
        <div className="min-h-[20px] flex items-center gap-2 text-slate-300">
          {hoveredDay ? (
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span className="font-semibold text-white capitalize">{formattedHoverDate}</span>
              <span className="text-slate-500">·</span>
              {hoveredDay.count === 0 ? (
                <span className="text-slate-500">Aucune course</span>
              ) : (
                <>
                  <span className="font-mono font-bold text-emerald-300">
                    {hoveredDay.count} course{hoveredDay.count > 1 ? 's' : ''}
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      hoveredDay.irDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {hoveredDay.irDelta >= 0 ? `+${hoveredDay.irDelta}` : hoveredDay.irDelta} iR
                  </span>
                  <span className="font-mono text-slate-400">
                    Meilleur : P{hoveredDay.bestFinish}
                  </span>
                  <span className="font-mono text-slate-400">{hoveredDay.incidents}x inc</span>
                  <span className="text-slate-400 truncate max-w-[260px]">
                    ({hoveredDay.tracks.join(', ')})
                  </span>
                </>
              )}
            </div>
          ) : selectedDayKey ? (
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Filtre actif :</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[10.5px]">
                {selectedDayKey}
                <button
                  type="button"
                  onClick={() => onSelectDayKey(null)}
                  className="hover:text-white"
                  title="Effacer le filtre jour"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            </div>
          ) : (
            <span className="text-slate-500">
              Survolez un jour pour les détails · Cliquez sur une case active pour filtrer les courses
            </span>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono">
          <span>Moins</span>
          {[
            'rgba(255, 255, 255, 0.045)',
            'rgba(34, 197, 94, 0.28)',
            'rgba(34, 197, 94, 0.52)',
            'rgba(34, 197, 94, 0.74)',
            '#22c55e',
          ].map((col, idx) => (
            <span
              key={idx}
              className="w-2.5 h-2.5 rounded-[2px] inline-block"
              style={{ backgroundColor: col }}
            />
          ))}
          <span>Plus</span>
        </div>
      </div>
    </section>
  );
};
