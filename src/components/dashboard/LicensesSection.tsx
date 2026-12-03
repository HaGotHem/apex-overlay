import React from 'react';
import { Award, Car, Compass, Flag, Shield, Trophy } from 'lucide-react';
import {
  LICENSE_CATEGORY_META,
  LICENSE_CATEGORY_ORDER,
  LICENSE_CLASS_COLORS,
  type LicenseCategory,
  type LicenseClass,
  type LicenseProfile,
} from '../../types/dashboard';

interface LicensesSectionProps {
  licenses: Record<LicenseCategory, LicenseProfile>;
  selectedCategory: LicenseCategory | 'all';
  onSelectCategory: (cat: LicenseCategory | 'all') => void;
}

const CATEGORY_ICON: Record<LicenseCategory, React.ReactNode> = {
  sports_car: <Car className="w-3.5 h-3.5" />,
  formula_car: <Trophy className="w-3.5 h-3.5" />,
  oval: <Compass className="w-3.5 h-3.5" />,
  dirt_road: <Flag className="w-3.5 h-3.5" />,
  dirt_oval: <Award className="w-3.5 h-3.5" />,
};

const CLASS_LABELS: Record<LicenseClass, string> = {
  R: 'Rookie',
  D: 'Classe D',
  C: 'Classe C',
  B: 'Classe B',
  A: 'Classe A',
  P: 'Pro',
};

const Sparkline: React.FC<{ values: number[]; color: string }> = ({ values, color }) => {
  if (!values || values.length < 2) {
    return <div className="h-6 w-20 flex items-end justify-end text-[9px] text-slate-600 font-mono">—</div>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(10, max - min);
  const w = 80;
  const h = 24;
  const pts = values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * (w - 4) + 2;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const lastX = (w - 2).toFixed(1);
  const lastY = (h - 3 - ((values[values.length - 1] - min) / span) * (h - 6)).toFixed(1);

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
        opacity={0.9}
      />
      <circle cx={lastX} cy={lastY} r="2.2" fill={color} />
    </svg>
  );
};

export const LicensesSection: React.FC<LicensesSectionProps> = ({
  licenses,
  selectedCategory,
  onSelectCategory,
}) => {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded-md bg-red-600 text-white text-xs font-black flex items-center justify-center shrink-0">
            1
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white tracking-tight">Licences</h2>
            <p className="text-[11px] text-slate-400 truncate">
              Classe, Safety Rating et iRating pour chaque discipline iRacing
            </p>
          </div>
        </div>

        {selectedCategory !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-semibold text-slate-200 transition-colors shrink-0"
          >
            Tout afficher
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {LICENSE_CATEGORY_ORDER.map((cat) => {
          const prof = licenses[cat];
          const meta = LICENSE_CATEGORY_META[cat];
          const classColor = LICENSE_CLASS_COLORS[prof.licenseClass] ?? '#dc2626';
          const isSelected = selectedCategory === cat;
          const srPct = Math.max(0, Math.min(100, (prof.safetyRating / 4.99) * 100));
          const irDelta = prof.iRatingDelta ?? 0;
          const srDelta = prof.srDelta ?? 0;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(isSelected ? 'all' : cat)}
              className={`group text-left rounded-lg bg-[#111318] border transition-all overflow-hidden flex flex-col ${
                isSelected
                  ? 'border-red-500/70 ring-1 ring-red-500/30 bg-[#151820]'
                  : 'border-white/[0.08] hover:border-white/[0.18] hover:bg-[#14171e]'
              }`}
            >
              {/* Top official license class bar */}
              <div className="h-[3px] w-full" style={{ backgroundColor: classColor }} />

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                {/* Header: category + license class badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                      <span style={{ color: meta.color }}>{CATEGORY_ICON[cat]}</span>
                      <span className="truncate">{meta.label}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {CLASS_LABELS[prof.licenseClass]}
                    </div>
                  </div>

                  <span
                    className="px-2 py-0.5 rounded text-[11px] font-black tracking-wide shrink-0 tabular-nums"
                    style={{
                      backgroundColor: classColor,
                      color: prof.licenseClass === 'C' ? '#0b0e14' : '#ffffff',
                      border: prof.licenseClass === 'P' ? '1px solid rgba(255,255,255,0.2)' : undefined,
                    }}
                  >
                    {prof.licenseClass === 'P' ? 'PRO' : prof.licenseClass}
                  </span>
                </div>

                {/* iRating + Sparkline */}
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <div className="text-[9.5px] uppercase tracking-wider font-semibold text-slate-500">
                      iRating
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
                      <span className="text-xl font-black text-white leading-none font-mono">
                        {prof.iRating > 0 ? prof.iRating.toLocaleString('fr-FR') : '—'}
                      </span>
                      {irDelta !== 0 && (
                        <span
                          className={`text-[11px] font-bold font-mono ${
                            irDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {irDelta > 0 ? `+${irDelta}` : irDelta}
                        </span>
                      )}
                    </div>
                  </div>
                  <Sparkline values={prof.iRatingHistory} color={meta.color} />
                </div>

                {/* Safety Rating + Progress bar 0.00 -> 4.99 */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="flex items-center gap-1 text-slate-400 font-semibold">
                      <Shield className="w-3 h-3" style={{ color: classColor }} />
                      SR {prof.safetyRating.toFixed(2)}
                    </span>
                    {srDelta !== 0 && (
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          srDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {srDelta > 0 ? `+${srDelta.toFixed(2)}` : srDelta.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <div className="relative h-1.5 w-full rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${srPct}%`, backgroundColor: classColor }}
                    />
                    {/* Promotion/Demotion thresholds 2.0, 3.0, 4.0 */}
                    {[40, 60, 80].map((mark) => (
                      <span
                        key={mark}
                        className="absolute top-0 bottom-0 w-px bg-black/60"
                        style={{ left: `${mark}%` }}
                      />
                    ))}
                  </div>
                </div>

                {/* Footer summary */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>{prof.racesCount} courses</span>
                  <span>
                    {prof.winsCount}V · {prof.podiumsCount}P
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
