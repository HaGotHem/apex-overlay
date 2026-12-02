import React from 'react';
import { Zap } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const BoostBatteryWidget: React.FC<WidgetProps> = ({ telemetry, widgetConfig }) => {
  const p = telemetry.player;
  const s = widgetConfig.settings;
  const showLapDeploy = s.showLapDeploy !== false;
  const showDrsBadge = s.showDrsBadge !== false;
  const showP2pBadge = s.showP2pBadge !== false;

  return (
    <OverlayCard
      title="Boost & Battery"
      badge={
        <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-300">
          <Zap className="w-3 h-3" /> {p.ersDeployMode}
        </span>
      }
    >
      <div className="h-full flex flex-col justify-between gap-2 tabular-nums">
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Batterie ERS</span>
            <span className="font-mono font-bold text-emerald-300">
              {Math.round(p.batteryPct)}%
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${Math.min(100, Math.max(0, p.batteryPct))}%`,
                background: 'linear-gradient(90deg, #22c55e, #00d4ff)',
              }}
            />
          </div>
        </div>

        {showLapDeploy && (
          <div>
            <div className="flex justify-between text-[10px] mb-1">
              <span className="text-slate-400">Déploiement tour</span>
              <span className="font-mono text-cyan-300">{Math.round(p.ersDeployPct)}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-cyan-400"
                style={{ width: `${Math.min(100, Math.max(0, p.ersDeployPct))}%` }}
              />
            </div>
          </div>
        )}

        {(showDrsBadge || showP2pBadge) && (
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
            {showDrsBadge && (
              <div
                className={`rounded py-1 text-center font-bold border ${
                  p.drsStatus === 'active'
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                    : p.drsStatus === 'available'
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-white/[0.04] border-white/10 text-slate-500'
                }`}
              >
                DRS: {p.drsStatus.toUpperCase()}
              </div>
            )}
            {showP2pBadge && (
              <div
                className={`rounded py-1 text-center font-bold border ${
                  p.p2pActive
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300 animate-pulse'
                    : 'bg-white/[0.04] border-white/10 text-slate-300'
                }`}
              >
                P2P: {p.p2pCount}
              </div>
            )}
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
