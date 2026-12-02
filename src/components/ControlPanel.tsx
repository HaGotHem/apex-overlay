import React, { useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Check,
  Copy,
  CopyCheck,
  Eye,
  EyeOff,
  FolderKanban,
  Gauge,
  Layers,
  Lock,
  Palette,
  Radio,
  RotateCcw,
  Search,
  Sliders,
  Unlock,
} from 'lucide-react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useTelemetry } from '../hooks/useTelemetry';
import { THEME_LIST, THEME_PRESETS } from '../registry/themes';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  createDefaultWidgetConfig,
  WIDGET_MAP,
  WIDGET_REGISTRY,
} from '../registry/widgets';
import type { SurfaceStyle, ThemeId, WidgetId, WidgetOptionDef } from '../types/overlay';
import { ColumnsEditor } from './ColumnsEditor';
import { ProfilesTab } from './ProfilesTab';
import { StyleStudioTab } from './StyleStudioTab';
import { TelemetryStudio } from './telemetry/TelemetryStudio';
import { WidgetRenderer } from './WidgetRenderer';

const ACCENT_PRESETS = [
  '#facc15',
  '#4DE95F',
  '#2b6bff',
  '#ff7a3c',
  '#1fc8b4',
  '#c75bff',
  '#00d4ff',
  '#e10600',
];

type PreviewBackdrop = 'track' | 'dark' | 'day' | 'checker';

function getBackdropStyle(backdrop: PreviewBackdrop): React.CSSProperties {
  if (backdrop === 'track') {
    return {
      backgroundImage: [
        'radial-gradient(ellipse 80% 55% at 50% 18%, rgba(56, 189, 248, 0.24), transparent 60%)',
        'radial-gradient(ellipse 65% 45% at 22% 78%, rgba(34, 197, 94, 0.16), transparent 55%)',
        'radial-gradient(ellipse 60% 45% at 80% 80%, rgba(239, 68, 68, 0.14), transparent 55%)',
        'linear-gradient(180deg, #1b2434 0%, #161b24 38%, #1e2128 62%, #0e1015 100%)',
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
      backgroundColor: '#1a1f29',
      backgroundImage:
        'linear-gradient(45deg, #242b38 25%, transparent 25%), linear-gradient(-45deg, #242b38 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #242b38 75%), linear-gradient(-45deg, transparent 75%, #242b38 75%)',
      backgroundSize: '24px 24px',
      backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0px',
    };
  }
  return {
    backgroundImage:
      'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
  };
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
    applyProfile,
    saveProfile,
    deleteProfile,
    applyStyleToAllWidgets,
    importConfig,
    resetLayout,
  } = useAppConfig();
  const effectivePort = urlPort ?? baseConfig.settings.serverPort;
  const { telemetry, inputHistory, wsConnected, remoteConfig } = useTelemetry(effectivePort);
  const config = !window.apexAPI && remoteConfig ? remoteConfig : baseConfig;
  const [selectedId, setSelectedId] = useState<WidgetId>('standings');
  const [inspectorTab, setInspectorTab] = useState<'widget' | 'theme' | 'profiles'>('widget');
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('track');
  const [activeView, setActiveView] = useState<'overlays' | 'telemetry'>(() =>
    new URLSearchParams(window.location.search).get('view') === 'telemetry' ? 'telemetry' : 'overlays'
  );
  const [search, setSearch] = useState('');
  const [copiedObs, setCopiedObs] = useState(false);
  const [appliedAllStyle, setAppliedAllStyle] = useState(false);

  const selectedMeta = WIDGET_MAP[selectedId];
  const selectedCfg = config.widgets[selectedId];
  const activeTheme = THEME_PRESETS[config.settings.themeId] ?? THEME_PRESETS['lumina-broadcast'];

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
            className="accent-cyan-400 w-4 h-4 rounded cursor-pointer"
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
            <span className="font-mono text-cyan-300 font-semibold">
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
              className="flex-1 accent-cyan-400"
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
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 focus:outline-none focus:border-cyan-400"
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
            className="px-2 py-1.5 rounded bg-black/40 border border-white/10 font-mono text-[11px] text-slate-100 focus:outline-none focus:border-cyan-400"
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

  return (
    <div className="w-full h-full flex flex-col bg-[#07090d] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 border-b border-white/10 bg-[#0b0e14] px-3.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-slate-950 shadow-lg shrink-0"
            style={{ backgroundColor: config.settings.accentColor }}
          >
            <Gauge className="w-5 h-5" />
          </div>
          <div className="min-w-0 overflow-hidden shrink">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black tracking-wide text-white truncate">ApexOverlay</h1>
              <span className="hidden 2xl:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 whitespace-nowrap">
                {WIDGET_REGISTRY.length} WIDGETS · {activeTheme.name.toUpperCase()}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {activeCount} actif{activeCount > 1 ? 's' : ''} · {activeTheme.name}
            </div>
          </div>

          {/* Primary View Switch: Overlays vs 3D Telemetry & Setup */}
          <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/10 p-0.5 text-xs ml-1 shrink-0">
            <button
              onClick={() => setActiveView('overlays')}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeView === 'overlays'
                  ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Overlays
            </button>
            <button
              onClick={() => setActiveView('telemetry')}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeView === 'telemetry'
                  ? 'bg-indigo-500/25 text-indigo-300 border border-indigo-400/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              Télémétrie 3D &amp; Setup
            </button>
          </div>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Profile Switcher */}
          {activeView === 'overlays' && (
            <select
              value={config.activeProfileId}
              onChange={(e) => applyProfile(e.target.value)}
              title="Changer rapidement de profil (Ctrl+Shift+1..5)"
              className="px-2 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.05] border border-white/10 text-slate-200 focus:outline-none focus:border-cyan-400 max-w-[140px]"
            >
              {config.profiles.map((p, idx) => (
                <option key={p.id} value={p.id} className="bg-[#0b0e14]">
                  {idx < 5 ? `[${idx + 1}] ` : ''}
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {/* Quick Style Studio Toggle Button */}
          {activeView === 'overlays' && (
            <button
              onClick={() =>
                setInspectorTab((t) => (t === 'theme' ? 'widget' : 'theme'))
              }
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border whitespace-nowrap transition-colors ${
                inspectorTab === 'theme'
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                  : 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Styles
            </button>
          )}

          {/* Telemetry Source Switch */}
          <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/10 p-0.5 text-xs">
            <button
              onClick={() => updateSettings({ mode: 'auto' })}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                config.settings.mode === 'auto'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Live
            </button>
            <button
              onClick={() => updateSettings({ mode: 'demo' })}
              className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                config.settings.mode === 'demo'
                  ? 'bg-cyan-500/25 text-cyan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Démo
            </button>
          </div>

          {/* Connection pill */}
          <div
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 whitespace-nowrap ${
              config.settings.mode === 'demo'
                ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                : iracingConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                config.settings.mode === 'demo'
                  ? 'bg-cyan-400 animate-pulse'
                  : iracingConnected
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-amber-400'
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
            onClick={() => updateSettings({ locked: !config.settings.locked })}
            className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border whitespace-nowrap transition-colors ${
              config.settings.locked
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
            }`}
            title="Verrouiller / déverrouiller les overlays (click-through · Ctrl+Shift+L)"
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
            onClick={() => updateSettings({ overlaysVisible: !config.settings.overlaysVisible })}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border whitespace-nowrap transition-colors ${
              config.settings.overlaysVisible
                ? 'bg-white/[0.06] border-white/15 text-slate-200 hover:bg-white/10'
                : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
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
            onClick={() =>
              updateSettings({
                units: config.settings.units === 'metric' ? 'imperial' : 'metric',
              })
            }
            className="px-2 py-1.5 rounded-lg text-xs font-mono font-bold bg-white/[0.05] border border-white/10 text-slate-300 hover:text-white"
            title="Changer les unités (Métrique / Impérial)"
          >
            {config.settings.units === 'metric' ? 'KM/H' : 'MPH'}
          </button>

          {/* Reset All */}
          <button
            onClick={() => resetLayout()}
            className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-slate-400 hover:text-white"
            title="Réinitialiser toutes les positions et réglages"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {activeView === 'telemetry' ? (
        <TelemetryStudio />
      ) : (
        <div className="flex-1 min-h-0 flex">
        {/* Left Sidebar: 8 Categories & All 45 Widgets */}
        <aside className="w-64 shrink-0 border-r border-white/10 bg-[#090c11] flex flex-col">
          <div className="p-3 border-b border-white/10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Rechercher parmi ${WIDGET_REGISTRY.length} widgets...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
            {filteredByCategory.map((group) => (
              <div key={group.category}>
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-500 tracking-wide flex items-center justify-between">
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
                        className={`flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-white/[0.09] text-white border border-white/10'
                            : 'text-slate-300 hover:bg-white/[0.04] border border-transparent'
                        }`}
                      >
                        <span className="text-[13px] font-semibold truncate pr-2">{w.name}</span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateWidget(w.id, { enabled: !isEnabled });
                          }}
                          className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                            isEnabled ? 'bg-cyan-500' : 'bg-slate-700'
                          }`}
                          aria-label={`Activer ${w.name}`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                              isEnabled ? 'translate-x-4' : 'translate-x-0'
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

        {/* Center Stage: Live Interactive Preview */}
        <main className="flex-1 min-w-0 flex flex-col bg-[#06080c] relative">
          <div className="px-6 py-4 border-b border-white/10 bg-[#0a0d13] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-white">{selectedMeta.name}</h2>
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-400">
                  {CATEGORY_LABELS[selectedMeta.category]}
                </span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                    selectedCfg.enabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {selectedCfg.enabled ? 'ACTIF À L’ÉCRAN' : 'INACTIF'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{selectedMeta.description}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopyObs}
                className="px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                title={obsUrl}
              >
                {copiedObs ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" /> URL OBS copiée
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-cyan-400" /> URL OBS
                  </>
                )}
              </button>

              <button
                onClick={() => updateWidget(selectedId, { enabled: !selectedCfg.enabled })}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  selectedCfg.enabled
                    ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                    : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                }`}
              >
                {selectedCfg.enabled ? 'Désactiver l’overlay' : 'Afficher sur l’écran'}
              </button>
            </div>
          </div>

          <div
            className="flex-1 min-h-0 flex items-center justify-center p-8 overflow-auto relative"
            style={getBackdropStyle(backdrop)}
          >
            {/* Preview Backdrop Switcher (test glassmorphism & contrast live) */}
            <div className="absolute top-3 right-4 flex items-center gap-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/10 p-1 text-[10px] z-10">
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
                      ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {telemetry ? (
              <div
                className="relative transition-all"
                style={{
                  width: Math.min(820, selectedCfg.width),
                  height: Math.min(520, selectedCfg.height),
                }}
              >
                <WidgetRenderer
                  widgetId={selectedId}
                  telemetry={telemetry}
                  inputHistory={inputHistory}
                  config={config}
                  widgetConfig={selectedCfg}
                />
              </div>
            ) : (
              <div className="text-center text-slate-400 text-xs font-mono">
                <div className="mb-2">
                  {wsConnected
                    ? 'En attente de la première trame télémétrie...'
                    : `Connexion au serveur local ws://127.0.0.1:${config.settings.serverPort}/ws...`}
                </div>
              </div>
            )}

            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-400/80 pointer-events-none">
              <span>
                Circuit : {telemetry?.session.trackName ?? '--'} · Voiture :{' '}
                {telemetry?.player.carName ?? '--'}
              </span>
              <span>
                OBS Server : http://127.0.0.1:{config.settings.serverPort}
              </span>
            </div>
          </div>
        </main>

        {/* Right Inspector: Tabbed Widget Customization, Style Studio & Profiles */}
        <aside className="w-[348px] shrink-0 border-l border-white/10 bg-[#090c11] flex flex-col overflow-hidden">
          {/* Inspector Switch Tabs */}
          <div className="grid grid-cols-3 p-2 gap-1 border-b border-white/10 bg-[#0b0e14] shrink-0">
            <button
              onClick={() => setInspectorTab('widget')}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                inspectorTab === 'widget'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              Widget
            </button>
            <button
              onClick={() => setInspectorTab('theme')}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                inspectorTab === 'theme'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-amber-400" />
              Style
            </button>
            <button
              onClick={() => setInspectorTab('profiles')}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                inspectorTab === 'profiles'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5 text-emerald-400" />
              Profils
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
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
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-300 truncate">
                    {selectedMeta.name}
                  </div>
                  <button
                    onClick={handleResetSelectedWidget}
                    className="text-[10px] font-semibold px-2 py-1 rounded bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 flex items-center gap-1 shrink-0"
                    title="Réinitialiser ce widget aux valeurs par défaut"
                  >
                    <RotateCcw className="w-3 h-3" /> Défaut
                  </button>
                </div>

                {/* Universal Per-Widget Appearance Overrides */}
                <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-semibold text-slate-400">
                      Apparence du widget
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyStyleToAll}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-300 flex items-center gap-1 transition-colors"
                      title="Copier le thème, surface, opacité, police et en-tête de ce widget vers tous les autres"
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

                  {/* Per-widget Theme Override */}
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

                  {/* Per-widget Surface Override */}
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
                      <option value="raised-glass" className="bg-[#0b0e14]">Liquid Glass (GO Fast)</option>
                      <option value="bordered" className="bg-[#0b0e14]">Mat encadré (RaceLab)</option>
                      <option value="flat" className="bg-[#0b0e14]">Ardoise dense (P1Doks)</option>
                      <option value="minimal" className="bg-[#0b0e14]">Minimal transparent</option>
                    </select>
                  </div>

                  {/* Per-widget Custom Background Color */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Fond perso</span>
                    <div className="flex items-center gap-1.5">
                      {selectedCfg.bgColorOverride && (
                        <button
                          type="button"
                          onClick={() => updateWidget(selectedId, { bgColorOverride: '' })}
                          className="text-[10px] text-cyan-300 hover:underline"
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
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Échelle fenêtre</span>
                      <span className="font-mono text-slate-200">
                        {Math.round(selectedCfg.scale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.65}
                      max={1.5}
                      step={0.05}
                      value={selectedCfg.scale}
                      onChange={(e) =>
                        updateWidget(selectedId, { scale: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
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
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  {/* Per-widget Accent Override */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-300">Accent propre</span>
                      <button
                        onClick={() => updateWidget(selectedId, { accentOverride: '' })}
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${
                          !selectedCfg.accentOverride
                            ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                            : 'border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        Thème global
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ACCENT_PRESETS.map((c) => (
                        <button
                          key={c}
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

                  {/* Header & Footer Overrides */}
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

                  {/* Border Radius Override */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-300">Rayon coins</span>
                      <button
                        onClick={() =>
                          updateWidget(selectedId, {
                            borderRadiusOverride:
                              selectedCfg.borderRadiusOverride >= 0
                                ? -1
                                : config.settings.borderRadius,
                          })
                        }
                        className="text-[10px] font-mono text-cyan-300 hover:underline"
                      >
                        {selectedCfg.borderRadiusOverride >= 0
                          ? `${selectedCfg.borderRadiusOverride}px (auto)`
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
                        className="w-full accent-cyan-400"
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
                      className="accent-cyan-400 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-slate-300">Afficher hors piste</span>
                    <input
                      type="checkbox"
                      checked={selectedCfg.showWhenOffTrack !== false}
                      onChange={(e) =>
                        updateWidget(selectedId, { showWhenOffTrack: e.target.checked })
                      }
                      className="accent-cyan-400 w-4 h-4"
                    />
                  </label>
                </div>

                {/* Position & Size */}
                <div className="space-y-2 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-slate-400">
                    Position &amp; Dimensions (px)
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    {(['x', 'y', 'width', 'height'] as const).map((field) => (
                      <label key={field} className="flex flex-col gap-1">
                        <span className="text-[10px] uppercase text-slate-500">{field}</span>
                        <input
                          type="number"
                          value={Math.round(selectedCfg[field])}
                          onChange={(e) =>
                            updateWidget(selectedId, { [field]: Number(e.target.value) || 0 })
                          }
                          className="px-2 py-1 rounded bg-black/40 border border-white/10 text-slate-100 focus:outline-none focus:border-cyan-400"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Specific Options Schema */}
                <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-slate-400">
                    Options spécifiques ({selectedMeta.optionSchema.length})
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
              </>
            )}
          </div>
        </aside>
        </div>
      )}
    </div>
  );
};
