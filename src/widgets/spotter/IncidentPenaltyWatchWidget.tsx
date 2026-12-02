import React from 'react';
import { AlertOctagon, ShieldAlert } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const IncidentPenaltyWatchWidget: React.FC<WidgetProps> = ({
  telemetry,
  widgetConfig,
}) => {
  const warnThreshold = Number(widgetConfig.settings.warnThreshold ?? 12);
  const showSrHint = widgetConfig.settings.showSrHint !== false;
  const showRepairStatus = widgetConfig.settings.showRepairStatus !== false;

  const p = telemetry.player;
  const s = telemetry.session;
  const pct = Math.min(100, (p.incidents / Math.max(1, p.incidentLimit)) * 100);
  const isDanger = p.incidents >= warnThreshold;
  const hasBlackOrRepair =
    s.activeFlag === 'black' || s.activeFlag === 'repair' || p.pitReqRepairSec > 0;

  const barColor =
    pct >= 80 || hasBlackOrRepair ? '#ef4444' : isDanger ? '#f59e0b' : '#22c55e';

  const srTrend =
    p.incidents <= 2 ? 'SR ++' : p.incidents <= 6 ? 'SR STABLE' : 'SR RISQUE';

  return (
    <OverlayCard
      title="Incidents & Pénalités"
      alertColor={hasBlackOrRepair || isDanger ? barColor : undefined}
      badge={
        <span
          className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
          style={{ backgroundColor: `${barColor}24`, color: barColor }}
        >
          {p.incidents}x / {p.incidentLimit}x
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        {/* Incident Limit Gauge */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Marge avant disqualification</span>
            <span className="font-mono font-bold" style={{ color: barColor }}>
              {Math.max(0, p.incidentLimit - p.incidents)}x restants
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden relative">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: barColor }}
            />
          </div>
        </div>

        {/* Penalty & SR Status */}
        <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
          {showSrHint && (
            <div className="rounded-lg bg-white/[0.04] border border-white/5 px-2.5 py-1.5 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: barColor }} />
              <div>
                <div className="text-[8.5px] text-slate-400 uppercase">Safety Rating</div>
                <div className="font-bold text-slate-100">{srTrend}</div>
              </div>
            </div>
          )}

          {showRepairStatus && (
            <div className="rounded-lg bg-white/[0.04] border border-white/5 px-2.5 py-1.5 flex items-center gap-2">
              <AlertOctagon
                className={`w-4 h-4 shrink-0 ${
                  hasBlackOrRepair ? 'text-red-400 animate-pulse-fast' : 'text-emerald-400'
                }`}
              />
              <div>
                <div className="text-[8.5px] text-slate-400 uppercase">Pénalités / Box</div>
                <div
                  className={`font-bold ${
                    hasBlackOrRepair ? 'text-red-400' : 'text-emerald-300'
                  }`}
                >
                  {p.pitReqRepairSec > 0
                    ? `Répar. ${p.pitReqRepairSec.toFixed(0)}s`
                    : s.activeFlag === 'black'
                    ? 'BLACK FLAG'
                    : 'AUCUNE'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </OverlayCard>
  );
};
