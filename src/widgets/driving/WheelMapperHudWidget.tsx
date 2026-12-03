import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Disc, Gauge, Layers } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import {
  createDefaultMozaGsV2pConfig,
  DASH_PAGE_MAP,
  formatActionSummary,
} from '../../registry/deviceMapperPresets';
import { hexToRgba } from '../../registry/themes';
import type { DeviceMapperRuntimeState } from '../../types/deviceMapper';
import type { WidgetProps } from '../types';

function buildFallbackMapperState(): DeviceMapperRuntimeState {
  const def = createDefaultMozaGsV2pConfig();
  const prof = def.profiles[0];
  return {
    enabled: true,
    bridgeReady: false,
    rawInputOk: false,
    vjoyAvailable: false,
    vjoyDevices: [],
    devices: [],
    activeProfileId: prof.id,
    activeProfilePosition: prof.position,
    activeProfileName: prof.name,
    activeProfileShort: prof.shortName,
    activeProfileColor: prof.color,
    activeDashSlotId: def.activeDashSlotId,
    activeDashPage: def.activeDashPage,
    activeDashName: DASH_PAGE_MAP[def.activeDashPage].label,
    activeProfileSummary: prof.mappings.map((m) => {
      const slot = def.controlSlots.find((s) => s.id === m.controlSlotId);
      return {
        controlSlotId: m.controlSlotId ?? m.id,
        slotName: slot?.name ?? m.label,
        slotShort: slot?.shortName ?? m.shortLabel,
        ruleLabel: m.label,
        shortLabel: m.shortLabel,
        actionSummary: formatActionSummary(m.action),
      };
    }),
    pressedInputs: [],
    lastProfileChangeAt: 0,
    lastDashChangeAt: 0,
    lastActionAt: 0,
    lastEvent: null,
    recentEvents: [],
    learningTarget: null,
  };
}

export const WheelMapperHudWidget: React.FC<WidgetProps> = ({
  config,
  widgetConfig,
  mapperState,
}) => {
  const s = widgetConfig.settings;
  const displayMode = String(s.displayMode ?? 'always');
  const durationMs = Math.max(1000, Math.round(Number(s.displayDurationSec ?? 3.5) * 1000));
  const showControlLegend = s.showControlLegend !== false;
  const showDashBadge = s.showDashBadge !== false;
  const showLastAction = s.showLastAction !== false;
  const unlocked = !config.settings.locked;

  const effectiveState = useMemo(
    () => mapperState ?? buildFallbackMapperState(),
    [mapperState]
  );

  const lastStampRef = useRef<number>(0);
  const [popTriggeredAt, setPopTriggeredAt] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const latestChangeStamp = Math.max(
    effectiveState.lastProfileChangeAt,
    effectiveState.lastDashChangeAt,
    effectiveState.lastActionAt
  );

  useEffect(() => {
    if (latestChangeStamp > 0 && latestChangeStamp !== lastStampRef.current) {
      lastStampRef.current = latestChangeStamp;
      const now = Date.now();
      setPopTriggeredAt(now);
      setNowMs(now);
    }
  }, [latestChangeStamp]);

  useEffect(() => {
    if (displayMode !== 'popup' || popTriggeredAt <= 0) return;
    const timer = window.setInterval(() => {
      const n = Date.now();
      setNowMs(n);
      if (n - popTriggeredAt > durationMs + 150) {
        window.clearInterval(timer);
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [displayMode, popTriggeredAt, durationMs]);

  const elapsed = popTriggeredAt > 0 ? nowMs - popTriggeredAt : Infinity;
  const isPopActive = popTriggeredAt > 0 && elapsed < durationMs;
  const remainingPct = isPopActive ? Math.max(0, 100 - (elapsed / durationMs) * 100) : 0;

  const isPreview = config.settings.mode === 'demo' || unlocked || displayMode === 'always';
  const visible = isPopActive || isPreview;

  const profColor = effectiveState.activeProfileColor || '#ef4444';
  const dashMeta = DASH_PAGE_MAP[effectiveState.activeDashPage] ?? DASH_PAGE_MAP.race;

  const recentActionVisible =
    showLastAction &&
    effectiveState.lastEvent &&
    (Date.now() - effectiveState.lastEvent.timestamp < 3200 || config.settings.mode === 'demo');

  return (
    <div
      className="w-full h-full transition-all duration-200"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(6px)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <OverlayCard noPadding accentColor={profColor} topStripeColor={profColor}>
        <div className="w-full h-full flex flex-col justify-between px-2.5 py-1.5 ov-num">
          <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
            {/* Active Wheel Profile Pill */}
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <div
                className="w-8 h-8 rounded-md flex flex-col items-center justify-center font-black leading-none shrink-0"
                style={{
                  backgroundColor: hexToRgba(profColor, 0.22),
                  border: `1.5px solid ${hexToRgba(profColor, 0.65)}`,
                  color: profColor,
                }}
              >
                <span className="text-[7px] uppercase tracking-wider opacity-80">POS</span>
                <span className="text-sm">{effectiveState.activeProfilePosition}</span>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                  <Disc className="w-2.5 h-2.5" style={{ color: profColor }} />
                  <span>Profil Volant</span>
                  {!effectiveState.enabled && (
                    <span className="px-1 py-[0.5px] rounded bg-amber-500/20 text-amber-300 text-[7.5px]">
                      PAUSE
                    </span>
                  )}
                </div>
                <div className="text-[13px] font-black text-white truncate max-w-[140px]">
                  {effectiveState.activeProfileShort}
                </div>
              </div>
            </div>

            {/* Active Thumb Encoders / Controls Legend */}
            {showControlLegend && (
              <div className="flex-1 min-w-0 flex items-center justify-center gap-1 overflow-hidden">
                {effectiveState.activeProfileSummary.slice(0, 4).map((item) => (
                  <div
                    key={item.controlSlotId}
                    className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/[0.08] flex flex-col items-center justify-center min-w-[54px] max-w-[78px]"
                    title={`${item.slotName} → ${item.actionSummary}`}
                  >
                    <span className="text-[8px] font-mono text-slate-400 leading-none truncate max-w-full">
                      {item.slotShort}
                    </span>
                    <span className="text-[10px] font-extrabold text-slate-100 leading-tight mt-0.5 truncate max-w-full">
                      {item.shortLabel || item.ruleLabel}
                    </span>
                  </div>
                ))}
                {effectiveState.activeProfileSummary.length === 0 && (
                  <span className="text-[10px] text-slate-500 italic">Aucune commande mappée</span>
                )}
              </div>
            )}

            {/* Right: Active Dash Page & Last Trigger */}
            <div className="flex flex-col items-end justify-center gap-0.5 shrink-0">
              {showDashBadge && (
                <div
                  className="px-1.5 py-0.5 rounded flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider"
                  style={{
                    backgroundColor: hexToRgba(dashMeta.color, 0.2),
                    border: `1px solid ${hexToRgba(dashMeta.color, 0.5)}`,
                    color: dashMeta.color,
                  }}
                >
                  <Layers className="w-2.5 h-2.5" />
                  <span>{dashMeta.shortLabel}</span>
                </div>
              )}
              {recentActionVisible && effectiveState.lastEvent ? (
                <span className="text-[9px] font-mono text-slate-300 truncate max-w-[125px] flex items-center gap-1">
                  <Gauge className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
                  {effectiveState.lastEvent.title}
                </span>
              ) : (
                <span className="text-[8.5px] font-mono text-slate-500">
                  {effectiveState.devices.length > 0
                    ? `${effectiveState.devices.length} HID actif`
                    : 'Moza GS V2P'}
                </span>
              )}
            </div>
          </div>

          {displayMode === 'popup' && (
            <div className="w-full h-[2.5px] rounded-full bg-white/10 overflow-hidden mt-1 shrink-0">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: isPopActive ? `${remainingPct}%` : '100%',
                  backgroundColor: profColor,
                  opacity: isPopActive ? 1 : 0.35,
                }}
              />
            </div>
          )}
        </div>
      </OverlayCard>
    </div>
  );
};
