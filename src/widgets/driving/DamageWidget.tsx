import React from 'react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

function dmgColor(val: number): string {
  if (val <= 0.05) return '#22c55e';
  if (val <= 0.35) return '#f59e0b';
  return '#ef4444';
}

export const DamageWidget: React.FC<WidgetProps> = ({ telemetry, config, widgetConfig }) => {
  const p = telemetry.player;
  const d = p.damage;
  const hasAny =
    d.front > 0.05 || d.rear > 0.05 || d.left > 0.05 || d.right > 0.05 || p.pitReqRepairSec > 0 || p.pitOptRepairSec > 0;

  return (
    <OverlayCard
      title="Damage"
      accentColor={hasAny ? '#f59e0b' : config.settings.accentColor}
      opacity={widgetConfig.opacity}
      badge={
        <span
          className={`text-[10px] font-mono font-bold ${
            p.pitReqRepairSec > 0 ? 'text-red-400' : hasAny ? 'text-amber-300' : 'text-emerald-400'
          }`}
        >
          {p.pitReqRepairSec > 0 ? 'MEATBALL' : hasAny ? 'MINOR' : 'CLEAN'}
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between items-center tabular-nums">
        {/* Top-down stylized racecar SVG */}
        <svg viewBox="0 0 100 135" className="w-28 h-32">
          {/* Front bumper */}
          <path d="M28 18 Q50 5 72 18 L68 32 L32 32 Z" fill={dmgColor(d.front)} opacity="0.85" />
          {/* Left sidepod */}
          <rect x="20" y="34" width="12" height="62" rx="4" fill={dmgColor(d.left)} opacity="0.85" />
          {/* Right sidepod */}
          <rect x="68" y="34" width="12" height="62" rx="4" fill={dmgColor(d.right)} opacity="0.85" />
          {/* Cockpit / Engine core */}
          <rect x="34" y="34" width="32" height="62" rx="8" fill={dmgColor(d.engine)} opacity="0.55" stroke="#94a3b8" strokeWidth="1" />
          {/* Rear wing / bumper */}
          <path d="M26 98 L74 98 L70 120 Q50 126 30 120 Z" fill={dmgColor(d.rear)} opacity="0.85" />
          {/* Wheels */}
          <rect x="14" y="24" width="7" height="20" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
          <rect x="79" y="24" width="7" height="20" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
          <rect x="14" y="86" width="7" height="20" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
          <rect x="79" y="86" width="7" height="20" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
        </svg>

        <div className="w-full grid grid-cols-2 gap-1.5 font-mono text-[10px]">
          <div className="rounded bg-white/[0.04] px-2 py-1 text-center">
            <div className="text-[8px] text-slate-400">OBLIGATOIRE</div>
            <div className={`font-bold ${p.pitReqRepairSec > 0 ? 'text-red-400' : 'text-slate-200'}`}>
              {p.pitReqRepairSec.toFixed(0)}s
            </div>
          </div>
          <div className="rounded bg-white/[0.04] px-2 py-1 text-center">
            <div className="text-[8px] text-slate-400">OPTIONNEL</div>
            <div className={`font-bold ${p.pitOptRepairSec > 0 ? 'text-amber-300' : 'text-slate-200'}`}>
              {p.pitOptRepairSec.toFixed(0)}s
            </div>
          </div>
        </div>
      </div>
    </OverlayCard>
  );
};
