import React, { useMemo } from 'react';
import gt3GsWheel from '../../assets/wheels/gt3-gs.png';
import { GSV2P_ROTARY_KNOBS } from '../../registry/deviceMapperPresets';
import { hexToRgba } from '../../registry/themes';
import type {
  DeviceMapperConfig,
  DeviceMapperRuntimeState,
} from '../../types/deviceMapper';

interface MozaGsV2pInteractiveWheelProps {
  config: DeviceMapperConfig;
  runtimeState: DeviceMapperRuntimeState;
  onCycleProfile: () => void;
  onCycleDash: () => void;
  onSimulateSlot: (slotId: string) => void;
}

export const MozaGsV2pInteractiveWheel: React.FC<MozaGsV2pInteractiveWheelProps> = ({
  config,
  runtimeState,
  onCycleProfile,
  onCycleDash,
  onSimulateSlot,
}) => {
  const activeProfileId = runtimeState.activeProfileId || config.activeProfileId;
  const activeDashSlotId = runtimeState.activeDashSlotId || config.activeDashSlotId;
  const activeProfile =
    config.profiles.find((p) => p.id === activeProfileId) ?? config.profiles[0];
  const activeDashSlot =
    config.dashRotary.slots.find((s) => s.id === activeDashSlotId) ??
    config.dashRotary.slots[0];

  const pressedSet = useMemo(
    () => new Set(runtimeState.pressedInputs ?? []),
    [runtimeState.pressedInputs]
  );

  const activeMappingBySlot = useMemo(() => {
    const map = new Map<string, { label: string; shortLabel: string }>();
    for (const rule of [...(activeProfile?.mappings ?? []), ...(config.globalMappings ?? [])]) {
      if (rule.enabled && rule.controlSlotId && !map.has(rule.controlSlotId)) {
        map.set(rule.controlSlotId, {
          label: rule.label,
          shortLabel: rule.shortLabel || rule.label,
        });
      }
    }
    return map;
  }, [activeProfile, config.globalMappings]);

  const isSlotPressed = (slotId: string): boolean => {
    const slot = config.controlSlots.find((s) => s.id === slotId);
    if (!slot?.input) return false;
    return pressedSet.has(`${slot.input.deviceId}::${slot.input.inputKey}`);
  };

  const thumbSlots = [
    { id: 'left_thumb_up', side: 'left', arrow: '▲', top: '26%', left: '6%' },
    { id: 'left_thumb_down', side: 'left', arrow: '▼', top: '42%', left: '6%' },
    { id: 'right_thumb_up', side: 'right', arrow: '▲', top: '26%', right: '6%' },
    { id: 'right_thumb_down', side: 'right', arrow: '▼', top: '42%', right: '6%' },
  ] as const;

  const extraButtons = config.controlSlots.filter(
    (s) =>
      !s.id.includes('thumb') &&
      s.xPct !== undefined &&
      s.yPct !== undefined &&
      (Boolean(s.input) || activeMappingBySlot.has(s.id))
  );

  return (
    <div className="rounded-xl bg-[#0c0e13] border border-white/10 p-3 space-y-2.5">
      <div className="flex items-center justify-between text-[10.5px]">
        <span className="font-bold uppercase tracking-wider text-slate-300">
          MOZA GS V2P · Vue Interactive
        </span>
        <span className="text-[10px] font-mono text-slate-400">
          Cliquer pour simuler
        </span>
      </div>

      <div className="relative w-full aspect-[4/3] max-w-[400px] mx-auto select-none overflow-hidden rounded-lg bg-gradient-to-b from-[#141720] to-[#08090c] border border-white/[0.06]">
        <img
          src={gt3GsWheel}
          alt="Moza GS V2P Steering Wheel"
          className="w-full h-full object-contain pointer-events-none scale-[1.06]"
          draggable={false}
        />

        {/* Thumb Encoder Floating Live Tags */}
        {thumbSlots.map((th) => {
          const mapped = activeMappingBySlot.get(th.id);
          const pressed = isSlotPressed(th.id);
          const slot = config.controlSlots.find((s) => s.id === th.id);
          const calibrated = Boolean(slot?.input);
          const col = activeProfile?.color ?? '#ef4444';

          return (
            <button
              key={th.id}
              type="button"
              onClick={() => onSimulateSlot(th.id)}
              style={{
                top: th.top,
                left: 'left' in th ? th.left : undefined,
                right: 'right' in th ? th.right : undefined,
                borderColor: pressed
                  ? '#ffffff'
                  : mapped
                  ? hexToRgba(col, 0.75)
                  : 'rgba(255,255,255,0.16)',
                backgroundColor: pressed
                  ? hexToRgba(col, 0.7)
                  : mapped
                  ? 'rgba(10,12,18,0.88)'
                  : 'rgba(10,12,18,0.68)',
              }}
              title={
                mapped
                  ? `${slot?.name ?? th.id} → ${mapped.label} (${calibrated ? slot?.input?.label : 'non calibré'})`
                  : `${slot?.name ?? th.id} (non mappé sur ce profil)`
              }
              className="absolute px-2 py-0.5 rounded-md border text-[9.5px] font-mono font-bold shadow-lg transition-transform hover:scale-105 active:scale-95 flex items-center gap-1"
            >
              <span style={{ color: col }}>{th.arrow}</span>
              <span className={mapped ? 'text-white' : 'text-slate-500'}>
                {mapped ? mapped.shortLabel : th.side === 'left' ? 'TH.L' : 'TH.R'}
              </span>
            </button>
          );
        })}

        {/* Calibrated / Mapped Button Hotspots */}
        {extraButtons.map((slot) => {
          const mapped = activeMappingBySlot.get(slot.id);
          const pressed = isSlotPressed(slot.id);
          const col = mapped ? activeProfile?.color ?? '#38bdf8' : '#22c55e';
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => onSimulateSlot(slot.id)}
              style={{
                left: `${slot.xPct}%`,
                top: `${slot.yPct}%`,
                transform: 'translate(-50%, -50%)',
                backgroundColor: pressed ? col : 'rgba(10,12,18,0.86)',
                borderColor: pressed ? '#ffffff' : col,
              }}
              title={`${slot.name}${mapped ? ` → ${mapped.label}` : ''}`}
              className="absolute px-1.5 py-[1px] rounded border text-[8.5px] font-mono font-black text-white shadow transition-transform hover:scale-110"
            >
              {mapped ? mapped.shortLabel : slot.shortName}
            </button>
          );
        })}

        {/* 5 Front Rotary Knobs */}
        {GSV2P_ROTARY_KNOBS.map((knob) => {
          const isProfileKnob = config.profileRotary.visualKnobId === knob.id;
          const isDashKnob = config.dashRotary.visualKnobId === knob.id;
          const activeColor = isProfileKnob
            ? activeProfile?.color ?? '#ef4444'
            : isDashKnob
            ? activeDashSlot?.color ?? '#38bdf8'
            : null;

          const badgeText = isProfileKnob
            ? `P${activeProfile?.position ?? 1}`
            : isDashKnob
            ? `D${activeDashSlot?.position ?? 1}`
            : null;

          return (
            <button
              key={knob.id}
              type="button"
              onClick={() => {
                if (isProfileKnob) onCycleProfile();
                else if (isDashKnob) onCycleDash();
              }}
              style={{
                left: `${knob.xPct}%`,
                top: `${knob.yPct}%`,
                transform: 'translate(-50%, -50%)',
                borderColor: activeColor ?? 'rgba(255,255,255,0.2)',
                backgroundColor: activeColor
                  ? hexToRgba(activeColor, 0.3)
                  : 'rgba(12,14,20,0.45)',
                boxShadow: activeColor ? `0 0 14px ${hexToRgba(activeColor, 0.7)}` : undefined,
              }}
              title={
                isProfileKnob
                  ? `${knob.label} — Sélecteur Profils (Cliquer pour passer au suivant)`
                  : isDashKnob
                  ? `${knob.label} — Sélecteur Dash (Cliquer pour passer au suivant)`
                  : knob.label
              }
              className={`absolute rounded-full border-2 flex items-center justify-center transition-all ${
                activeColor
                  ? 'w-11 h-11 cursor-pointer hover:scale-110'
                  : 'w-8 h-8 opacity-55 hover:opacity-90 cursor-default'
              }`}
            >
              {badgeText && (
                <span
                  className="px-1.5 py-[1px] rounded text-[9.5px] font-black text-black shadow"
                  style={{ backgroundColor: activeColor ?? '#ffffff' }}
                >
                  {badgeText}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Dual-Rotary Status Pills */}
      <div className="grid grid-cols-2 gap-2 text-[10.5px]">
        <button
          type="button"
          onClick={onCycleProfile}
          className="p-2 rounded-lg bg-black/40 border text-left hover:bg-white/[0.04] transition-colors"
          style={{ borderColor: hexToRgba(activeProfile?.color ?? '#ef4444', 0.45) }}
          title="Cliquer pour tester la position suivante du Rotary Profil"
        >
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Rotary 1 · Profil Volant
          </div>
          <div
            className="font-black truncate mt-0.5"
            style={{ color: activeProfile?.color ?? '#ef4444' }}
          >
            Pos {activeProfile?.position ?? 1} · {activeProfile?.shortName ?? '--'}
          </div>
        </button>

        <button
          type="button"
          onClick={onCycleDash}
          className="p-2 rounded-lg bg-black/40 border text-left hover:bg-white/[0.04] transition-colors"
          style={{ borderColor: hexToRgba(activeDashSlot?.color ?? '#38bdf8', 0.45) }}
          title="Cliquer pour tester la position suivante du Rotary Dash"
        >
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Rotary 2 · Dash / DDU
          </div>
          <div
            className="font-black truncate mt-0.5"
            style={{ color: activeDashSlot?.color ?? '#38bdf8' }}
          >
            Pos {activeDashSlot?.position ?? 1} · {activeDashSlot?.shortName ?? '--'}
          </div>
        </button>
      </div>
    </div>
  );
};
