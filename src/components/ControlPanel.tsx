import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Check,
  Copy,
  CopyCheck,
  Eye,
  EyeOff,
  Flag,
  FolderKanban,
  Gamepad2,
  Gauge,
  Keyboard,
  Layers,
  LayoutDashboard,
  Lock,
  Monitor,
  Palette,
  Radio,
  RotateCcw,
  Search,
  Sliders,
  Smartphone,
  Unlock,
} from 'lucide-react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useGamepadHotkeys } from '../hooks/useGamepadHotkeys';
import { useTelemetry } from '../hooks/useTelemetry';
import { THEME_LIST, THEME_PRESETS } from '../registry/themes';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  createDefaultWidgetConfig,
  WIDGET_MAP,
  WIDGET_REGISTRY,
} from '../registry/widgets';
import type { DeviceMapperRuntimeState } from '../types/deviceMapper';
import type {
  DisplayInfo,
  HotkeyActionId,
  SurfaceStyle,
  ThemeId,
  VisibilityTrigger,
  WidgetId,
  WidgetOptionDef,
} from '../types/overlay';
import type { TelemetryState } from '../types/telemetry';
import {
  computeAnchorPosition,
  isAutoHeightWidget,
  type AnchorPosition,
} from '../utils/layoutEngine';
import {
  createDefaultVisibility,
  evaluateWidgetVisibility,
  VISIBILITY_TRIGGER_LABELS,
} from '../utils/visibilityEngine';
import { normalizeWheelStyle, SteeringWheelSvg } from '../widgets/shared/overlayPrimitives';
import { ColumnsEditor } from './ColumnsEditor';
import { CompanionTab } from './companion/CompanionTab';
import { HotkeysAutoFuelTab } from './HotkeysAutoFuelTab';
import { LayoutCanvas } from './LayoutCanvas';
import { ProfilesTab } from './ProfilesTab';
import { StyleStudioTab } from './StyleStudioTab';
import { WidgetRenderer } from './WidgetRenderer';

const DashboardView = React.lazy(() => import('./dashboard/DashboardView'));
const TelemetryStudio = React.lazy(() =>
  import('./telemetry/TelemetryStudio').then((m) => ({ default: m.TelemetryStudio }))
);
const EnduranceView = React.lazy(() => import('./endurance/EnduranceView'));
const DeviceMapperView = React.lazy(() => import('./mapper/DeviceMapperView'));

const ACCENT_PRESETS = [
  '#ef4444',
  '#f59e0b',
  '#facc15',
  '#22c55e',
  '#2b6bff',
  '#1fc8b4',
  '#c75bff',
  '#e8ecf3',
];

type PreviewBackdrop = 'track' | 'dark' | 'day' | 'checker';
type PreviewSimState = 'track' | 'pits' | 'garage' | 'yellow' | 'car-right' | 'replay';

const ANCHOR_GRID: Array<{ pos: AnchorPosition; arrow: string; label: string }> = [
  { pos: 'top-left', arrow: '↖', label: 'Haut gauche' },
  { pos: 'top-center', arrow: '↑', label: 'Haut centre' },
  { pos: 'top-right', arrow: '↗', label: 'Haut droite' },
  { pos: 'middle-left', arrow: '←', label: 'Milieu gauche' },
  { pos: 'center', arrow: '•', label: 'Centre écran' },
  { pos: 'middle-right', arrow: '→', label: 'Milieu droite' },
  { pos: 'bottom-left', arrow: '↙', label: 'Bas gauche' },
  { pos: 'bottom-center', arrow: '↓', label: 'Bas centre' },
  { pos: 'bottom-right', arrow: '↘', label: 'Bas droite' },
];

function getBackdropStyle(backdrop: PreviewBackdrop): React.CSSProperties {
  if (backdrop === 'track') {
    return {
      backgroundImage: [
        'radial-gradient(ellipse 80% 55% at 50% 18%, rgba(255, 255, 255, 0.06), transparent 60%)',
        'radial-gradient(ellipse 65% 45% at 22% 78%, rgba(239, 68, 68, 0.08), transparent 55%)',
        'linear-gradient(180deg, #161922 0%, #101218 48%, #0a0b0e 100%)',
      ].join(', '),
    };
  }
  if (backdrop === 'day') {
    return {
      backgroundImage:
        'linear-gradient(180deg, #93c5fd 0%, #cbd5e1 44%, #64748b 46%, #475569 100%)',
    };
  }
  if (backdrop === 'checker') {
    return {
      backgroundColor: '#16181f',
      backgroundImage:
        'linear-gradient(45deg, #20242f 25%, transparent 25%), linear-gradient(-45deg, #20242f 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #20242f 75%), linear-gradient(-45deg, transparent 75%, #20242f 75%)',
      backgroundSize: '24px 24px',
      backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0px',
    };
  }
  return {
    backgroundColor: '#090a0d',
    backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
  };
}

function applyPreviewSimState(base: TelemetryState, sim: PreviewSimState): TelemetryState {
  if (sim === 'track') return base;
  const copy: TelemetryState = {
    ...base,
    session: { ...base.session, flags: [...base.session.flags] },
    player: { ...base.player },
    radarCars: [...base.radarCars],
  };

  if (sim === 'pits') {
    copy.player.onPitRoad = true;
    copy.player.pitLimiterOn = true;
    copy.player.speedKmh = 79;
    copy.player.pitStallDistMeters = 12.4;
    copy.player.pitServiceActive = false;
  } else if (sim === 'garage') {
    copy.session.isInGarage = true;
    copy.session.isOnTrack = false;
    copy.player.speedKmh = 0;
  } else if (sim === 'yellow') {
    copy.session.activeFlag = 'yellow';
    copy.session.flags = ['yellow'];
  } else if (sim === 'car-right') {
    copy.player.carLeftRight = 'carRight';
    copy.radarCars = [
      {
        carIdx: 11,
        carNumber: '14',
        classColor: '#22c55e',
        x: 2.3,
        y: 1.2,
        relSpeed: 0.7,
        distanceMeters: 2.6,
        isFasterClass: false,
      },
      ...copy.radarCars,
    ];
  } else if (sim === 'replay') {
    copy.session.isReplay = true;
  }
  return copy;
}

export const ControlPanel: React.FC = () => {
  const urlPort = useMemo(() => {
    const p = new URLSearchParams(window.location.search).get('port');
    if (p && Number(p) > 0) return Number(p);
    if (window.location.protocol.startsWith('http') && window.location.port) {
      const lp = Number(window.location.port);
      if (lp > 0 && lp !== 5178) return lp;
    }
    return undefined;
  }, []);

  const {
    config: baseConfig,
    iracingConnected,
    updateSettings,
    updateWidget,
    batchUpdateWidgets,
    applyProfile,
    saveProfile,
    deleteProfile,
    applyStyleToAllWidgets,
    importConfig,
    resetLayout,
  } = useAppConfig();

  const effectivePort = urlPort ?? baseConfig.settings.serverPort;
  const { telemetry, inputHistory, wsConnected, remoteConfig, mapperState: wsMapperState } =
    useTelemetry(effectivePort);
  const config = !window.apexAPI && remoteConfig ? remoteConfig : baseConfig;
  const [ipcMapperState, setIpcMapperState] = useState<DeviceMapperRuntimeState | null>(null);

  useEffect(() => {
    const api = window.apexAPI;
    if (!api) return;
    api.getMapperState().then(setIpcMapperState).catch(() => {});
    const unsub = api.onMapperState(setIpcMapperState);
    return () => unsub();
  }, []);

  const mapperState = wsMapperState ?? ipcMapperState;

  const [selectedId, setSelectedId] = useState<WidgetId>('race-dashboard');
  const [inspectorTab, setInspectorTab] = useState<
    'widget' | 'theme' | 'profiles' | 'controls' | 'companion'
  >('widget');
  const [capturingGamepadAction, setCapturingGamepadAction] = useState<HotkeyActionId | null>(null);
  const [stageMode, setStageMode] = useState<'preview' | 'layout'>('preview');
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('track');
  const [previewSim, setPreviewSim] = useState<PreviewSimState>('track');
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [activeView, setActiveView] = useState<
    'dashboard' | 'overlays' | 'mapper' | 'telemetry' | 'endurance'
  >(() => {
    const v = new URLSearchParams(window.location.search).get('view');
    if (
      v === 'overlays' ||
      v === 'mapper' ||
      v === 'telemetry' ||
      v === 'dashboard' ||
      v === 'endurance'
    ) {
      return v;
    }
    return 'dashboard';
  });

  const handleGamepadTrigger = useCallback(
    (action: HotkeyActionId) => {
      if (action === 'toggleLock') {
        updateSettings({ locked: !config.settings.locked });
      } else if (action === 'toggleVisibility') {
        updateSettings({ overlaysVisible: !config.settings.overlaysVisible });
      } else if (action === 'applyAutoFuel') {
        window.apexAPI?.applyAutoFuelNow().catch(() => {});
      } else if (action === 'cycleDashLeft') {
        window.apexAPI?.cycleDashModule('left').catch(() => {});
      } else if (action === 'cycleDashRight') {
        window.apexAPI?.cycleDashModule('right').catch(() => {});
      } else if (action.startsWith('profile')) {
        const idx = Number(action.replace('profile', '')) - 1;
        const prof = config.profiles[idx];
        if (prof) applyProfile(prof.id);
      }
    },
    [config.settings.locked, config.settings.overlaysVisible, config.profiles, updateSettings, applyProfile]
  );

  useGamepadHotkeys({
    bindings: config.settings.gamepadBindings,
    capturingAction: capturingGamepadAction,
    onCaptureBinding: (action, binding) => {
      updateSettings({
        gamepadBindings: {
          ...(config.settings.gamepadBindings ?? {}),
          [action]: binding,
        },
      });
      setCapturingGamepadAction(null);
    },
    onTriggerAction: handleGamepadTrigger,
  });
  const [search, setSearch] = useState('');
  const [copiedObs, setCopiedObs] = useState(false);
  const [appliedAllStyle, setAppliedAllStyle] = useState(false);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);

  useEffect(() => {
    window.apexAPI
      ?.listDisplays()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setDisplays(list);
      })
      .catch(() => {});
  }, []);

  const activeDisplayBounds = useMemo(() => {
    if (displays.length > 0) {
      const match =
        config.settings.targetDisplayId !== null
          ? displays.find((d) => d.id === config.settings.targetDisplayId)
          : displays.find((d) => d.isPrimary) ?? displays[0];
      if (match) return match.bounds;
    }
    return { x: 0, y: 0, width: 1920, height: 1080 };
  }, [displays, config.settings.targetDisplayId]);

  const selectedMeta = WIDGET_MAP[selectedId];
  const selectedCfg = config.widgets[selectedId];
  const selectedVis = selectedCfg.visibility ?? createDefaultVisibility(selectedId);
  const activeTheme = THEME_PRESETS[config.settings.themeId] ?? THEME_PRESETS['oled-pro'];

  const previewTelemetry = useMemo(
    () => (telemetry ? applyPreviewSimState(telemetry, previewSim) : null),
    [telemetry, previewSim]
  );

  const visibilityVerdict = useMemo(
    () =>
      evaluateWidgetVisibility(selectedId, selectedCfg, config.settings, previewTelemetry, {
        unlocked: false,
      }),
    [selectedId, selectedCfg, config.settings, previewTelemetry]
  );

  const hasStyleOverrides = Boolean(
    selectedCfg.themeOverride ||
      (selectedCfg.surfaceOverride && selectedCfg.surfaceOverride !== 'inherit') ||
      selectedCfg.bgColorOverride ||
      selectedCfg.accentOverride ||
      selectedCfg.headerMode !== 'inherit' ||
      selectedCfg.footerMode !== 'inherit' ||
      selectedCfg.borderRadiusOverride >= 0 ||
      selectedCfg.compact ||
      Math.abs((selectedCfg.fontScale ?? 1) - 1) > 0.01 ||
      Math.abs(selectedCfg.opacity - 0.94) > 0.01
  );

  const handleApplyStyleToAll = () => {
    applyStyleToAllWidgets(selectedId);
    setAppliedAllStyle(true);
    setTimeout(() => setAppliedAllStyle(false), 1800);
  };

  const activeCount = useMemo(
    () => Object.values(config.widgets).filter((w) => w.enabled).length,
    [config.widgets]
  );

  const obsUrl = `http://127.0.0.1:${config.settings.serverPort}/#/overlay/${selectedId}?obs=1`;

  const handleCopyObs = () => {
    if (window.apexAPI) {
      window.apexAPI.copyText(obsUrl);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(obsUrl);
    }
    setCopiedObs(true);
    setTimeout(() => setCopiedObs(false), 1800);
  };

  const handleResetSelectedWidget = () => {
    const defaults = createDefaultWidgetConfig(selectedId);
    updateWidget(selectedId, {
      ...defaults,
      enabled: selectedCfg.enabled,
    });
  };

  const handleAnchorSnap = (anchor: AnchorPosition) => {
    const pos = computeAnchorPosition(
      anchor,
      selectedCfg.width,
      selectedCfg.height,
      selectedCfg.scale ?? 1,
      activeDisplayBounds.width,
      activeDisplayBounds.height,
      20
    );
    updateWidget(selectedId, pos);
  };

  const updateVisibility = (patch: Partial<typeof selectedVis>) => {
    updateWidget(selectedId, {
      visibility: {
        ...selectedVis,
        ...patch,
        sessions: patch.sessions
          ? { ...selectedVis.sessions, ...patch.sessions }
          : selectedVis.sessions,
      },
    });
  };

  const filteredByCategory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATEGORY_ORDER.map((cat) => ({
      category: cat,
      label: CATEGORY_LABELS[cat],
      items: WIDGET_REGISTRY.filter(
        (w) =>
          w.category === cat &&
          (!q ||
            w.name.toLowerCase().includes(q) ||
            w.description.toLowerCase().includes(q))
      ),
    })).filter((group) => group.items.length > 0);
  }, [search]);

  const renderSchemaOption = (opt: WidgetOptionDef) => {
    const rawVal = selectedCfg.settings[opt.key];

    if (opt.type === 'boolean') {
      const checked = Boolean(rawVal);
      return (
        <label key={opt.key} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span className="text-slate-300">{opt.label}</span>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) =>
              updateWidget(selectedId, {
                settings: { [opt.key]: e.target.checked },
              })
            }
            className="accent-red-500 w-4 h-4 rounded cursor-pointer"
          />
        </label>
      );
    }

    if (opt.type === 'number') {
      const numVal = Number(rawVal ?? opt.min);
      return (
        <div key={opt.key} className="space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-300">{opt.label}</span>
            <span className="font-mono text-amber-300 font-semibold">
              {numVal}
              {opt.unit ? ` ${opt.unit}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={opt.min}
              max={opt.max}
              step={opt.step ?? 1}
              value={numVal}
              onChange={(e) =>
                updateWidget(selectedId, {
                  settings: { [opt.key]: Number(e.target.value) },
                })
              }
              className="flex-1 accent-red-500"
            />
            <input
              type="number"
              min={opt.min}
              max={opt.max}
              step={opt.step ?? 1}
              value={numVal}
              onChange={(e) =>
                updateWidget(selectedId, {
                  settings: { [opt.key]: Number(e.target.value) },
                })
              }
              className="w-16 px-1.5 py-0.5 rounded bg-black/40 border border-white/10 font-mono text-right text-slate-100"
            />
          </div>
        </div>
      );
    }

    if (opt.type === 'select') {
      const strVal = String(rawVal ?? opt.options[0]?.value ?? '');

      if (opt.previewType === 'wheel') {
        return (
          <div key={opt.key} className="space-y-1.5 text-xs">
            <span className="text-slate-400 block">{opt.label}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {opt.options.map((o) => {
                const active = strVal === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() =>
                      updateWidget(selectedId, {
                        settings: { [opt.key]: o.value },
                      })
                    }
                    className={`p-2 rounded-lg border flex flex-col items-center gap-1.5 transition-all text-center ${
                      active
                        ? 'border-red-500 bg-red-500/15 text-white shadow'
                        : 'border-white/10 bg-black/40 text-slate-300 hover:border-white/25 hover:bg-white/[0.05]'
                    }`}
                  >
                    <SteeringWheelSvg
                      angleDeg={0}
                      style={normalizeWheelStyle(o.value)}
                      size={44}
                    />
                    <span className="text-[10px] font-semibold leading-tight line-clamp-2">
                      {o.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      if (opt.previewType === 'bar-style') {
        return (
          <div key={opt.key} className="space-y-1.5 text-xs">
            <span className="text-slate-400 block">{opt.label}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {opt.options.map((o) => {
                const active = strVal === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() =>
                      updateWidget(selectedId, {
                        settings: { [opt.key]: o.value },
                      })
                    }
                    className={`p-2 rounded-lg border flex items-center gap-2 transition-all text-left ${
                      active
                        ? 'border-red-500 bg-red-500/15 text-white'
                        : 'border-white/10 bg-black/40 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="w-3.5 h-7 rounded-[3px] bg-black/70 overflow-hidden flex items-end shrink-0 border border-white/10">
                      {o.value === 'segmented' ? (
                        <span className="w-full h-full flex flex-col-reverse gap-[1px] p-[1px]">
                          {[0, 1, 2, 3, 4].map((seg) => (
                            <span
                              key={seg}
                              className="w-full flex-1 rounded-[1px]"
                              style={{
                                backgroundColor: seg < 3 ? '#22c55e' : 'rgba(255,255,255,0.12)',
                              }}
                            />
                          ))}
                        </span>
                      ) : (
                        <span
                          className={`w-full h-[68%] ${
                            o.value === 'glossy'
                              ? 'ov-gloss-bar'
                              : o.value === 'hatched'
                              ? 'ov-hatched-bar'
                              : ''
                          }`}
                          style={{ backgroundColor: '#22c55e' }}
                        />
                      )}
                    </span>
                    <span className="text-[10.5px] font-semibold leading-tight">{o.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      if (opt.previewType === 'radar-style') {
        return (
          <div key={opt.key} className="space-y-1.5 text-xs">
            <span className="text-slate-400 block">{opt.label}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {opt.options.map((o) => {
                const active = strVal === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() =>
                      updateWidget(selectedId, {
                        settings: { [opt.key]: o.value },
                      })
                    }
                    className={`p-2 rounded-lg border flex items-center gap-2 transition-all text-left ${
                      active
                        ? 'border-red-500 bg-red-500/15 text-white'
                        : 'border-white/10 bg-black/40 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0">
                      <circle cx="12" cy="12" r="10" fill="rgba(0,0,0,0.5)" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />
                      {o.value === 'wings' ? (
                        <>
                          <path d="M5 7 A8 8 0 0 0 5 17" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
                          <path d="M19 7 A8 8 0 0 1 19 17" fill="none" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
                        </>
                      ) : (
                        <>
                          <circle cx="12" cy="12" r="6" fill="none" stroke="rgba(148,163,184,0.3)" strokeWidth="0.8" />
                          <circle cx="16" cy="9" r="2" fill="#ef4444" />
                        </>
                      )}
                      <rect x="10.5" y="9" width="3" height="6" rx="1" fill="#22c55e" />
                    </svg>
                    <span className="text-[10.5px] font-semibold leading-tight">{o.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      return (
        <label key={opt.key} className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">{opt.label}</span>
          <select
            value={strVal}
            onChange={(e) =>
              updateWidget(selectedId, {
                settings: { [opt.key]: e.target.value },
              })
            }
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 focus:outline-none focus:border-white/30"
          >
            {opt.options.map((o) => (
              <option key={o.value} value={o.value} className="bg-[#0b0e14]">
                {o.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (opt.type === 'text') {
      const strVal = String(rawVal ?? '');
      return (
        <label key={opt.key} className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">{opt.label}</span>
          <input
            type="text"
            value={strVal}
            placeholder={opt.placeholder}
            onChange={(e) =>
              updateWidget(selectedId, {
                settings: { [opt.key]: e.target.value },
              })
            }
            className="px-2 py-1.5 rounded bg-black/40 border border-white/10 font-mono text-[11px] text-slate-100 focus:outline-none focus:border-white/30"
          />
          {opt.hint && <span className="text-[10px] text-slate-500 leading-snug">{opt.hint}</span>}
        </label>
      );
    }

    if (opt.type === 'color') {
      const colVal = String(rawVal ?? config.settings.accentColor);
      return (
        <label key={opt.key} className="flex items-center justify-between text-xs">
          <span className="text-slate-300">{opt.label}</span>
          <input
            type="color"
            value={colVal}
            onChange={(e) =>
              updateWidget(selectedId, {
                settings: { [opt.key]: e.target.value },
              })
            }
            className="w-8 h-6 rounded bg-transparent border border-white/15 cursor-pointer"
          />
        </label>
      );
    }

    if (opt.type === 'columns') {
      return (
        <ColumnsEditor
          key={opt.key}
          label={opt.label}
          hint={opt.hint}
          value={rawVal}
          choices={opt.choices}
          onChange={(nextCsv) =>
            updateWidget(selectedId, {
              settings: { [opt.key]: nextCsv },
            })
          }
        />
      );
    }

    return null;
  };

  const effectiveScale = Math.max(0.5, Math.min(2, selectedCfg.scale ?? 1)) * previewZoom;
  const scaledPreviewW = Math.round(selectedCfg.width * effectiveScale);
  const scaledPreviewH = Math.round(selectedCfg.height * effectiveScale);

  return (
    <div className="w-full h-full flex flex-col bg-[#090a0d] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 border-b border-white/[0.08] bg-[#101217] px-3.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-white shadow shrink-0 bg-red-600"
          >
            <Gauge className="w-5 h-5" />
          </div>
          <div className="min-w-0 overflow-hidden shrink">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black tracking-wide text-white truncate">ApexOverlay</h1>
              <span className="hidden 2xl:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300 whitespace-nowrap">
                {WIDGET_REGISTRY.length} WIDGETS · {activeTheme.name.toUpperCase()}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {activeCount} actif{activeCount > 1 ? 's' : ''} · {activeTheme.name}
            </div>
          </div>

          {/* Primary 3-View Navigation: Dashboard | Overlays | 3D Telemetry */}
          <div className="flex items-center rounded-lg bg-black/35 border border-white/[0.08] p-0.5 text-xs ml-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeView === 'dashboard'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveView('overlays')}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                activeView === 'overlays'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Overlays
            </button>
            <button
              type="button"
              onClick={() => setActiveView('mapper')}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                activeView === 'mapper'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
              <span>
                <span className="hidden xl:inline">Device </span>Mapper
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('telemetry')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeView === 'telemetry'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>
                Télémétrie 3D<span className="hidden xl:inline"> &amp; Setup</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('endurance')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeView === 'endurance'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Endurance</span>
            </button>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeView === 'overlays' && (
            <select
              value={config.activeProfileId}
              onChange={(e) => applyProfile(e.target.value)}
              title="Changer rapidement de profil (Ctrl+Shift+1..5)"
              className="px-2 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.05] border border-white/[0.09] text-slate-200 focus:outline-none focus:border-white/30 max-w-[145px]"
            >
              {config.profiles.map((p, idx) => (
                <option key={p.id} value={p.id} className="bg-[#0b0e14]">
                  {idx < 5 ? `[${idx + 1}] ` : ''}
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {/* Telemetry Source Switch */}
          <div className="flex items-center rounded-lg bg-black/35 border border-white/[0.08] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => updateSettings({ mode: 'auto' })}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                config.settings.mode === 'auto'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Live
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ mode: 'demo' })}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                config.settings.mode === 'demo'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Démo
            </button>
          </div>

          {/* Connection status pill */}
          <div
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 whitespace-nowrap ${
              config.settings.mode === 'demo'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : iracingConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-white/10 bg-white/[0.04] text-slate-400'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                config.settings.mode === 'demo'
                  ? 'bg-amber-400 animate-pulse'
                  : iracingConnected
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-slate-500'
              }`}
            />
            {config.settings.mode === 'demo'
              ? 'Démo 30Hz'
              : iracingConnected
              ? 'Connecté'
              : 'Attente iR'}
          </div>

          {/* Lock / Unlock */}
          <button
            type="button"
            onClick={() => updateSettings({ locked: !config.settings.locked })}
            className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border whitespace-nowrap transition-colors ${
              config.settings.locked
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
            title="Verrouiller / déverrouiller les overlays (Ctrl+Shift+L)"
          >
            {config.settings.locked ? (
              <>
                <Lock className="w-3.5 h-3.5" /> Verrouillé
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" /> Déverrouillé
              </>
            )}
          </button>

          {/* Show / Hide */}
          <button
            type="button"
            onClick={() => updateSettings({ overlaysVisible: !config.settings.overlaysVisible })}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border whitespace-nowrap transition-colors ${
              config.settings.overlaysVisible
                ? 'bg-white/[0.05] border-white/[0.1] text-slate-200 hover:bg-white/10'
                : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
            }`}
            title="Afficher / masquer les overlays (Ctrl+Shift+H)"
          >
            {config.settings.overlaysVisible ? (
              <>
                <Eye className="w-3.5 h-3.5" /> Visibles
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" /> Masqués
              </>
            )}
          </button>

          {/* Units */}
          <button
            type="button"
            onClick={() =>
              updateSettings({
                units: config.settings.units === 'metric' ? 'imperial' : 'metric',
              })
            }
            className="px-2 py-1.5 rounded-lg text-xs font-mono font-bold bg-white/[0.05] border border-white/[0.09] text-slate-300 hover:text-white"
            title="Changer les unités (Métrique / Impérial)"
          >
            {config.settings.units === 'metric' ? 'KM/H' : 'MPH'}
          </button>

          {/* Reset All */}
          <button
            type="button"
            onClick={() => resetLayout()}
            className="p-1.5 rounded-lg bg-white/[0.05] border border-white/[0.09] text-slate-400 hover:text-white"
            title="Réinitialiser toutes les positions et réglages"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {activeView === 'dashboard' ? (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-slate-400">
              Chargement Dashboard Carrière...
            </div>
          }
        >
          <DashboardView
            mode={config.settings.mode}
            iracingConnected={iracingConnected}
            onSwitchMode={(m) => updateSettings({ mode: m })}
          />
        </Suspense>
      ) : activeView === 'mapper' ? (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-slate-400">
              Chargement Device Mapper Moza GS V2P...
            </div>
          }
        >
          <DeviceMapperView
            layoutProfiles={config.profiles}
            wheelHudEnabled={Boolean(config.widgets['wheel-mapper-hud']?.enabled)}
            onToggleWheelHud={() =>
              updateWidget('wheel-mapper-hud', {
                enabled: !config.widgets['wheel-mapper-hud']?.enabled,
              })
            }
          />
        </Suspense>
      ) : activeView === 'telemetry' ? (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-slate-400">
              Chargement Telemetry Studio 3D...
            </div>
          }
        >
          <TelemetryStudio />
        </Suspense>
      ) : activeView === 'endurance' ? (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-slate-400">
              Chargement Mode Endurance...
            </div>
          }
        >
          <EnduranceView telemetry={telemetry} serverPort={effectivePort} />
        </Suspense>
      ) : (
        <div className="flex-1 min-h-0 flex">
          {/* Left Sidebar: 8 Categories & All 46 Widgets */}
          <aside className="w-60 shrink-0 border-r border-white/[0.08] bg-[#0c0e12] flex flex-col">
            <div className="p-2.5 border-b border-white/[0.08]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Rechercher (${WIDGET_REGISTRY.length})...`}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-black/35 border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-white/25"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-2 space-y-3.5">
              {filteredByCategory.map((group) => (
                <div key={group.category}>
                  <div className="px-2 mb-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                    <span>{group.label}</span>
                    <span className="font-mono text-[10px] text-slate-600">{group.items.length}</span>
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((w) => {
                      const isSelected = selectedId === w.id;
                      const isEnabled = config.widgets[w.id]?.enabled;
                      return (
                        <div
                          key={w.id}
                          onClick={() => setSelectedId(w.id)}
                          className={`flex items-center justify-between px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#171a22] text-white border border-white/[0.12]'
                              : 'text-slate-300 hover:bg-white/[0.04] border border-transparent'
                          }`}
                        >
                          <span className="text-[12.5px] font-semibold truncate pr-2">{w.name}</span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateWidget(w.id, { enabled: !isEnabled });
                            }}
                            className={`w-8 h-[18px] flex items-center rounded-full p-0.5 transition-colors shrink-0 ${
                              isEnabled ? 'bg-red-600' : 'bg-slate-700'
                            }`}
                            aria-label={`Activer ${w.name}`}
                          >
                            <div
                              className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
                                isEnabled ? 'translate-x-3.5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* Center Stage: Preview vs Monitor Layout Canvas */}
          <main className="flex-1 min-w-0 flex flex-col bg-[#08090c] relative">
            <div className="px-5 py-3 border-b border-white/[0.08] bg-[#0e1015] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-white">{selectedMeta.name}</h2>
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-slate-400">
                    {CATEGORY_LABELS[selectedMeta.category]}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                      selectedCfg.enabled
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {selectedCfg.enabled ? 'ACTIF' : 'INACTIF'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-400 mt-0.5 truncate">
                  {selectedMeta.description}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Preview vs Screen Disposition Switcher */}
                <div className="flex items-center rounded-md bg-black/40 border border-white/[0.08] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setStageMode('preview')}
                    className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 transition-colors ${
                      stageMode === 'preview'
                        ? 'bg-white/[0.12] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    Aperçu Widget
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageMode('layout')}
                    className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 transition-colors ${
                      stageMode === 'layout'
                        ? 'bg-red-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3 h-3" />
                    Disposition écran
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyObs}
                  className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/10 border border-white/[0.09] text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                  title={obsUrl}
                >
                  {copiedObs ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiée
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" /> URL OBS
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => updateWidget(selectedId, { enabled: !selectedCfg.enabled })}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    selectedCfg.enabled
                      ? 'bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25'
                      : 'bg-red-600 text-white hover:bg-red-500'
                  }`}
                >
                  {selectedCfg.enabled ? 'Désactiver' : 'Activer'}
                </button>
              </div>
            </div>

            {stageMode === 'layout' ? (
              <LayoutCanvas
                config={config}
                selectedId={selectedId}
                onSelectWidget={setSelectedId}
                onUpdateWidget={(id, patch) => updateWidget(id, patch)}
                onBatchUpdateWidgets={(patches) => batchUpdateWidgets(patches)}
                onUpdateTargetDisplay={(targetDisplayId) => updateSettings({ targetDisplayId })}
              />
            ) : (
              <div
                className="flex-1 min-h-0 flex flex-col justify-between p-6 overflow-auto relative"
                style={getBackdropStyle(backdrop)}
              >
                {/* Top Preview Controls: State Simulator + Live Visibility Verdict + Backdrop */}
                <div className="flex flex-wrap items-center justify-between gap-2 z-10">
                  <div className="flex flex-wrap items-center gap-1 rounded-md bg-black/60 backdrop-blur-md border border-white/[0.1] p-1 text-[10.5px]">
                    <span className="px-1.5 text-slate-500 font-semibold uppercase text-[9.5px]">
                      Simuler :
                    </span>
                    {(
                      [
                        { id: 'track', label: 'En piste' },
                        { id: 'pits', label: 'Stands' },
                        { id: 'garage', label: 'Garage' },
                        { id: 'yellow', label: 'Drapeau Jaune' },
                        { id: 'car-right', label: 'Voiture à droite' },
                        { id: 'replay', label: 'Replay' },
                      ] as Array<{ id: PreviewSimState; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setPreviewSim(st.id)}
                        className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                          previewSim === st.id
                            ? 'bg-white/15 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Live visibility verdict */}
                    <span
                      className={`px-2 py-1 rounded border text-[10px] font-mono font-bold ${
                        visibilityVerdict.visible
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                      }`}
                    >
                      {visibilityVerdict.visible
                        ? `VISIBLE · ${visibilityVerdict.reason}`
                        : `MASQUÉ · ${visibilityVerdict.reason}`}
                    </span>

                    {/* Backdrop Switcher */}
                    <div className="flex items-center gap-0.5 rounded-md bg-black/60 backdrop-blur-md border border-white/[0.1] p-0.5 text-[10px]">
                      {(
                        [
                          { id: 'track', label: 'Piste' },
                          { id: 'dark', label: 'Sombre' },
                          { id: 'day', label: 'Jour' },
                          { id: 'checker', label: 'Transp.' },
                        ] as Array<{ id: PreviewBackdrop; label: string }>
                      ).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBackdrop(b.id)}
                          className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                            backdrop === b.id
                              ? 'bg-white/15 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Scaled Widget Stage */}
                <div className="flex-1 flex items-center justify-center py-6">
                  {previewTelemetry ? (
                    <div
                      className={`relative transition-opacity ${
                        visibilityVerdict.visible ? 'opacity-100' : 'opacity-40'
                      }`}
                      style={{
                        width: scaledPreviewW,
                        height: selectedCfg.autoFitHeight ? 'auto' : scaledPreviewH,
                      }}
                    >
                      <div
                        style={{
                          width: selectedCfg.width,
                          height: selectedCfg.autoFitHeight ? 'auto' : selectedCfg.height,
                          transform: effectiveScale !== 1 ? `scale(${effectiveScale})` : undefined,
                          transformOrigin: 'top left',
                        }}
                      >
                        <WidgetRenderer
                          widgetId={selectedId}
                          telemetry={previewTelemetry}
                          inputHistory={inputHistory}
                          config={config}
                          widgetConfig={selectedCfg}
                          mapperState={mapperState}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-slate-400 text-xs font-mono">
                      {wsConnected
                        ? 'En attente de la première trame télémétrie...'
                        : `Connexion au serveur local ws://127.0.0.1:${config.settings.serverPort}/ws...`}
                    </div>
                  )}
                </div>

                {/* Bottom Stage Status & Zoom Controls */}
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400/80 z-10">
                  <span>
                    {selectedCfg.width}×{selectedCfg.height}px · Échelle{' '}
                    {Math.round((selectedCfg.scale ?? 1) * 100)}% ·{' '}
                    {previewTelemetry?.session.trackName ?? '--'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span>Zoom aperçu :</span>
                    {[0.75, 1, 1.25].map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setPreviewZoom(z)}
                        className={`px-1.5 py-0.5 rounded border text-[10px] ${
                          previewZoom === z
                            ? 'bg-white/15 border-white/25 text-white'
                            : 'border-white/10 text-slate-500 hover:text-white'
                        }`}
                      >
                        {Math.round(z * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Right Inspector */}
          <aside className="w-[348px] shrink-0 border-l border-white/[0.08] bg-[#0c0e12] flex flex-col overflow-hidden">
            {/* Inspector Switch Tabs */}
            <div className="grid grid-cols-5 p-1.5 gap-1 border-b border-white/[0.08] bg-[#101217] shrink-0">
              <button
                type="button"
                onClick={() => setInspectorTab('widget')}
                title="Options du widget"
                className={`py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  inspectorTab === 'widget'
                    ? 'bg-white/10 text-white border border-white/[0.12]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-red-400" />
                Widget
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('theme')}
                title="Thème et apparence"
                className={`py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  inspectorTab === 'theme'
                    ? 'bg-white/10 text-white border border-white/[0.12]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-amber-400" />
                Style
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('profiles')}
                title="Profils et partage .apexprofile"
                className={`py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  inspectorTab === 'profiles'
                    ? 'bg-white/10 text-white border border-white/[0.12]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5 text-emerald-400" />
                Profils
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('controls')}
                title="Raccourcis clavier, boutons volant & Auto-Fuel SDK"
                className={`py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  inspectorTab === 'controls'
                    ? 'bg-white/10 text-white border border-white/[0.12]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
                Pit/Keys
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('companion')}
                title="Companion DDU Mobile/Tablette & OBS Composite"
                className={`py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  inspectorTab === 'companion'
                    ? 'bg-white/10 text-white border border-white/[0.12]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 text-purple-400" />
                DDU/OBS
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
              {inspectorTab === 'theme' ? (
                <StyleStudioTab config={config} updateSettings={updateSettings} />
              ) : inspectorTab === 'profiles' ? (
                <ProfilesTab
                  config={config}
                  applyProfile={applyProfile}
                  saveProfile={saveProfile}
                  deleteProfile={deleteProfile}
                  importConfig={importConfig}
                />
              ) : inspectorTab === 'controls' ? (
                <HotkeysAutoFuelTab
                  settings={config.settings}
                  updateSettings={updateSettings}
                  capturingGamepadAction={capturingGamepadAction}
                  onStartCaptureGamepad={setCapturingGamepadAction}
                  onOpenMapper={() => setActiveView('mapper')}
                />
              ) : inspectorTab === 'companion' ? (
                <CompanionTab
                  serverPort={effectivePort}
                  lanCompanionEnabled={config.settings.lanCompanionEnabled !== false}
                  onToggleLan={(enabled) => updateSettings({ lanCompanionEnabled: enabled })}
                />
              ) : (
                <>
                  {/* Selected Header + Reset */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-200 truncate">
                      {selectedMeta.name}
                    </div>
                    <button
                      type="button"
                      onClick={handleResetSelectedWidget}
                      className="text-[10px] font-semibold px-2 py-1 rounded bg-white/[0.05] hover:bg-white/10 border border-white/[0.09] text-slate-300 flex items-center gap-1 shrink-0"
                      title="Réinitialiser ce widget aux valeurs par défaut"
                    >
                      <RotateCcw className="w-3 h-3" /> Défaut
                    </button>
                  </div>

                  {/* BLOCK 1: Disposition & Taille */}
                  <div className="space-y-3 rounded-lg bg-[#12141a] border border-white/[0.08] p-3">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Disposition &amp; Taille
                    </div>

                    <div className="flex items-start gap-3">
                      {/* 9-Anchor Quick Snap Grid */}
                      <div className="grid grid-cols-3 gap-1 shrink-0 p-1 rounded-md bg-black/40 border border-white/[0.08]">
                        {ANCHOR_GRID.map((a) => (
                          <button
                            key={a.pos}
                            type="button"
                            onClick={() => handleAnchorSnap(a.pos)}
                            title={`Ancrer : ${a.label}`}
                            className="w-6 h-6 rounded bg-white/[0.04] hover:bg-red-600/80 text-slate-300 hover:text-white text-[11px] font-bold flex items-center justify-center transition-colors"
                          >
                            {a.arrow}
                          </button>
                        ))}
                      </div>

                      <div className="flex-1 space-y-2 min-w-0">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-slate-300">Échelle</span>
                            <span className="font-mono font-bold text-white">
                              {Math.round((selectedCfg.scale ?? 1) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={1.6}
                            step={0.05}
                            value={selectedCfg.scale ?? 1}
                            onChange={(e) =>
                              updateWidget(selectedId, { scale: Number(e.target.value) })
                            }
                            className="w-full accent-red-500"
                          />
                        </div>

                        {isAutoHeightWidget(selectedId) && (
                          <label className="flex items-center justify-between text-[11px] cursor-pointer">
                            <span className="text-slate-300">Auto-hauteur (sans coupe)</span>
                            <input
                              type="checkbox"
                              checked={Boolean(selectedCfg.autoFitHeight)}
                              onChange={(e) =>
                                updateWidget(selectedId, { autoFitHeight: e.target.checked })
                              }
                              className="accent-red-500 w-3.5 h-3.5"
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-[11px] font-mono">
                      {(
                        [
                          { k: 'x', label: 'X' },
                          { k: 'y', label: 'Y' },
                          { k: 'width', label: 'L' },
                          { k: 'height', label: 'H' },
                        ] as const
                      ).map((f) => (
                        <label key={f.k} className="flex flex-col gap-0.5">
                          <span className="text-[9.5px] uppercase text-slate-500">{f.label}</span>
                          <input
                            type="number"
                            disabled={f.k === 'height' && Boolean(selectedCfg.autoFitHeight)}
                            value={Math.round(selectedCfg[f.k])}
                            onChange={(e) =>
                              updateWidget(selectedId, { [f.k]: Number(e.target.value) || 0 })
                            }
                            className="px-1.5 py-1 rounded bg-black/40 border border-white/[0.08] text-slate-100 disabled:opacity-45 focus:outline-none focus:border-white/30"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* BLOCK 2: Affichage & Conditions */}
                  <div className="space-y-3 rounded-lg bg-[#12141a] border border-white/[0.08] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                        Affichage &amp; Conditions
                      </span>
                      <span
                        className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          visibilityVerdict.visible
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {visibilityVerdict.visible ? 'VISIBLE' : 'MASQUÉ'}
                      </span>
                    </div>

                    {/* Sessions pills */}
                    <div>
                      <div className="text-[10.5px] text-slate-400 mb-1">Sessions autorisées</div>
                      <div className="grid grid-cols-3 gap-1 text-[11px]">
                        {(
                          [
                            { key: 'practice', label: 'Essais' },
                            { key: 'qualify', label: 'Qualif' },
                            { key: 'race', label: 'Course' },
                          ] as const
                        ).map((sessOpt) => {
                          const active = selectedVis.sessions[sessOpt.key];
                          return (
                            <button
                              key={sessOpt.key}
                              type="button"
                              onClick={() =>
                                updateVisibility({
                                  sessions: {
                                    ...selectedVis.sessions,
                                    [sessOpt.key]: !active,
                                  },
                                })
                              }
                              className={`py-1 rounded font-semibold border transition-colors ${
                                active
                                  ? 'bg-white/[0.12] border-white/25 text-white'
                                  : 'bg-black/30 border-white/[0.06] text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              {sessOpt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Driving state pills */}
                    <div>
                      <div className="text-[10.5px] text-slate-400 mb-1">États de conduite</div>
                      <div className="grid grid-cols-4 gap-1 text-[10.5px]">
                        {(
                          [
                            { key: 'inCar', label: 'Piste' },
                            { key: 'inPitLane', label: 'Stands' },
                            { key: 'inGarage', label: 'Garage' },
                            { key: 'inReplay', label: 'Replay' },
                          ] as const
                        ).map((st) => {
                          const active = selectedVis[st.key];
                          return (
                            <button
                              key={st.key}
                              type="button"
                              onClick={() => updateVisibility({ [st.key]: !active })}
                              className={`py-1 rounded font-semibold border transition-colors ${
                                active
                                  ? 'bg-white/[0.12] border-white/25 text-white'
                                  : 'bg-black/30 border-white/[0.06] text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Smart Trigger & Fade */}
                    <div className="grid grid-cols-[1fr_84px] gap-2 text-xs">
                      <label className="flex flex-col gap-1">
                        <span className="text-[10.5px] text-slate-400">Déclencheur</span>
                        <select
                          value={selectedVis.trigger}
                          onChange={(e) =>
                            updateVisibility({ trigger: e.target.value as VisibilityTrigger })
                          }
                          className="px-2 py-1 rounded bg-black/50 border border-white/[0.09] text-slate-100 text-[11px]"
                        >
                          {(Object.keys(VISIBILITY_TRIGGER_LABELS) as VisibilityTrigger[]).map(
                            (tr) => (
                              <option key={tr} value={tr} className="bg-[#0b0e14]">
                                {VISIBILITY_TRIGGER_LABELS[tr]}
                              </option>
                            )
                          )}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[10.5px] text-slate-400">Fondu</span>
                        <select
                          value={selectedVis.fadeDurationMs}
                          onChange={(e) =>
                            updateVisibility({ fadeDurationMs: Number(e.target.value) })
                          }
                          className="px-1.5 py-1 rounded bg-black/50 border border-white/[0.09] text-slate-100 text-[11px] font-mono"
                        >
                          <option value={0} className="bg-[#0b0e14]">0 ms</option>
                          <option value={150} className="bg-[#0b0e14]">150 ms</option>
                          <option value={220} className="bg-[#0b0e14]">220 ms</option>
                          <option value={400} className="bg-[#0b0e14]">400 ms</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  {/* BLOCK 3: Options spécifiques du widget */}
                  <div className="space-y-3 rounded-lg bg-[#12141a] border border-white/[0.08] p-3">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Options du widget ({selectedMeta.optionSchema.length})
                    </div>

                    {selectedMeta.optionSchema.map(renderSchemaOption)}

                    {selectedId === 'twitch-chat' && (
                      <label className="flex flex-col gap-1 text-xs pt-2 border-t border-white/10">
                        <span className="text-slate-400">Nom de chaîne Twitch (sans #)</span>
                        <input
                          type="text"
                          placeholder="ex: nom_de_chaine"
                          value={config.settings.twitchChannel}
                          onChange={(e) => updateSettings({ twitchChannel: e.target.value })}
                          className="px-2 py-1.5 rounded bg-black/40 border border-white/10 font-mono"
                        />
                      </label>
                    )}

                    {selectedId === 'browser-source' && (
                      <label className="flex flex-col gap-1 text-xs pt-2 border-t border-white/10">
                        <span className="text-slate-400">URL Web à intégrer (optionnel)</span>
                        <input
                          type="url"
                          placeholder="https://..."
                          value={config.settings.browserSourceUrl}
                          onChange={(e) => updateSettings({ browserSourceUrl: e.target.value })}
                          className="px-2 py-1.5 rounded bg-black/40 border border-white/10 font-mono text-[11px]"
                        />
                      </label>
                    )}

                    {selectedId === 'stream-counters' && (
                      <div className="grid grid-cols-3 gap-2 text-xs font-mono pt-2 border-t border-white/10">
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-slate-400">Wins</span>
                          <input
                            type="number"
                            value={config.settings.streamWins}
                            onChange={(e) =>
                              updateSettings({ streamWins: Number(e.target.value) || 0 })
                            }
                            className="px-2 py-1 rounded bg-black/40 border border-white/10"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-slate-400">Podiums</span>
                          <input
                            type="number"
                            value={config.settings.streamPodiums}
                            onChange={(e) =>
                              updateSettings({ streamPodiums: Number(e.target.value) || 0 })
                            }
                            className="px-2 py-1 rounded bg-black/40 border border-white/10"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-slate-400">iR Day</span>
                          <input
                            type="number"
                            value={config.settings.streamSessionIR}
                            onChange={(e) =>
                              updateSettings({ streamSessionIR: Number(e.target.value) || 0 })
                            }
                            className="px-2 py-1 rounded bg-black/40 border border-white/10"
                          />
                        </label>
                      </div>
                    )}

                    {selectedId === 'garage-cover' && (
                      <div className="space-y-2 text-xs pt-2 border-t border-white/10">
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-400">Titre affiché</span>
                          <input
                            type="text"
                            value={config.settings.garageCoverTitle}
                            onChange={(e) =>
                              updateSettings({ garageCoverTitle: e.target.value })
                            }
                            className="px-2 py-1 rounded bg-black/40 border border-white/10"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-slate-400">Sous-titre affiché</span>
                          <input
                            type="text"
                            value={config.settings.garageCoverSubtitle}
                            onChange={(e) =>
                              updateSettings({ garageCoverSubtitle: e.target.value })
                            }
                            className="px-2 py-1 rounded bg-black/40 border border-white/10"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* BLOCK 4: Style propre (Avancé) — collapsed by default */}
                  <details className="rounded-lg bg-[#12141a] border border-white/[0.08] p-3">
                    <summary className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-slate-400 cursor-pointer select-none">
                      <span className="flex items-center gap-1.5">
                        Style propre (Avancé)
                        {hasStyleOverrides && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                        )}
                      </span>
                      <span className="text-[9.5px] font-mono text-slate-500">Déplier</span>
                    </summary>

                    <div className="space-y-3 mt-3 pt-3 border-t border-white/[0.06]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">Surcharge locale</span>
                        <button
                          type="button"
                          onClick={handleApplyStyleToAll}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 flex items-center gap-1"
                        >
                          {appliedAllStyle ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Appliqué !
                            </>
                          ) : (
                            <>
                              <CopyCheck className="w-3 h-3" /> Copier à tous
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-300 shrink-0">Thème propre</span>
                        <select
                          value={selectedCfg.themeOverride ?? ''}
                          onChange={(e) =>
                            updateWidget(selectedId, {
                              themeOverride: e.target.value as ThemeId | '',
                            })
                          }
                          className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px] max-w-[175px]"
                        >
                          <option value="" className="bg-[#0b0e14]">Hériter du global</option>
                          {THEME_LIST.map((t) => (
                            <option key={t.id} value={t.id} className="bg-[#0b0e14]">
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-300 shrink-0">Surface</span>
                        <select
                          value={selectedCfg.surfaceOverride ?? 'inherit'}
                          onChange={(e) =>
                            updateWidget(selectedId, {
                              surfaceOverride: e.target.value as SurfaceStyle | 'inherit',
                            })
                          }
                          className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px] max-w-[175px]"
                        >
                          <option value="inherit" className="bg-[#0b0e14]">Hériter du global</option>
                          <option value="raised-glass" className="bg-[#0b0e14]">Verre fumé surélevé</option>
                          <option value="bordered" className="bg-[#0b0e14]">Mat encadré fin</option>
                          <option value="flat" className="bg-[#0b0e14]">Ardoise dense</option>
                          <option value="minimal" className="bg-[#0b0e14]">Minimal transparent</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">Fond perso</span>
                        <div className="flex items-center gap-1.5">
                          {selectedCfg.bgColorOverride && (
                            <button
                              type="button"
                              onClick={() => updateWidget(selectedId, { bgColorOverride: '' })}
                              className="text-[10px] text-amber-300 hover:underline"
                            >
                              Hériter
                            </button>
                          )}
                          <input
                            type="color"
                            value={selectedCfg.bgColorOverride || '#181a1f'}
                            onChange={(e) =>
                              updateWidget(selectedId, { bgColorOverride: e.target.value })
                            }
                            className="w-6 h-5 bg-transparent border border-white/15 rounded cursor-pointer"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300">Opacité fond</span>
                          <span className="font-mono text-slate-200">
                            {Math.round(selectedCfg.opacity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.15}
                          max={1}
                          step={0.02}
                          value={selectedCfg.opacity}
                          onChange={(e) =>
                            updateWidget(selectedId, { opacity: Number(e.target.value) })
                          }
                          className="w-full accent-red-500"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300">Taille police locale</span>
                          <span className="font-mono text-slate-200">
                            {Math.round((selectedCfg.fontScale ?? 1) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.85}
                          max={1.3}
                          step={0.05}
                          value={selectedCfg.fontScale ?? 1}
                          onChange={(e) =>
                            updateWidget(selectedId, { fontScale: Number(e.target.value) })
                          }
                          className="w-full accent-red-500"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-300">Accent propre</span>
                          <button
                            type="button"
                            onClick={() => updateWidget(selectedId, { accentOverride: '' })}
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${
                              !selectedCfg.accentOverride
                                ? 'border-white/25 bg-white/10 text-white'
                                : 'border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            Global
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {ACCENT_PRESETS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => updateWidget(selectedId, { accentOverride: c })}
                              className={`w-5 h-5 rounded-full border-2 ${
                                selectedCfg.accentOverride === c
                                  ? 'border-white scale-110'
                                  : 'border-transparent opacity-70 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                          <input
                            type="color"
                            value={selectedCfg.accentOverride || config.settings.accentColor}
                            onChange={(e) =>
                              updateWidget(selectedId, { accentOverride: e.target.value })
                            }
                            className="w-6 h-5 bg-transparent border border-white/15 rounded cursor-pointer ml-auto"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] text-slate-400">En-tête</span>
                          <select
                            value={selectedCfg.headerMode ?? 'inherit'}
                            onChange={(e) =>
                              updateWidget(selectedId, {
                                headerMode: e.target.value as 'inherit' | 'show' | 'hide',
                              })
                            }
                            className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
                          >
                            <option value="inherit" className="bg-[#0b0e14]">Auto</option>
                            <option value="show" className="bg-[#0b0e14]">Afficher</option>
                            <option value="hide" className="bg-[#0b0e14]">Masquer</option>
                          </select>
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] text-slate-400">Pied de page</span>
                          <select
                            value={selectedCfg.footerMode ?? 'inherit'}
                            onChange={(e) =>
                              updateWidget(selectedId, {
                                footerMode: e.target.value as 'inherit' | 'show' | 'hide',
                              })
                            }
                            className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
                          >
                            <option value="inherit" className="bg-[#0b0e14]">Auto</option>
                            <option value="show" className="bg-[#0b0e14]">Afficher</option>
                            <option value="hide" className="bg-[#0b0e14]">Masquer</option>
                          </select>
                        </label>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-300">Rayon coins</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateWidget(selectedId, {
                                borderRadiusOverride:
                                  selectedCfg.borderRadiusOverride >= 0
                                    ? -1
                                    : config.settings.borderRadius,
                              })
                            }
                            className="text-[10px] font-mono text-amber-300 hover:underline"
                          >
                            {selectedCfg.borderRadiusOverride >= 0
                              ? `${selectedCfg.borderRadiusOverride}px`
                              : 'Hériter'}
                          </button>
                        </div>
                        {selectedCfg.borderRadiusOverride >= 0 && (
                          <input
                            type="range"
                            min={0}
                            max={20}
                            step={1}
                            value={selectedCfg.borderRadiusOverride}
                            onChange={(e) =>
                              updateWidget(selectedId, {
                                borderRadiusOverride: Number(e.target.value),
                              })
                            }
                            className="w-full accent-red-500"
                          />
                        )}
                      </div>

                      <label className="flex items-center justify-between text-xs cursor-pointer">
                        <span className="text-slate-300">Mode compact</span>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedCfg.compact)}
                          onChange={(e) =>
                            updateWidget(selectedId, { compact: e.target.checked })
                          }
                          className="accent-red-500 w-4 h-4"
                        />
                      </label>
                    </div>
                  </details>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
