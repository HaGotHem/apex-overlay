import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Copy,
  Disc,
  Download,
  Eye,
  EyeOff,
  Gamepad2,
  Layers,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  createDefaultMozaGsV2pConfig,
  DASH_PAGE_LIST,
  DASH_PAGE_MAP,
  GSV2P_ROTARY_KNOBS,
  IRACING_ACTION_PRESETS,
  normalizeDeviceMapperConfig,
  WHEEL_PROFILE_COLORS,
} from '../../registry/deviceMapperPresets';
import { hexToRgba } from '../../registry/themes';
import type {
  ControlMappingRule,
  DashPageId,
  DashRotarySlot,
  DashRotaryTarget,
  DeviceMapperConfig,
  DeviceMapperRuntimeState,
  IracingPitAction,
  LearnTargetDescriptor,
  MapperOutputAction,
  MfmModuleChoice,
  PhysicalInputRef,
  RotaryHardwareMode,
  WheelProfile,
} from '../../types/deviceMapper';
import type { LayoutProfile } from '../../types/overlay';
import { KeyComboRecorder } from './KeyComboRecorder';
import { MozaGsV2pInteractiveWheel } from './MozaGsV2pInteractiveWheel';

interface DeviceMapperViewProps {
  layoutProfiles: LayoutProfile[];
  wheelHudEnabled: boolean;
  onToggleWheelHud: () => void;
}

type MapperSubTab = 'profiles' | 'dash' | 'global' | 'guide';

const STORAGE_FALLBACK_KEY = 'apex-device-mapper-preview-v1';

function buildPreviewRuntimeState(cfg: DeviceMapperConfig): DeviceMapperRuntimeState {
  const prof = cfg.profiles.find((p) => p.id === cfg.activeProfileId) ?? cfg.profiles[0];
  const dashSlot =
    cfg.dashRotary.slots.find((s) => s.id === cfg.activeDashSlotId) ?? cfg.dashRotary.slots[0];
  return {
    enabled: cfg.enabled,
    bridgeReady: false,
    rawInputOk: false,
    vjoyAvailable: false,
    vjoyDevices: [],
    devices: [],
    activeProfileId: prof?.id ?? '',
    activeProfilePosition: prof?.position ?? 1,
    activeProfileName: prof?.name ?? 'Pos 1',
    activeProfileShort: prof?.shortName ?? 'P1',
    activeProfileColor: prof?.color ?? '#ef4444',
    activeDashSlotId: dashSlot?.id ?? '',
    activeDashPage: cfg.activeDashPage,
    activeDashName: dashSlot?.name ?? DASH_PAGE_MAP[cfg.activeDashPage].label,
    activeProfileSummary: [],
    pressedInputs: [],
    lastProfileChangeAt: 0,
    lastDashChangeAt: 0,
    lastActionAt: 0,
    lastEvent: null,
    recentEvents: [],
    learningTarget: null,
  };
}

function isSameLearnTarget(
  a: LearnTargetDescriptor | null,
  b: LearnTargetDescriptor
): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'control_slot' && b.kind === 'control_slot') return a.slotId === b.slotId;
  if (a.kind === 'profile_selector' && b.kind === 'profile_selector') {
    return a.profileId === b.profileId;
  }
  if (a.kind === 'profile_encoder' && b.kind === 'profile_encoder') {
    return a.direction === b.direction;
  }
  if (a.kind === 'dash_selector' && b.kind === 'dash_selector') return a.slotId === b.slotId;
  if (a.kind === 'dash_encoder' && b.kind === 'dash_encoder') return a.direction === b.direction;
  if (a.kind === 'rule_raw' && b.kind === 'rule_raw') {
    return a.ruleId === b.ruleId && a.scope === b.scope && a.profileId === b.profileId;
  }
  return false;
}

function applyLearnedInputToConfig(
  cfg: DeviceMapperConfig,
  target: LearnTargetDescriptor,
  input: PhysicalInputRef
): DeviceMapperConfig {
  if (target.kind === 'control_slot') {
    return {
      ...cfg,
      controlSlots: cfg.controlSlots.map((s) =>
        s.id === target.slotId ? { ...s, input } : s
      ),
    };
  }
  if (target.kind === 'profile_selector') {
    return {
      ...cfg,
      profiles: cfg.profiles.map((p) =>
        p.id === target.profileId ? { ...p, selectorInput: input } : p
      ),
    };
  }
  if (target.kind === 'profile_encoder') {
    return {
      ...cfg,
      profileRotary: {
        ...cfg.profileRotary,
        [target.direction === 'prev' ? 'prevInput' : 'nextInput']: input,
      },
    };
  }
  if (target.kind === 'dash_selector') {
    return {
      ...cfg,
      dashRotary: {
        ...cfg.dashRotary,
        slots: cfg.dashRotary.slots.map((s) =>
          s.id === target.slotId ? { ...s, selectorInput: input } : s
        ),
      },
    };
  }
  if (target.kind === 'dash_encoder') {
    return {
      ...cfg,
      dashRotary: {
        ...cfg.dashRotary,
        [target.direction === 'prev' ? 'prevInput' : 'nextInput']: input,
      },
    };
  }
  if (target.kind === 'rule_raw') {
    if (target.scope === 'global') {
      return {
        ...cfg,
        globalMappings: cfg.globalMappings.map((r) =>
          r.id === target.ruleId ? { ...r, rawInput: input } : r
        ),
      };
    }
    return {
      ...cfg,
      profiles: cfg.profiles.map((p) =>
        p.id === target.profileId
          ? {
              ...p,
              mappings: p.mappings.map((r) =>
                r.id === target.ruleId ? { ...r, rawInput: input } : r
              ),
            }
          : p
      ),
    };
  }
  return cfg;
}

interface RuleRowProps {
  rule: ControlMappingRule;
  scope: 'profile' | 'global';
  profileId?: string;
  controlSlots: DeviceMapperConfig['controlSlots'];
  layoutProfiles: LayoutProfile[];
  learnTarget: LearnTargetDescriptor | null;
  bindCountdownId: string | null;
  bindCountdownSec: number;
  onUpdate: (patch: Partial<ControlMappingRule>) => void;
  onDelete: () => void;
  onStartLearn: (t: LearnTargetDescriptor) => void;
  onTestInstant: (action: MapperOutputAction, label: string) => void;
  onStartBindDelay: (ruleId: string, action: MapperOutputAction, label: string) => void;
}

const MappingRuleRow: React.FC<RuleRowProps> = ({
  rule,
  scope,
  profileId,
  controlSlots,
  layoutProfiles,
  learnTarget,
  bindCountdownId,
  bindCountdownSec,
  onUpdate,
  onDelete,
  onStartLearn,
  onTestInstant,
  onStartBindDelay,
}) => {
  const rawLearnDesc: LearnTargetDescriptor = {
    kind: 'rule_raw',
    scope,
    profileId,
    ruleId: rule.id,
  };
  const isLearningRaw = isSameLearnTarget(learnTarget, rawLearnDesc);
  const isCounting = bindCountdownId === rule.id;

  const setActionKind = (kind: MapperOutputAction['kind']) => {
    if (kind === 'keyboard') {
      onUpdate({
        action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad1'], mode: 'pulse', durationMs: 45, repeat: 1 },
      });
    } else if (kind === 'vjoy') {
      onUpdate({ action: { kind: 'vjoy', device: 1, button: 1, mode: 'pulse', durationMs: 45 } });
    } else if (kind === 'iracing_pit') {
      onUpdate({ action: { kind: 'iracing_pit', pitAction: 'auto_fuel' } });
    } else if (kind === 'dash_page') {
      onUpdate({ action: { kind: 'dash_page', page: 'race' } });
    } else if (kind === 'dash_page_step') {
      onUpdate({ action: { kind: 'dash_page_step', direction: 'next' } });
    } else if (kind === 'dash_mfm') {
      onUpdate({ action: { kind: 'dash_mfm', side: 'left', module: 'cycle' } });
    } else if (kind === 'layout_profile') {
      onUpdate({
        action: { kind: 'layout_profile', profileId: layoutProfiles[0]?.id ?? 'sprint' },
      });
    } else if (kind === 'dash_url') {
      onUpdate({ action: { kind: 'dash_url', url: 'http://127.0.0.1:8888' } });
    } else if (kind === 'overlay_cmd') {
      onUpdate({ action: { kind: 'overlay_cmd', cmd: 'toggle_visibility' } });
    } else if (kind === 'wheel_profile_step') {
      onUpdate({ action: { kind: 'wheel_profile_step', direction: 'next' } });
    }
  };

  return (
    <div
      className={`rounded-lg border p-2.5 space-y-2 transition-colors ${
        rule.enabled
          ? 'bg-black/35 border-white/[0.09]'
          : 'bg-black/20 border-white/[0.04] opacity-60'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="checkbox"
          checked={rule.enabled}
          onChange={(e) => onUpdate({ enabled: e.target.checked })}
          className="accent-emerald-400 w-3.5 h-3.5 cursor-pointer shrink-0"
          title="Activer / désactiver cette règle"
        />

        <input
          type="text"
          value={rule.label}
          onChange={(e) => onUpdate({ label: e.target.value })}
          placeholder="Nom de l'action..."
          className="flex-1 min-w-[130px] px-2 py-1 rounded bg-black/50 border border-white/10 text-xs font-semibold text-white"
        />

        <input
          type="text"
          value={rule.shortLabel}
          onChange={(e) => onUpdate({ shortLabel: e.target.value.slice(0, 10) })}
          placeholder="Tag HUD"
          title="Libellé court affiché sur le volant & HUD"
          className="w-20 px-2 py-1 rounded bg-black/50 border border-white/10 text-[11px] font-mono font-bold text-amber-300"
        />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onStartBindDelay(rule.id, rule.action, rule.label)}
            className={`px-2 py-1 rounded text-[10.5px] font-bold border flex items-center gap-1 ${
              isCounting
                ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/35 text-cyan-200'
            }`}
            title="Envoie l'action dans 3 secondes (pratique pour cliquer sur Assign dans iRacing)"
          >
            <Timer className="w-3 h-3" />
            {isCounting ? `${bindCountdownSec}s...` : 'Bind 3s'}
          </button>

          <button
            type="button"
            onClick={() => onTestInstant(rule.action, rule.label)}
            className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10.5px] font-semibold text-slate-200 flex items-center gap-1"
            title="Tester immédiatement"
          >
            <Play className="w-3 h-3 text-emerald-400" /> Test
          </button>

          <button
            type="button"
            onClick={onDelete}
            className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
            title="Supprimer cette règle"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-2 items-start text-[11px]">
        {/* Trigger Source */}
        <div className="space-y-1">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Déclencheur Volant
          </div>
          <div className="flex items-center gap-1">
            <select
              value={rule.rawInput ? '__raw__' : rule.controlSlotId ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '__raw__') {
                  onStartLearn(rawLearnDesc);
                } else {
                  onUpdate({ controlSlotId: v || undefined, rawInput: null });
                }
              }}
              className="flex-1 min-w-0 px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100"
            >
              <option value="" className="bg-[#0b0e14]">
                -- Choisir commande --
              </option>
              {controlSlots.map((slot) => (
                <option key={slot.id} value={slot.id} className="bg-[#0b0e14]">
                  {slot.name} {slot.input ? `(${slot.input.label})` : '(à calibrer)'}
                </option>
              ))}
              {rule.rawInput && (
                <option value="__raw__" className="bg-[#0b0e14]">
                  Entrée directe : {rule.rawInput.label}
                </option>
              )}
            </select>

            <button
              type="button"
              onClick={() => onStartLearn(rawLearnDesc)}
              className={`px-2 py-1 rounded font-mono text-[10px] border shrink-0 ${
                isLearningRaw
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                  : 'bg-white/[0.05] hover:bg-white/10 border-white/10 text-slate-300'
              }`}
              title="Capturer directement un bouton physique"
            >
              {isLearningRaw ? 'Appuyez...' : 'Learn'}
            </button>
          </div>
        </div>

        {/* Output Action */}
        <div className="space-y-1">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Sortie / Action
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={rule.action.kind}
              onChange={(e) => setActionKind(e.target.value as MapperOutputAction['kind'])}
              className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100 font-semibold"
            >
              <option value="keyboard" className="bg-[#0b0e14]">Clavier (iRacing DirectInput)</option>
              <option value="vjoy" className="bg-[#0b0e14]">vJoy Bouton Virtuel</option>
              <option value="iracing_pit" className="bg-[#0b0e14]">Commande Pit iRacing SDK</option>
              <option value="dash_page" className="bg-[#0b0e14]">Aller à Page Dash</option>
              <option value="dash_page_step" className="bg-[#0b0e14]">Page Dash Suiv/Préc</option>
              <option value="dash_mfm" className="bg-[#0b0e14]">Module MFM Dashboard</option>
              <option value="layout_profile" className="bg-[#0b0e14]">Profil Overlays</option>
              <option value="dash_url" className="bg-[#0b0e14]">Dash Web / SimHub URL</option>
              <option value="wheel_profile_step" className="bg-[#0b0e14]">Profil Volant Suiv/Préc</option>
              <option value="overlay_cmd" className="bg-[#0b0e14]">Commande Overlays</option>
            </select>

            {rule.action.kind === 'keyboard' && (
              <>
                <div className="flex-1 min-w-[190px]">
                  <KeyComboRecorder
                    keys={rule.action.keys}
                    onChange={(nextKeys) =>
                      onUpdate({
                        action: {
                          ...(rule.action as Extract<MapperOutputAction, { kind: 'keyboard' }>),
                          keys: nextKeys,
                        },
                      })
                    }
                  />
                </div>
                <select
                  value={rule.action.mode}
                  onChange={(e) =>
                    onUpdate({
                      action: {
                        ...(rule.action as Extract<MapperOutputAction, { kind: 'keyboard' }>),
                        mode: e.target.value as 'pulse' | 'hold',
                      },
                    })
                  }
                  className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-200"
                >
                  <option value="pulse" className="bg-[#0b0e14]">Impulsion (Pulse)</option>
                  <option value="hold" className="bg-[#0b0e14]">Maintenu (Hold)</option>
                </select>
                {rule.action.mode === 'pulse' && (
                  <input
                    type="number"
                    min={15}
                    max={400}
                    step={5}
                    value={rule.action.durationMs ?? 45}
                    onChange={(e) =>
                      onUpdate({
                        action: {
                          ...(rule.action as Extract<MapperOutputAction, { kind: 'keyboard' }>),
                          durationMs: Number(e.target.value) || 45,
                        },
                      })
                    }
                    className="w-16 px-1.5 py-1 rounded bg-black/50 border border-white/10 font-mono text-right text-slate-200"
                    title="Durée d'impulsion (ms)"
                  />
                )}
              </>
            )}

            {rule.action.kind === 'vjoy' && (
              <>
                <label className="flex items-center gap-1 text-slate-300">
                  <span>Dev</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={rule.action.device}
                    onChange={(e) =>
                      onUpdate({
                        action: {
                          ...(rule.action as Extract<MapperOutputAction, { kind: 'vjoy' }>),
                          device: Math.max(1, Math.min(16, Number(e.target.value) || 1)),
                        },
                      })
                    }
                    className="w-12 px-1.5 py-1 rounded bg-black/50 border border-white/10 font-mono text-white"
                  />
                </label>
                <label className="flex items-center gap-1 text-slate-300">
                  <span>Btn</span>
                  <input
                    type="number"
                    min={1}
                    max={128}
                    value={rule.action.button}
                    onChange={(e) =>
                      onUpdate({
                        action: {
                          ...(rule.action as Extract<MapperOutputAction, { kind: 'vjoy' }>),
                          button: Math.max(1, Math.min(128, Number(e.target.value) || 1)),
                        },
                      })
                    }
                    className="w-14 px-1.5 py-1 rounded bg-black/50 border border-white/10 font-mono text-white"
                  />
                </label>
                <select
                  value={rule.action.mode}
                  onChange={(e) =>
                    onUpdate({
                      action: {
                        ...(rule.action as Extract<MapperOutputAction, { kind: 'vjoy' }>),
                        mode: e.target.value as 'pulse' | 'hold',
                      },
                    })
                  }
                  className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-200"
                >
                  <option value="pulse" className="bg-[#0b0e14]">Pulse</option>
                  <option value="hold" className="bg-[#0b0e14]">Hold</option>
                </select>
              </>
            )}

            {rule.action.kind === 'iracing_pit' && (
              <select
                value={rule.action.pitAction}
                onChange={(e) =>
                  onUpdate({
                    action: { kind: 'iracing_pit', pitAction: e.target.value as IracingPitAction },
                  })
                }
                className="px-2 py-1 rounded bg-black/50 border border-white/10 text-emerald-300 font-semibold"
              >
                <option value="auto_fuel" className="bg-[#0b0e14]">Appliquer Auto-Fuel SDK</option>
                <option value="tyres_all" className="bg-[#0b0e14]">Cocher 4 Pneus Pit</option>
                <option value="clear_tyres" className="bg-[#0b0e14]">Décocher Pneus Pit</option>
                <option value="windshield" className="bg-[#0b0e14]">Tearoff Pare-brise</option>
                <option value="fast_repair" className="bg-[#0b0e14]">Fast Repair</option>
                <option value="clear" className="bg-[#0b0e14]">Tout annuler (Clear Pit)</option>
              </select>
            )}

            {rule.action.kind === 'dash_page' && (
              <select
                value={rule.action.page}
                onChange={(e) =>
                  onUpdate({ action: { kind: 'dash_page', page: e.target.value as DashPageId } })
                }
                className="px-2 py-1 rounded bg-black/50 border border-white/10 text-cyan-300 font-semibold"
              >
                {DASH_PAGE_LIST.map((pg) => (
                  <option key={pg.id} value={pg.id} className="bg-[#0b0e14]">
                    {pg.label}
                  </option>
                ))}
              </select>
            )}

            {rule.action.kind === 'dash_page_step' && (
              <select
                value={rule.action.direction}
                onChange={(e) =>
                  onUpdate({
                    action: {
                      kind: 'dash_page_step',
                      direction: e.target.value as 'next' | 'prev',
                    },
                  })
                }
                className="px-2 py-1 rounded bg-black/50 border border-white/10 text-cyan-300"
              >
                <option value="next" className="bg-[#0b0e14]">Page Dash Suivante (+)</option>
                <option value="prev" className="bg-[#0b0e14]">Page Dash Précédente (-)</option>
              </select>
            )}

            {rule.action.kind === 'dash_mfm' && (
              <>
                <select
                  value={rule.action.side}
                  onChange={(e) =>
                    onUpdate({
                      action: {
                        ...(rule.action as Extract<MapperOutputAction, { kind: 'dash_mfm' }>),
                        side: e.target.value as 'left' | 'right',
                      },
                    })
                  }
                  className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-200"
                >
                  <option value="left" className="bg-[#0b0e14]">MFM Gauche</option>
                  <option value="right" className="bg-[#0b0e14]">MFM Droite</option>
                </select>
                <select
                  value={rule.action.module}
                  onChange={(e) =>
                    onUpdate({
                      action: {
                        ...(rule.action as Extract<MapperOutputAction, { kind: 'dash_mfm' }>),
                        module: e.target.value as MfmModuleChoice,
                      },
                    })
                  }
                  className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-200"
                >
                  <option value="cycle" className="bg-[#0b0e14]">Cycle suivant</option>
                  <option value="timing" className="bg-[#0b0e14]">Chronos</option>
                  <option value="fuel" className="bg-[#0b0e14]">Fuel</option>
                  <option value="tyres" className="bg-[#0b0e14]">Pneus</option>
                  <option value="relative" className="bg-[#0b0e14]">Relatif</option>
                  <option value="engine" className="bg-[#0b0e14]">Moteur</option>
                </select>
              </>
            )}

            {rule.action.kind === 'layout_profile' && (
              <select
                value={rule.action.profileId}
                onChange={(e) =>
                  onUpdate({ action: { kind: 'layout_profile', profileId: e.target.value } })
                }
                className="px-2 py-1 rounded bg-black/50 border border-white/10 text-emerald-300"
              >
                {layoutProfiles.map((lp) => (
                  <option key={lp.id} value={lp.id} className="bg-[#0b0e14]">
                    {lp.name}
                  </option>
                ))}
              </select>
            )}

            {rule.action.kind === 'dash_url' && (
              <input
                type="text"
                value={rule.action.url}
                onChange={(e) =>
                  onUpdate({ action: { kind: 'dash_url', url: e.target.value } })
                }
                placeholder="http://127.0.0.1:8888"
                className="flex-1 min-w-[180px] px-2 py-1 rounded bg-black/50 border border-white/10 font-mono text-cyan-300"
              />
            )}

            {rule.action.kind === 'wheel_profile_step' && (
              <select
                value={rule.action.direction}
                onChange={(e) =>
                  onUpdate({
                    action: {
                      kind: 'wheel_profile_step',
                      direction: e.target.value as 'next' | 'prev',
                    },
                  })
                }
                className="px-2 py-1 rounded bg-black/50 border border-white/10 text-amber-300"
              >
                <option value="next" className="bg-[#0b0e14]">Profil Volant Suivant (+)</option>
                <option value="prev" className="bg-[#0b0e14]">Profil Volant Précédent (-)</option>
              </select>
            )}

            {rule.action.kind === 'overlay_cmd' && (
              <select
                value={rule.action.cmd}
                onChange={(e) =>
                  onUpdate({
                    action: {
                      kind: 'overlay_cmd',
                      cmd: e.target.value as 'toggle_lock' | 'toggle_visibility',
                    },
                  })
                }
                className="px-2 py-1 rounded bg-black/50 border border-white/10 text-amber-300"
              >
                <option value="toggle_visibility" className="bg-[#0b0e14]">
                  Afficher / Masquer Overlays
                </option>
                <option value="toggle_lock" className="bg-[#0b0e14]">
                  Verrouiller / Déverrouiller
                </option>
              </select>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DeviceMapperView: React.FC<DeviceMapperViewProps> = ({
  layoutProfiles,
  wheelHudEnabled,
  onToggleWheelHud,
}) => {
  const [config, setConfig] = useState<DeviceMapperConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FALLBACK_KEY);
      if (raw) return normalizeDeviceMapperConfig(JSON.parse(raw) as Partial<DeviceMapperConfig>);
    } catch {
      // ignore
    }
    return createDefaultMozaGsV2pConfig();
  });
  const [runtimeState, setRuntimeState] = useState<DeviceMapperRuntimeState>(() =>
    buildPreviewRuntimeState(config)
  );
  const [subTab, setSubTab] = useState<MapperSubTab>('profiles');
  const [selectedProfileId, setSelectedProfileId] = useState<string>(config.activeProfileId);
  const [learnTarget, setLearnTarget] = useState<LearnTargetDescriptor | null>(null);
  const [slotFilter, setSlotFilter] = useState<'all' | 'thumb' | 'buttons'>('all');
  const [bindCountdownId, setBindCountdownId] = useState<string | null>(null);
  const [bindCountdownSec, setBindCountdownSec] = useState<number>(0);
  const [statusToast, setStatusToast] = useState<string>('');
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const lastProfileChangeRef = useRef<number>(0);

  const flashToast = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(''), 2800);
  }, []);

  const commitConfig = useCallback(async (next: DeviceMapperConfig) => {
    const normalized = normalizeDeviceMapperConfig(next);
    setConfig(normalized);
    try {
      localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    if (window.apexAPI) {
      try {
        const res = await window.apexAPI.saveMapperConfig(normalized);
        setConfig(res.config);
        setRuntimeState(res.state);
      } catch {
        // ignore
      }
    } else {
      setRuntimeState(buildPreviewRuntimeState(normalized));
    }
  }, []);

  // Load initial config & state from Electron
  useEffect(() => {
    const api = window.apexAPI;
    if (!api) return;

    api
      .getMapperConfig()
      .then((cfg) => {
        const norm = normalizeDeviceMapperConfig(cfg);
        setConfig(norm);
        setSelectedProfileId(norm.activeProfileId);
      })
      .catch(() => {});

    api
      .getMapperState()
      .then((st) => {
        setRuntimeState(st);
        if (st.activeProfileId) setSelectedProfileId(st.activeProfileId);
      })
      .catch(() => {});

    const unsubState = api.onMapperState((st) => {
      setRuntimeState(st);
      if (!st.learningTarget) {
        setLearnTarget(null);
      }
      setConfig((prev) => {
        const nextProfId = st.activeProfileId || prev.activeProfileId;
        const nextDashSlotId = st.activeDashSlotId || prev.activeDashSlotId;
        const nextDashPage = st.activeDashPage || prev.activeDashPage;
        if (
          prev.activeProfileId === nextProfId &&
          prev.activeDashSlotId === nextDashSlotId &&
          prev.activeDashPage === nextDashPage
        ) {
          return prev;
        }
        return {
          ...prev,
          activeProfileId: nextProfId,
          activeDashSlotId: nextDashSlotId,
          activeDashPage: nextDashPage,
        };
      });
      if (st.lastProfileChangeAt > 0 && st.lastProfileChangeAt !== lastProfileChangeRef.current) {
        lastProfileChangeRef.current = st.lastProfileChangeAt;
        if (st.activeProfileId) {
          setSelectedProfileId(st.activeProfileId);
        }
      }
    });

    const unsubLearn = api.onMapperLearnedInput(({ target, input }) => {
      setLearnTarget(null);
      setConfig((prev) => {
        const updated = applyLearnedInputToConfig(prev, target, input);
        void api.saveMapperConfig(updated).then((res) => {
          setConfig(res.config);
          setRuntimeState(res.state);
        });
        return updated;
      });
      flashToast(`Capturé : ${input.label}`);
    });

    return () => {
      unsubState();
      unsubLearn();
    };
  }, [flashToast]);

  // Browser Gamepad API fallback when Electron bridge is unavailable (pure Vite preview)
  useEffect(() => {
    if (window.apexAPI || !learnTarget) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;

    const prevMap = new Map<string, boolean[]>();
    let rafId = 0;

    const poll = () => {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        const key = `${pad.index}:${pad.id}`;
        const prev = prevMap.get(key) ?? [];
        const next: boolean[] = new Array(pad.buttons.length);
        for (let i = 0; i < pad.buttons.length; i += 1) {
          const pressed = Boolean(pad.buttons[i]?.pressed);
          next[i] = pressed;
          if (pressed && !prev[i]) {
            const shortName = pad.id.replace(/\s*\(.*?\)\s*/g, ' ').trim().slice(0, 16) || 'Volant';
            const input: PhysicalInputRef = {
              deviceId: pad.id,
              deviceName: pad.id,
              inputKey: `btn_${i + 1}`,
              label: `${shortName} · B${i + 1}`,
            };
            const target = learnTarget;
            setLearnTarget(null);
            setConfig((prevCfg) => {
              const nextCfg = applyLearnedInputToConfig(prevCfg, target, input);
              void commitConfig(nextCfg);
              return nextCfg;
            });
            flashToast(`Capturé : ${input.label}`);
            return;
          }
        }
        prevMap.set(key, next);
      }
      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(rafId);
  }, [learnTarget, commitConfig, flashToast]);

  const startLearn = (target: LearnTargetDescriptor) => {
    const next = learnTarget && isSameLearnTarget(learnTarget, target) ? null : target;
    setLearnTarget(next);
    if (window.apexAPI) {
      window.apexAPI.setMapperLearnMode(next).catch(() => {});
    }
  };

  const selectAndActivateProfile = async (profileId: string) => {
    setSelectedProfileId(profileId);
    if (window.apexAPI) {
      const st = await window.apexAPI.setMapperActiveProfile(profileId);
      setRuntimeState(st);
      setConfig((prev) => ({ ...prev, activeProfileId: profileId }));
    } else {
      void commitConfig({ ...config, activeProfileId: profileId });
    }
  };

  const activateDashSlot = async (slotId: string) => {
    const slot = config.dashRotary.slots.find((s) => s.id === slotId);
    if (!slot) return;
    if (window.apexAPI) {
      const st = await window.apexAPI.setMapperActiveDashSlot(slotId);
      setRuntimeState(st);
      setConfig((prev) => ({
        ...prev,
        activeDashSlotId: slotId,
        activeDashPage: slot.target.kind === 'dash_page' ? slot.target.page : prev.activeDashPage,
      }));
    } else {
      void commitConfig({
        ...config,
        activeDashSlotId: slotId,
        activeDashPage: slot.target.kind === 'dash_page' ? slot.target.page : config.activeDashPage,
      });
    }
  };

  const handleCycleProfile = () => {
    const idx = config.profiles.findIndex((p) => p.id === config.activeProfileId);
    const next = config.profiles[(idx + 1) % config.profiles.length];
    if (next) void selectAndActivateProfile(next.id);
  };

  const handleCycleDash = () => {
    const slots = config.dashRotary.slots;
    const idx = slots.findIndex((s) => s.id === config.activeDashSlotId);
    const next = slots[(idx + 1) % slots.length];
    if (next) void activateDashSlot(next.id);
  };

  const handleSimulateSlot = async (slotId: string) => {
    if (window.apexAPI) {
      const st = await window.apexAPI.simulateMapperControlSlot(slotId);
      setRuntimeState(st);
    } else {
      flashToast(`Simulation : ${slotId}`);
    }
  };

  const handleTestInstant = (action: MapperOutputAction, label: string) => {
    if (window.apexAPI) {
      window.apexAPI.testMapperAction(action, 0, label).catch(() => {});
      flashToast(`Exécuté : ${label}`);
    } else {
      flashToast(`Aperçu navigateur : ${label}`);
    }
  };

  const handleStartBindDelay = (ruleId: string, action: MapperOutputAction, label: string) => {
    setBindCountdownId(ruleId);
    setBindCountdownSec(3);
    if (window.apexAPI) {
      window.apexAPI.testMapperAction(action, 3000, `Bind iRacing · ${label}`).catch(() => {});
    }
    let rem = 3;
    const iv = window.setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        window.clearInterval(iv);
        setBindCountdownId(null);
        setBindCountdownSec(0);
        flashToast(`Signal envoyé pour "${label}" !`);
      } else {
        setBindCountdownSec(rem);
      }
    }, 1000);
  };

  const selectedProfile =
    config.profiles.find((p) => p.id === selectedProfileId) ?? config.profiles[0];

  const updateSelectedProfile = (patch: Partial<WheelProfile>) => {
    if (!selectedProfile) return;
    void commitConfig({
      ...config,
      profiles: config.profiles.map((p) =>
        p.id === selectedProfile.id ? { ...p, ...patch } : p
      ),
    });
  };

  const addWheelProfile = () => {
    if (config.profiles.length >= 12) return;
    const nextPos = config.profiles.length + 1;
    const newProf: WheelProfile = {
      id: `wp-${Date.now().toString(36)}`,
      position: nextPos,
      name: `Pos ${nextPos} · Profil ${nextPos}`,
      shortName: `POS ${nextPos}`,
      color: WHEEL_PROFILE_COLORS[(nextPos - 1) % WHEEL_PROFILE_COLORS.length],
      description: 'Nouveau profil de volant personnalisé',
      selectorInput: null,
      linkedDashPage: '',
      linkedLayoutProfileId: '',
      mappings: [],
    };
    setSelectedProfileId(newProf.id);
    void commitConfig({
      ...config,
      activeProfileId: newProf.id,
      profiles: [...config.profiles, newProf],
    });
  };

  const duplicateSelectedProfile = () => {
    if (!selectedProfile || config.profiles.length >= 12) return;
    const nextPos = config.profiles.length + 1;
    const dup: WheelProfile = {
      ...selectedProfile,
      id: `wp-${Date.now().toString(36)}`,
      position: nextPos,
      name: `${selectedProfile.name} (Copie)`,
      shortName: `${selectedProfile.shortName.slice(0, 7)}+`,
      color: WHEEL_PROFILE_COLORS[(nextPos - 1) % WHEEL_PROFILE_COLORS.length],
      selectorInput: null,
      mappings: selectedProfile.mappings.map((m) => ({
        ...m,
        id: `${m.id}-${Date.now().toString(36)}`,
      })),
    };
    setSelectedProfileId(dup.id);
    void commitConfig({
      ...config,
      activeProfileId: dup.id,
      profiles: [...config.profiles, dup],
    });
  };

  const deleteSelectedProfile = () => {
    if (!selectedProfile || config.profiles.length <= 1) return;
    const filtered = config.profiles
      .filter((p) => p.id !== selectedProfile.id)
      .map((p, idx) => ({ ...p, position: idx + 1 }));
    const nextActive = filtered[0].id;
    setSelectedProfileId(nextActive);
    void commitConfig({
      ...config,
      activeProfileId:
        config.activeProfileId === selectedProfile.id ? nextActive : config.activeProfileId,
      profiles: filtered,
    });
  };

  const addPresetRuleToProfile = (presetId: string) => {
    const preset = IRACING_ACTION_PRESETS.find((pr) => pr.id === presetId);
    if (!preset || !selectedProfile) return;
    const isPlus = preset.shortLabel.includes('+') || preset.id.includes('plus');
    const rule: ControlMappingRule = {
      id: `rule-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      label: preset.label,
      shortLabel: preset.shortLabel,
      category: preset.category,
      controlSlotId: isPlus ? 'left_thumb_up' : 'left_thumb_down',
      action: JSON.parse(JSON.stringify(preset.action)) as MapperOutputAction,
      enabled: true,
    };
    updateSelectedProfile({ mappings: [...selectedProfile.mappings, rule] });
  };

  const addBlankRule = (scope: 'profile' | 'global') => {
    const rule: ControlMappingRule = {
      id: `rule-${Date.now().toString(36)}`,
      label: 'Nouvelle commande',
      shortLabel: 'CMD',
      controlSlotId: 'btn_s1',
      action: { kind: 'keyboard', keys: ['KeyK'], mode: 'pulse', durationMs: 45, repeat: 1 },
      enabled: true,
    };
    if (scope === 'global') {
      void commitConfig({ ...config, globalMappings: [...config.globalMappings, rule] });
    } else if (selectedProfile) {
      updateSelectedProfile({ mappings: [...selectedProfile.mappings, rule] });
    }
  };

  const addDashSlot = () => {
    if (config.dashRotary.slots.length >= 12) return;
    const nextPos = config.dashRotary.slots.length + 1;
    const page = DASH_PAGE_LIST[(nextPos - 1) % DASH_PAGE_LIST.length];
    const slot: DashRotarySlot = {
      id: `dash-${Date.now().toString(36)}`,
      position: nextPos,
      name: `Pos ${nextPos} · ${page.label}`,
      shortName: page.shortLabel,
      color: page.color,
      selectorInput: null,
      target: { kind: 'dash_page', page: page.id },
    };
    void commitConfig({
      ...config,
      dashRotary: {
        ...config.dashRotary,
        slots: [...config.dashRotary.slots, slot],
      },
    });
  };

  const updateDashSlot = (slotId: string, patch: Partial<DashRotarySlot>) => {
    void commitConfig({
      ...config,
      dashRotary: {
        ...config.dashRotary,
        slots: config.dashRotary.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
      },
    });
  };

  const deleteDashSlot = (slotId: string) => {
    if (config.dashRotary.slots.length <= 1) return;
    const nextSlots = config.dashRotary.slots
      .filter((s) => s.id !== slotId)
      .map((s, idx) => ({ ...s, position: idx + 1 }));
    void commitConfig({
      ...config,
      activeDashSlotId:
        config.activeDashSlotId === slotId ? nextSlots[0].id : config.activeDashSlotId,
      dashRotary: { ...config.dashRotary, slots: nextSlots },
    });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-moza-mapper-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file
      .text()
      .then((txt) => {
        const parsed = normalizeDeviceMapperConfig(JSON.parse(txt) as Partial<DeviceMapperConfig>);
        void commitConfig(parsed);
        setSelectedProfileId(parsed.activeProfileId);
        flashToast('Configuration Device Mapper importée !');
      })
      .catch(() => flashToast('Fichier JSON invalide'));
    e.target.value = '';
  };

  const filteredSlots = useMemo(() => {
    if (slotFilter === 'thumb') {
      return config.controlSlots.filter(
        (s) => s.group === 'thumb_left' || s.group === 'thumb_right'
      );
    }
    if (slotFilter === 'buttons') {
      return config.controlSlots.filter(
        (s) => s.group !== 'thumb_left' && s.group !== 'thumb_right'
      );
    }
    return config.controlSlots;
  }, [config.controlSlots, slotFilter]);

  const calibratedCount = config.controlSlots.filter((s) => Boolean(s.input)).length;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#08090c] text-slate-100 overflow-hidden">
      {/* Top Status & Action Bar */}
      <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#0e1015] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => commitConfig({ ...config, enabled: !config.enabled })}
            className={`px-3 py-1.5 rounded-lg text-xs font-black border flex items-center gap-1.5 transition-colors ${
              config.enabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {config.enabled ? 'Mapper ACTIF' : 'Mapper EN PAUSE'}
          </button>

          {/* Connected HID Devices Pill */}
          <div className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px] font-mono flex items-center gap-2">
            <Gamepad2
              className={`w-3.5 h-3.5 ${
                runtimeState.devices.length > 0 ? 'text-cyan-400' : 'text-slate-500'
              }`}
            />
            {runtimeState.devices.length > 0 ? (
              <span className="text-slate-200 font-semibold">
                {runtimeState.devices[0].name}
                {runtimeState.devices.length > 1
                  ? ` (+${runtimeState.devices.length - 1})`
                  : ''}
              </span>
            ) : (
              <span className="text-slate-400">
                {runtimeState.bridgeReady
                  ? 'Aucun volant HID détecté'
                  : 'Mode Aperçu / Attente HID'}
              </span>
            )}
            <button
              type="button"
              onClick={() => window.apexAPI?.refreshMapperDevices().catch(() => {})}
              className="text-slate-400 hover:text-white"
              title="Rafraîchir les périphériques USB HID"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>

          <span
            className={`px-2 py-1 rounded text-[10.5px] font-mono border ${
              runtimeState.rawInputOk
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-white/[0.04] border-white/10 text-slate-400'
            }`}
          >
            DirectInput Clavier {runtimeState.rawInputOk ? 'PRÊT' : 'SIMU'}
          </span>

          <span
            className={`px-2 py-1 rounded text-[10.5px] font-mono border ${
              runtimeState.vjoyAvailable
                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                : 'bg-white/[0.04] border-white/10 text-slate-500'
            }`}
          >
            {runtimeState.vjoyAvailable
              ? `vJoy OK (${runtimeState.vjoyDevices.join(', ')})`
              : 'vJoy non installé'}
          </span>

          {statusToast && (
            <span className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold">
              {statusToast}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleWheelHud}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors ${
              wheelHudEnabled
                ? 'bg-red-600/20 border-red-500/50 text-red-300'
                : 'bg-white/[0.05] border-white/10 text-slate-300 hover:text-white'
            }`}
            title="Afficher / masquer le widget overlay Profil Volant sur l'écran"
          >
            {wheelHudEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            HUD Volant
          </button>

          <button
            type="button"
            onClick={exportJson}
            className="px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1"
            title="Exporter la configuration Mapper JSON"
          >
            <Download className="w-3.5 h-3.5" /> Exporter
          </button>

          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            className="px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1"
            title="Importer une configuration Mapper JSON"
          >
            <Upload className="w-3.5 h-3.5" /> Importer
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={async () => {
              if (window.apexAPI) {
                const res = await window.apexAPI.resetMapperPreset('moza-gs-v2p');
                setConfig(res.config);
                setRuntimeState(res.state);
                setSelectedProfileId(res.config.activeProfileId);
              } else {
                const def = createDefaultMozaGsV2pConfig();
                void commitConfig(def);
                setSelectedProfileId(def.activeProfileId);
              }
              flashToast('Preset Moza GS V2P restauré');
            }}
            className="px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 flex items-center gap-1"
            title="Recharger le preset Moza GS V2P par défaut"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Preset GS V2P
          </button>
        </div>
      </div>

      {/* Main 2-Column Studio Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sidebar: Interactive Wheel + Calibration + Live HID Monitor */}
        <aside className="w-[380px] xl:w-[410px] shrink-0 border-r border-white/[0.08] bg-[#0a0c10] overflow-y-auto p-3.5 space-y-3.5">
          <MozaGsV2pInteractiveWheel
            config={config}
            runtimeState={runtimeState}
            onCycleProfile={handleCycleProfile}
            onCycleDash={handleCycleDash}
            onSimulateSlot={handleSimulateSlot}
          />

          {/* Calibration rapide des commandes volant */}
          <div className="rounded-xl bg-[#0c0e13] border border-white/10 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Calibration Commandes ({calibratedCount}/{config.controlSlots.length})
              </span>
              <div className="flex items-center gap-1 text-[10px]">
                {(
                  [
                    { id: 'all', label: 'Tous' },
                    { id: 'thumb', label: 'Molettes' },
                    { id: 'buttons', label: 'Boutons' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSlotFilter(f.id)}
                    className={`px-1.5 py-0.5 rounded font-semibold ${
                      slotFilter === f.id
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-snug">
              Cliquez sur <strong className="text-slate-200">Learn</strong> puis actionnez la
              molette ou le bouton physique sur votre Moza GS V2P.
            </p>

            <div className="space-y-1 max-h-[240px] overflow-y-auto pr-0.5">
              {filteredSlots.map((slot) => {
                const desc: LearnTargetDescriptor = { kind: 'control_slot', slotId: slot.id };
                const isLearning = isSameLearnTarget(learnTarget, desc);
                const isPressed =
                  slot.input &&
                  runtimeState.pressedInputs.includes(
                    `${slot.input.deviceId}::${slot.input.inputKey}`
                  );

                return (
                  <div
                    key={slot.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border text-[11px] ${
                      isPressed
                        ? 'bg-emerald-500/20 border-emerald-400/60'
                        : 'bg-black/35 border-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-200 truncate">{slot.name}</div>
                      <div className="text-[9.5px] font-mono text-slate-400 truncate">
                        {slot.input ? (
                          <span className="text-emerald-300">{slot.input.label}</span>
                        ) : (
                          <span className="text-slate-500">Non calibré</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startLearn(desc)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                          isLearning
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                            : slot.input
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            : 'bg-white/[0.06] hover:bg-white/15 border-white/10 text-slate-300'
                        }`}
                      >
                        {isLearning ? 'Appuyez...' : 'Learn'}
                      </button>

                      {slot.input && (
                        <button
                          type="button"
                          onClick={() =>
                            commitConfig({
                              ...config,
                              controlSlots: config.controlSlots.map((s) =>
                                s.id === slot.id ? { ...s, input: null } : s
                              ),
                            })
                          }
                          className="p-0.5 text-slate-500 hover:text-rose-400"
                          title="Effacer la calibration"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Moniteur Live HID */}
          <div className="rounded-xl bg-[#0c0e13] border border-white/10 p-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              Moniteur Live HID &amp; Actions
            </div>
            <div className="space-y-1 max-h-[160px] overflow-y-auto font-mono text-[10px]">
              {runtimeState.recentEvents.length === 0 ? (
                <div className="text-slate-500 italic py-2">
                  En attente d’événements volant ou de clics simulation...
                </div>
              ) : (
                runtimeState.recentEvents.slice(0, 10).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-black/40 border border-white/[0.05]"
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color }}
                      />
                      <span className="text-slate-200 font-bold truncate">{ev.title}</span>
                    </div>
                    <span className="text-slate-400 truncate max-w-[140px]">{ev.detail}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Right Workspace: 4 Sub-Tabs */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-white/[0.08] bg-[#0c0e13] flex items-center gap-1.5 shrink-0">
            {(
              [
                {
                  id: 'profiles',
                  label: 'Profils Volant (Rotary 1)',
                  icon: <Disc className="w-3.5 h-3.5 text-red-400" />,
                },
                {
                  id: 'dash',
                  label: 'Rotary Dash (Rotary 2)',
                  icon: <Layers className="w-3.5 h-3.5 text-cyan-400" />,
                },
                {
                  id: 'global',
                  label: 'Commandes Globales',
                  icon: <Sliders className="w-3.5 h-3.5 text-emerald-400" />,
                },
                {
                  id: 'guide',
                  label: 'Guide Moza GS V2P & iRacing',
                  icon: <BookOpen className="w-3.5 h-3.5 text-amber-400" />,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                  subTab === t.id
                    ? 'bg-white/[0.1] border-white/20 text-white'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* TAB 1: WHEEL PROFILES (ROTARY 1) */}
            {subTab === 'profiles' && (
              <>
                {/* Rotary 1 Configuration */}
                <div className="rounded-xl bg-[#0e1117] border border-white/10 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-red-300 flex items-center gap-1.5">
                      <Disc className="w-4 h-4" />
                      Configuration du Rotary 1 (Sélecteur de Profil Volant)
                    </div>
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.profileRotary.enabled}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            profileRotary: { ...config.profileRotary, enabled: e.target.checked },
                          })
                        }
                        className="accent-red-500"
                      />
                      Activer ce rotary
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400">Knob visuel GS V2P</span>
                      <select
                        value={config.profileRotary.visualKnobId}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            profileRotary: {
                              ...config.profileRotary,
                              visualKnobId: e.target.value,
                            },
                          })
                        }
                        className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                      >
                        {GSV2P_ROTARY_KNOBS.map((k) => (
                          <option key={k.id} value={k.id} className="bg-[#0b0e14]">
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400">Mode Moza Pit House</span>
                      <select
                        value={config.profileRotary.hardwareMode}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            profileRotary: {
                              ...config.profileRotary,
                              hardwareMode: e.target.value as RotaryHardwareMode,
                            },
                          })
                        }
                        className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                      >
                        <option value="both" className="bg-[#0b0e14]">
                          Les deux (Positions + Encodeur)
                        </option>
                        <option value="positions" className="bg-[#0b0e14]">
                          Positions 1..12 (Band / Knob)
                        </option>
                        <option value="encoder" className="bg-[#0b0e14]">
                          Encodeur relatif (+/-)
                        </option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400">Debounce crans (ms)</span>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        step={10}
                        value={config.profileRotary.debounceMs}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            profileRotary: {
                              ...config.profileRotary,
                              debounceMs: Math.max(0, Math.min(300, Number(e.target.value) || 0)),
                            },
                          })
                        }
                        className="px-2 py-1.5 rounded bg-black/50 border border-white/10 font-mono text-white"
                      />
                    </label>

                    <div className="flex items-end pb-1">
                      <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.profileRotary.wrapAround}
                          onChange={(e) =>
                            commitConfig({
                              ...config,
                              profileRotary: {
                                ...config.profileRotary,
                                wrapAround: e.target.checked,
                              },
                            })
                          }
                          className="accent-red-500"
                        />
                        Boucler en fin de liste
                      </label>
                    </div>
                  </div>

                  {(config.profileRotary.hardwareMode === 'encoder' ||
                    config.profileRotary.hardwareMode === 'both') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 border-t border-white/[0.06] text-xs">
                      {(
                        [
                          { dir: 'prev', label: 'Encodeur Précédent (-)', val: config.profileRotary.prevInput },
                          { dir: 'next', label: 'Encodeur Suivant (+)', val: config.profileRotary.nextInput },
                        ] as const
                      ).map((item) => {
                        const t: LearnTargetDescriptor = {
                          kind: 'profile_encoder',
                          direction: item.dir,
                        };
                        const isLearning = isSameLearnTarget(learnTarget, t);
                        return (
                          <div
                            key={item.dir}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-black/40 border border-white/[0.07]"
                          >
                            <div className="min-w-0">
                              <div className="text-[10px] text-slate-400">{item.label}</div>
                              <div className="font-mono text-[11px] text-slate-200 truncate">
                                {item.val ? item.val.label : 'Non assigné'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startLearn(t)}
                                className={`px-2 py-1 rounded text-[10px] font-mono border ${
                                  isLearning
                                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                                    : 'bg-white/[0.06] hover:bg-white/15 border-white/10 text-slate-200'
                                }`}
                              >
                                {isLearning ? 'Tournez...' : 'Learn'}
                              </button>
                              {item.val && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    commitConfig({
                                      ...config,
                                      profileRotary: {
                                        ...config.profileRotary,
                                        [item.dir === 'prev' ? 'prevInput' : 'nextInput']: null,
                                      },
                                    })
                                  }
                                  className="p-1 text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Position Tabs Bar (1..12) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {config.profiles.map((prof) => {
                    const isSel = prof.id === selectedProfile?.id;
                    const isLiveActive = prof.id === runtimeState.activeProfileId;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => selectAndActivateProfile(prof.id)}
                        style={{
                          borderColor: isSel ? prof.color : 'rgba(255,255,255,0.1)',
                          backgroundColor: isSel ? hexToRgba(prof.color, 0.2) : 'rgba(255,255,255,0.03)',
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        <span
                          className="w-4 h-4 rounded text-[10px] font-black text-black flex items-center justify-center"
                          style={{ backgroundColor: prof.color }}
                        >
                          {prof.position}
                        </span>
                        <span className="text-white">{prof.shortName}</span>
                        {isLiveActive && (
                          <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                        )}
                      </button>
                    );
                  })}

                  {config.profiles.length < 12 && (
                    <button
                      type="button"
                      onClick={addWheelProfile}
                      className="px-2.5 py-1.5 rounded-lg border border-dashed border-white/20 hover:border-white/40 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Position
                    </button>
                  )}
                </div>

                {/* Selected Profile Detail & Rules */}
                {selectedProfile && (
                  <div className="rounded-xl bg-[#0e1117] border border-white/10 p-3.5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                      <div className="flex items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded text-xs font-black text-black"
                          style={{ backgroundColor: selectedProfile.color }}
                        >
                          Position {selectedProfile.position}
                        </span>
                        <span className="text-sm font-bold text-white">{selectedProfile.name}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={duplicateSelectedProfile}
                          disabled={config.profiles.length >= 12}
                          className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/10 disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> Dupliquer
                        </button>
                        {config.profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={deleteSelectedProfile}
                            className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-semibold text-rose-300 flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Supprimer
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
                      <label className="flex flex-col gap-1 md:col-span-2">
                        <span className="text-[10px] text-slate-400">Nom du profil</span>
                        <input
                          type="text"
                          value={selectedProfile.name}
                          onChange={(e) => updateSelectedProfile({ name: e.target.value })}
                          className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-400">Tag court (HUD)</span>
                        <input
                          type="text"
                          value={selectedProfile.shortName}
                          onChange={(e) =>
                            updateSelectedProfile({ shortName: e.target.value.slice(0, 14) })
                          }
                          className="px-2 py-1.5 rounded bg-black/50 border border-white/10 font-mono font-bold text-white"
                        />
                      </label>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-400">Couleur</span>
                        <div className="flex items-center gap-1 pt-1 flex-wrap">
                          {WHEEL_PROFILE_COLORS.map((col) => (
                            <button
                              key={col}
                              type="button"
                              onClick={() => updateSelectedProfile({ color: col })}
                              style={{ backgroundColor: col }}
                              className={`w-4 h-4 rounded-full border-2 ${
                                selectedProfile.color === col
                                  ? 'border-white scale-110'
                                  : 'border-transparent opacity-70 hover:opacity-100'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                      {/* Selector Input (Band/Knob Position X) */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-400">
                          Entrée Rotary (Mode Band/Knob Pos {selectedProfile.position})
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              startLearn({
                                kind: 'profile_selector',
                                profileId: selectedProfile.id,
                              })
                            }
                            className={`flex-1 px-2 py-1.5 rounded font-mono text-[11px] border text-left truncate ${
                              isSameLearnTarget(learnTarget, {
                                kind: 'profile_selector',
                                profileId: selectedProfile.id,
                              })
                                ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                                : selectedProfile.selectorInput
                                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                                : 'bg-black/50 border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {isSameLearnTarget(learnTarget, {
                              kind: 'profile_selector',
                              profileId: selectedProfile.id,
                            })
                              ? `Tournez sur Pos ${selectedProfile.position}...`
                              : selectedProfile.selectorInput
                              ? selectedProfile.selectorInput.label
                              : 'Learn position rotary...'}
                          </button>
                          {selectedProfile.selectorInput && (
                            <button
                              type="button"
                              onClick={() => updateSelectedProfile({ selectorInput: null })}
                              className="p-1.5 rounded bg-black/40 border border-white/10 text-slate-400 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-400">
                          Page Dash auto (optionnel)
                        </span>
                        <select
                          value={selectedProfile.linkedDashPage ?? ''}
                          onChange={(e) =>
                            updateSelectedProfile({
                              linkedDashPage: e.target.value as DashPageId | '',
                            })
                          }
                          className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100"
                        >
                          <option value="" className="bg-[#0b0e14]">
                            Indépendant (Géré par Rotary 2)
                          </option>
                          {DASH_PAGE_LIST.map((pg) => (
                            <option key={pg.id} value={pg.id} className="bg-[#0b0e14]">
                              Auto → {pg.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-400">
                          Profil Overlays auto (optionnel)
                        </span>
                        <select
                          value={selectedProfile.linkedLayoutProfileId ?? ''}
                          onChange={(e) =>
                            updateSelectedProfile({ linkedLayoutProfileId: e.target.value })
                          }
                          className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100"
                        >
                          <option value="" className="bg-[#0b0e14]">
                            Aucun changement d’overlays
                          </option>
                          {layoutProfiles.map((lp) => (
                            <option key={lp.id} value={lp.id} className="bg-[#0b0e14]">
                              Auto → {lp.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Profile Mapping Rules */}
                    <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                          Commandes actives sur Position {selectedProfile.position} ({selectedProfile.mappings.length})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) addPresetRuleToProfile(e.target.value);
                            }}
                            className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200"
                          >
                            <option value="" className="bg-[#0b0e14]">
                              + Preset iRacing...
                            </option>
                            {IRACING_ACTION_PRESETS.map((pr) => (
                              <option key={pr.id} value={pr.id} className="bg-[#0b0e14]">
                                [{pr.category}] {pr.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => addBlankRule('profile')}
                            className="px-2.5 py-1 rounded bg-white/[0.08] hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Règle
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {selectedProfile.mappings.map((rule) => (
                          <MappingRuleRow
                            key={rule.id}
                            rule={rule}
                            scope="profile"
                            profileId={selectedProfile.id}
                            controlSlots={config.controlSlots}
                            layoutProfiles={layoutProfiles}
                            learnTarget={learnTarget}
                            bindCountdownId={bindCountdownId}
                            bindCountdownSec={bindCountdownSec}
                            onStartLearn={startLearn}
                            onTestInstant={handleTestInstant}
                            onStartBindDelay={handleStartBindDelay}
                            onUpdate={(patch) =>
                              updateSelectedProfile({
                                mappings: selectedProfile.mappings.map((r) =>
                                  r.id === rule.id ? { ...r, ...patch } : r
                                ),
                              })
                            }
                            onDelete={() =>
                              updateSelectedProfile({
                                mappings: selectedProfile.mappings.filter((r) => r.id !== rule.id),
                              })
                            }
                          />
                        ))}
                        {selectedProfile.mappings.length === 0 && (
                          <div className="text-center py-6 rounded-lg border border-dashed border-white/10 text-xs text-slate-500">
                            Aucune commande sur cette position. Ajoutez un preset iRacing ou une règle.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* TAB 2: DASH ROTARY (ROTARY 2) */}
            {subTab === 'dash' && (
              <>
                <div className="rounded-xl bg-[#0e1117] border border-white/10 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                      <Layers className="w-4 h-4" />
                      Configuration du Rotary 2 (Sélecteur de Dash / DDU / Layouts)
                    </div>
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.dashRotary.enabled}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            dashRotary: { ...config.dashRotary, enabled: e.target.checked },
                          })
                        }
                        className="accent-cyan-400"
                      />
                      Activer Rotary Dash
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400">Knob visuel GS V2P</span>
                      <select
                        value={config.dashRotary.visualKnobId}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            dashRotary: { ...config.dashRotary, visualKnobId: e.target.value },
                          })
                        }
                        className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                      >
                        {GSV2P_ROTARY_KNOBS.map((k) => (
                          <option key={k.id} value={k.id} className="bg-[#0b0e14]">
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400">Mode Moza Pit House</span>
                      <select
                        value={config.dashRotary.hardwareMode}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            dashRotary: {
                              ...config.dashRotary,
                              hardwareMode: e.target.value as RotaryHardwareMode,
                            },
                          })
                        }
                        className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-white"
                      >
                        <option value="both" className="bg-[#0b0e14]">
                          Les deux (Positions + Encodeur)
                        </option>
                        <option value="positions" className="bg-[#0b0e14]">
                          Positions 1..12 (Band / Knob)
                        </option>
                        <option value="encoder" className="bg-[#0b0e14]">
                          Encodeur relatif (+/-)
                        </option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400">Debounce crans (ms)</span>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        step={10}
                        value={config.dashRotary.debounceMs}
                        onChange={(e) =>
                          commitConfig({
                            ...config,
                            dashRotary: {
                              ...config.dashRotary,
                              debounceMs: Math.max(0, Math.min(300, Number(e.target.value) || 0)),
                            },
                          })
                        }
                        className="px-2 py-1.5 rounded bg-black/50 border border-white/10 font-mono text-white"
                      />
                    </label>

                    <div className="flex items-end pb-1">
                      <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.dashRotary.wrapAround}
                          onChange={(e) =>
                            commitConfig({
                              ...config,
                              dashRotary: {
                                ...config.dashRotary,
                                wrapAround: e.target.checked,
                              },
                            })
                          }
                          className="accent-cyan-400"
                        />
                        Boucler en fin de liste
                      </label>
                    </div>
                  </div>

                  {(config.dashRotary.hardwareMode === 'encoder' ||
                    config.dashRotary.hardwareMode === 'both') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 border-t border-white/[0.06] text-xs">
                      {(
                        [
                          { dir: 'prev', label: 'Encodeur Dash Précédent (-)', val: config.dashRotary.prevInput },
                          { dir: 'next', label: 'Encodeur Dash Suivant (+)', val: config.dashRotary.nextInput },
                        ] as const
                      ).map((item) => {
                        const t: LearnTargetDescriptor = {
                          kind: 'dash_encoder',
                          direction: item.dir,
                        };
                        const isLearning = isSameLearnTarget(learnTarget, t);
                        return (
                          <div
                            key={item.dir}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-black/40 border border-white/[0.07]"
                          >
                            <div className="min-w-0">
                              <div className="text-[10px] text-slate-400">{item.label}</div>
                              <div className="font-mono text-[11px] text-slate-200 truncate">
                                {item.val ? item.val.label : 'Non assigné'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startLearn(t)}
                                className={`px-2 py-1 rounded text-[10px] font-mono border ${
                                  isLearning
                                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                                    : 'bg-white/[0.06] hover:bg-white/15 border-white/10 text-slate-200'
                                }`}
                              >
                                {isLearning ? 'Tournez...' : 'Learn'}
                              </button>
                              {item.val && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    commitConfig({
                                      ...config,
                                      dashRotary: {
                                        ...config.dashRotary,
                                        [item.dir === 'prev' ? 'prevInput' : 'nextInput']: null,
                                      },
                                    })
                                  }
                                  className="p-1 text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Positions Dash liées au Rotary 2 ({config.dashRotary.slots.length}/12)
                  </span>
                  {config.dashRotary.slots.length < 12 && (
                    <button
                      type="button"
                      onClick={addDashSlot}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-bold text-cyan-200 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter une position Dash
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {config.dashRotary.slots.map((slot) => {
                    const isActive = runtimeState.activeDashSlotId === slot.id;
                    const learnDesc: LearnTargetDescriptor = {
                      kind: 'dash_selector',
                      slotId: slot.id,
                    };
                    const isLearning = isSameLearnTarget(learnTarget, learnDesc);

                    const setTargetKind = (kind: DashRotaryTarget['kind']) => {
                      if (kind === 'dash_page') {
                        updateDashSlot(slot.id, { target: { kind: 'dash_page', page: 'race' } });
                      } else if (kind === 'layout_profile') {
                        updateDashSlot(slot.id, {
                          target: {
                            kind: 'layout_profile',
                            profileId: layoutProfiles[0]?.id ?? 'sprint',
                          },
                        });
                      } else if (kind === 'dash_mfm') {
                        updateDashSlot(slot.id, {
                          target: { kind: 'dash_mfm', side: 'left', module: 'timing' },
                        });
                      } else {
                        updateDashSlot(slot.id, {
                          target: { kind: 'dash_url', url: 'http://127.0.0.1:8888' },
                        });
                      }
                    };

                    return (
                      <div
                        key={slot.id}
                        style={{
                          borderColor: isActive ? slot.color : 'rgba(255,255,255,0.09)',
                          backgroundColor: isActive
                            ? hexToRgba(slot.color, 0.1)
                            : 'rgba(14,17,23,0.9)',
                        }}
                        className="rounded-xl border p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="w-6 h-6 rounded-md text-xs font-black text-black flex items-center justify-center shrink-0"
                            style={{ backgroundColor: slot.color }}
                          >
                            {slot.position}
                          </span>
                          <input
                            type="text"
                            value={slot.name}
                            onChange={(e) => updateDashSlot(slot.id, { name: e.target.value })}
                            className="flex-1 min-w-[140px] px-2 py-1 rounded bg-black/50 border border-white/10 text-xs font-semibold text-white"
                          />
                          <input
                            type="text"
                            value={slot.shortName}
                            onChange={(e) =>
                              updateDashSlot(slot.id, { shortName: e.target.value.slice(0, 10) })
                            }
                            className="w-20 px-2 py-1 rounded bg-black/50 border border-white/10 text-[11px] font-mono font-bold text-cyan-300"
                          />

                          <button
                            type="button"
                            onClick={() => activateDashSlot(slot.id)}
                            className="px-2.5 py-1 rounded bg-white/[0.08] hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white flex items-center gap-1"
                          >
                            {isActive ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Play className="w-3 h-3 text-cyan-400" />
                            )}
                            {isActive ? 'Actif' : 'Tester'}
                          </button>

                          {config.dashRotary.slots.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteDashSlot(slot.id)}
                              className="p-1 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-2 text-xs">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startLearn(learnDesc)}
                              className={`flex-1 px-2 py-1 rounded font-mono text-[11px] border text-left truncate ${
                                isLearning
                                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                                  : slot.selectorInput
                                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                                  : 'bg-black/50 border-white/10 text-slate-400 hover:text-white'
                              }`}
                            >
                              {isLearning
                                ? `Tournez sur Pos ${slot.position}...`
                                : slot.selectorInput
                                ? slot.selectorInput.label
                                : `Learn Pos ${slot.position}...`}
                            </button>
                            {slot.selectorInput && (
                              <button
                                type="button"
                                onClick={() => updateDashSlot(slot.id, { selectorInput: null })}
                                className="p-1 text-slate-500 hover:text-rose-400"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              value={slot.target.kind}
                              onChange={(e) =>
                                setTargetKind(e.target.value as DashRotaryTarget['kind'])
                              }
                              className="px-2 py-1 rounded bg-black/50 border border-white/10 text-white font-semibold"
                            >
                              <option value="dash_page" className="bg-[#0b0e14]">
                                Page Race Dashboard / DDU
                              </option>
                              <option value="layout_profile" className="bg-[#0b0e14]">
                                Profil Overlays Complet
                              </option>
                              <option value="dash_mfm" className="bg-[#0b0e14]">
                                Module MFM (Gauche/Droite)
                              </option>
                              <option value="dash_url" className="bg-[#0b0e14]">
                                Browser Source / SimHub URL
                              </option>
                            </select>

                            {slot.target.kind === 'dash_page' && (
                              <select
                                value={slot.target.page}
                                onChange={(e) =>
                                  updateDashSlot(slot.id, {
                                    target: {
                                      kind: 'dash_page',
                                      page: e.target.value as DashPageId,
                                    },
                                  })
                                }
                                className="flex-1 px-2 py-1 rounded bg-black/50 border border-white/10 text-cyan-300 font-semibold"
                              >
                                {DASH_PAGE_LIST.map((pg) => (
                                  <option key={pg.id} value={pg.id} className="bg-[#0b0e14]">
                                    {pg.label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {slot.target.kind === 'layout_profile' && (
                              <select
                                value={slot.target.profileId}
                                onChange={(e) =>
                                  updateDashSlot(slot.id, {
                                    target: { kind: 'layout_profile', profileId: e.target.value },
                                  })
                                }
                                className="flex-1 px-2 py-1 rounded bg-black/50 border border-white/10 text-emerald-300"
                              >
                                {layoutProfiles.map((lp) => (
                                  <option key={lp.id} value={lp.id} className="bg-[#0b0e14]">
                                    {lp.name}
                                  </option>
                                ))}
                              </select>
                            )}

                            {slot.target.kind === 'dash_mfm' && (
                              <>
                                <select
                                  value={slot.target.side}
                                  onChange={(e) =>
                                    updateDashSlot(slot.id, {
                                      target: {
                                        ...(slot.target as Extract<
                                          DashRotaryTarget,
                                          { kind: 'dash_mfm' }
                                        >),
                                        side: e.target.value as 'left' | 'right',
                                      },
                                    })
                                  }
                                  className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-200"
                                >
                                  <option value="left" className="bg-[#0b0e14]">MFM Gauche</option>
                                  <option value="right" className="bg-[#0b0e14]">MFM Droite</option>
                                </select>
                                <select
                                  value={slot.target.module}
                                  onChange={(e) =>
                                    updateDashSlot(slot.id, {
                                      target: {
                                        ...(slot.target as Extract<
                                          DashRotaryTarget,
                                          { kind: 'dash_mfm' }
                                        >),
                                        module: e.target.value as MfmModuleChoice,
                                      },
                                    })
                                  }
                                  className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-200"
                                >
                                  <option value="timing" className="bg-[#0b0e14]">Chronos</option>
                                  <option value="fuel" className="bg-[#0b0e14]">Carburant</option>
                                  <option value="tyres" className="bg-[#0b0e14]">Pneus</option>
                                  <option value="relative" className="bg-[#0b0e14]">Relatif</option>
                                  <option value="engine" className="bg-[#0b0e14]">Moteur</option>
                                </select>
                              </>
                            )}

                            {slot.target.kind === 'dash_url' && (
                              <input
                                type="text"
                                value={slot.target.url}
                                onChange={(e) =>
                                  updateDashSlot(slot.id, {
                                    target: { kind: 'dash_url', url: e.target.value },
                                  })
                                }
                                placeholder="http://127.0.0.1:8888/..."
                                className="flex-1 px-2 py-1 rounded bg-black/50 border border-white/10 font-mono text-cyan-300"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 3: GLOBAL MAPPINGS */}
            {subTab === 'global' && (
              <div className="rounded-xl bg-[#0e1117] border border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Commandes Globales (Toujours actives quel que soit le profil Rotary)
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Idéal pour Auto-Fuel SDK, Pit Limiter, Radio Discord, Flash phares, ou masquer/verrouiller les overlays.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addBlankRule('global')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter commande
                  </button>
                </div>

                <div className="space-y-2">
                  {config.globalMappings.map((rule) => (
                    <MappingRuleRow
                      key={rule.id}
                      rule={rule}
                      scope="global"
                      controlSlots={config.controlSlots}
                      layoutProfiles={layoutProfiles}
                      learnTarget={learnTarget}
                      bindCountdownId={bindCountdownId}
                      bindCountdownSec={bindCountdownSec}
                      onStartLearn={startLearn}
                      onTestInstant={handleTestInstant}
                      onStartBindDelay={handleStartBindDelay}
                      onUpdate={(patch) =>
                        commitConfig({
                          ...config,
                          globalMappings: config.globalMappings.map((r) =>
                            r.id === rule.id ? { ...r, ...patch } : r
                          ),
                        })
                      }
                      onDelete={() =>
                        commitConfig({
                          ...config,
                          globalMappings: config.globalMappings.filter((r) => r.id !== rule.id),
                        })
                      }
                    />
                  ))}
                  {config.globalMappings.length === 0 && (
                    <div className="text-center py-8 rounded-lg border border-dashed border-white/10 text-xs text-slate-500">
                      Aucune commande globale configurée. Cliquez sur « Ajouter commande » pour commencer.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: MOZA GS V2P GUIDE */}
            {subTab === 'guide' && (
              <div className="rounded-xl bg-[#0e1117] border border-white/10 p-4 space-y-4 text-xs text-slate-300 leading-relaxed">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-400" />
                  Guide Rapide : Moza GS V2P + iRacing (100% Arrière-plan)
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg bg-black/40 border border-white/[0.08] p-3 space-y-1.5">
                    <div className="font-bold text-amber-300">
                      1. Réglage dans MOZA Pit House
                    </div>
                    <p>
                      Les 5 encodeurs rotatifs centraux du GS V2P (E-Brake, Turbo, TC, ABS, DIFF)
                      supportent deux modes dans Pit House :
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      <li>
                        <strong className="text-slate-200">Mode Knob / Band (Recommandé) :</strong>{' '}
                        chaque cran 1..12 envoie son propre bouton HID fixe. Le Mapper reconnaît
                        instantanément la position exacte même au démarrage du PC !
                      </li>
                      <li>
                        <strong className="text-slate-200">Mode Button (Encodeur +/-) :</strong>{' '}
                        tourner à gauche/droite envoie 2 boutons +/-. Sélectionnez « Encodeur » ou
                        « Les deux » et apprenez les boutons Précédent / Suivant.
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-lg bg-black/40 border border-white/[0.08] p-3 space-y-1.5">
                    <div className="font-bold text-cyan-300">
                      2. Calibration des Molettes de Pouce
                    </div>
                    <p>
                      Dans le panneau de gauche <strong className="text-white">Calibration Commandes</strong> :
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      <li>
                        Cliquez <strong className="text-amber-300">Learn</strong> sur{' '}
                        <em>Molette Pouce Gauche ▲ / ▼</em> et tournez la molette gauche du pouce.
                      </li>
                      <li>
                        Faites de même pour <em>Molette Pouce Droite ▲ / ▼</em>.
                      </li>
                      <li>
                        Ensuite, dans <em>Profils Volant (Rotary 1)</em>, liez les positions 1..5 de
                        votre rotary TC (ou E-Brake).
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-lg bg-black/40 border border-white/[0.08] p-3 space-y-1.5">
                    <div className="font-bold text-emerald-300">
                      3. Astuce « Bind 3s » dans iRacing
                    </div>
                    <p>
                      Pour éviter que la molette de votre GS V2P ne déclenche son bouton physique
                      en plus de la combinaison clavier dans iRacing :
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      <li>Ne liez PAS directement la molette de pouce dans iRacing.</li>
                      <li>
                        Dans ApexOverlay, cliquez sur <strong className="text-cyan-300">Bind 3s</strong>{' '}
                        sur la règle souhaitée (ex: Brake Bias +), puis cliquez immédiatement dans la
                        case d’assignation d’iRacing : après 3 secondes, ApexOverlay envoie le
                        raccourci clavier proprement !
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-lg bg-black/40 border border-white/[0.08] p-3 space-y-1.5">
                    <div className="font-bold text-purple-300">
                      4. Rotary Dash (Rotary 2) &amp; Mobile DDU
                    </div>
                    <p>
                      Votre second rotary (ex: DIFF) change instantanément la page affichée sur le
                      widget <strong className="text-white">Race Dashboard (Pro DDU)</strong> ainsi
                      que sur votre téléphone/tablette connecté en Wi-Fi sur <code>/ddu</code> :
                    </p>
                    <p className="text-slate-400">
                      Pos 1 Course · Pos 2 Qualif · Pos 3 Pneus · Pos 4 Fuel · Pos 5 Électronique &amp;
                      Volant · Pos 6 Moteur &amp; Relatif.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default DeviceMapperView;
