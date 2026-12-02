import React, { useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Check,
  Copy,
  Eye,
  EyeOff,
  Gauge,
  Layers,
  Lock,
  Palette,
  Radio,
  RotateCcw,
  Search,
  Sliders,
  Unlock,
  Volume2,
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
import type { WidgetId, WidgetOptionDef } from '../types/overlay';
import { TelemetryStudio } from './telemetry/TelemetryStudio';
import { WidgetRenderer } from './WidgetRenderer';

const ACCENT_PRESETS = [
  '#00d4ff',
  '#e10600',
  '#facc15',
  '#22c55e',
  '#ec4899',
  '#3b82f6',
  '#a855f7',
  '#f97316',
];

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

  const { config: baseConfig, iracingConnected, updateSettings, updateWidget, resetLayout } = useAppConfig();
  const effectivePort = urlPort ?? baseConfig.settings.serverPort;
  const { telemetry, inputHistory, wsConnected, remoteConfig } = useTelemetry(effectivePort);
  const config = !window.apexAPI && remoteConfig ? remoteConfig : baseConfig;
  const [selectedId, setSelectedId] = useState<WidgetId>('standings');
  const [inspectorTab, setInspectorTab] = useState<'widget' | 'theme'>('widget');
  const [activeView, setActiveView] = useState<'overlays' | 'telemetry'>(() =>
    new URLSearchParams(window.location.search).get('view') === 'telemetry' ? 'telemetry' : 'overlays'
  );
  const [search, setSearch] = useState('');
  const [copiedObs, setCopiedObs] = useState(false);

  const selectedMeta = WIDGET_MAP[selectedId];
  const selectedCfg = config.widgets[selectedId];
  const activeTheme = THEME_PRESETS[config.settings.themeId] ?? THEME_PRESETS['motorsport-dark'];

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

    return null;
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#07090d] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 border-b border-white/10 bg-[#0b0e14] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-slate-950 shadow-lg shrink-0"
            style={{ backgroundColor: config.settings.accentColor }}
          >
            <Gauge className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black tracking-wide text-white">ApexOverlay</h1>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 whitespace-nowrap">
                {WIDGET_REGISTRY.length} WIDGETS · {activeTheme.name.toUpperCase()}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {activeCount} actif{activeCount > 1 ? 's' : ''} ·{' '}
              <span className="font-mono text-slate-300">Ctrl+Shift+L / H</span>
            </div>
          </div>

          {/* Primary View Switch: Overlays vs 3D Telemetry & Setup */}
          <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/10 p-0.5 text-xs ml-1 shrink-0">
            <button
              onClick={() => setActiveView('overlays')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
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
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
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
          {/* Quick Theme Toggle Button */}
          {activeView === 'overlays' && (
            <button
              onClick={() =>
                setInspectorTab((t) => (t === 'theme' ? 'widget' : 'theme'))
              }
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border whitespace-nowrap transition-colors ${
                inspectorTab === 'theme'
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                  : 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Thèmes
            </button>
          )}

          {/* Telemetry Source Switch */}
          <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/10 p-0.5 text-xs">
            <button
              onClick={() => updateSettings({ mode: 'auto' })}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-colors ${
                config.settings.mode === 'auto'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              iRacing Live
            </button>
            <button
              onClick={() => updateSettings({ mode: 'demo' })}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-colors ${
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
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 ${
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
              ? 'Démo Spa 30Hz'
              : iracingConnected
              ? 'iRacing Connecté'
              : 'En attente iRacing'}
          </div>

          {/* Lock / Unlock */}
          <button
            onClick={() => updateSettings({ locked: !config.settings.locked })}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              config.settings.locked
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
            }`}
            title="Verrouiller / déverrouiller les overlays (click-through)"
          >
            {config.settings.locked ? (
              <>
                <Lock className="w-3.5 h-3.5" /> Verrouillé
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" /> Déplacement libre
              </>
            )}
          </button>

          {/* Show / Hide */}
          <button
            onClick={() => updateSettings({ overlaysVisible: !config.settings.overlaysVisible })}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
              config.settings.overlaysVisible
                ? 'bg-white/[0.06] border-white/15 text-slate-200 hover:bg-white/10'
                : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
            }`}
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
            className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-white/[0.05] border border-white/10 text-slate-300 hover:text-white"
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
            style={{
              backgroundImage:
                'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            {telemetry ? (
              <div
                className="relative shadow-2xl transition-all"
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

            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-500 pointer-events-none">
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

        {/* Right Inspector: Tabbed Widget Customization & Global Themes */}
        <aside className="w-[336px] shrink-0 border-l border-white/10 bg-[#090c11] flex flex-col overflow-hidden">
          {/* Inspector Switch Tabs */}
          <div className="grid grid-cols-2 p-2 gap-1.5 border-b border-white/10 bg-[#0b0e14] shrink-0">
            <button
              onClick={() => setInspectorTab('widget')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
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
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                inspectorTab === 'theme'
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-amber-400" />
              Thème global
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {inspectorTab === 'theme' ? (
              <>
                {/* 6 Global Theme Presets */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Thèmes visuels (tous les widgets)
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {THEME_LIST.map((preset) => {
                      const active = config.settings.themeId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          onClick={() =>
                            updateSettings({
                              themeId: preset.id,
                              accentColor: preset.defaultAccent,
                              borderRadius: preset.defaultRadius,
                            })
                          }
                          className={`text-left rounded-xl p-2.5 border transition-all flex items-center gap-3 ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/10'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          <div
                            className="w-10 h-10 rounded-lg border shrink-0 flex items-center justify-center"
                            style={{
                              backgroundColor: `rgb(${preset.bgRgb})`,
                              borderColor: preset.borderColor,
                              borderRadius: `${preset.defaultRadius}px`,
                            }}
                          >
                            <span
                              className="w-4 h-4 rounded-full"
                              style={{ backgroundColor: preset.defaultAccent }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-white flex items-center justify-between">
                              <span>{preset.name}</span>
                              {active && (
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                                  ACTIF
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                              {preset.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Global Appearance Controls */}
                <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-slate-400">
                    Style global partagé
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300">Couleur d’accent globale</span>
                      <input
                        type="color"
                        value={config.settings.accentColor}
                        onChange={(e) => updateSettings({ accentColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border border-white/15 rounded cursor-pointer"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCENT_PRESETS.map((c) => (
                        <button
                          key={c}
                          onClick={() => updateSettings({ accentColor: c })}
                          className={`w-6 h-6 rounded-full border-2 transition-transform ${
                            config.settings.accentColor === c
                              ? 'border-white scale-110'
                              : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Rayon des coins</span>
                      <span className="font-mono text-cyan-300">
                        {config.settings.borderRadius}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={1}
                      value={config.settings.borderRadius}
                      onChange={(e) =>
                        updateSettings({ borderRadius: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Taille texte globale</span>
                    <div className="flex rounded-lg bg-black/40 border border-white/10 p-0.5 font-mono">
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          onClick={() => updateSettings({ fontSize: sz })}
                          className={`px-2 py-0.5 rounded uppercase text-[10px] font-bold ${
                            config.settings.fontSize === sz
                              ? 'bg-cyan-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-slate-300">Afficher les en-têtes</span>
                    <input
                      type="checkbox"
                      checked={config.settings.showHeaders}
                      onChange={(e) => updateSettings({ showHeaders: e.target.checked })}
                      className="accent-cyan-400 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-slate-300">Flou glassmorphism (Blur)</span>
                    <input
                      type="checkbox"
                      checked={config.settings.blurEnabled}
                      onChange={(e) => updateSettings({ blurEnabled: e.target.checked })}
                      className="accent-cyan-400 w-4 h-4"
                    />
                  </label>
                </div>

                {/* Spotter & Crew Chief Voice Global Settings */}
                <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                    <Volume2 className="w-3.5 h-3.5" />
                    Voix Spotter &amp; Crew Chief (TTS local)
                  </div>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-slate-300">Activer annonces vocales</span>
                    <input
                      type="checkbox"
                      checked={config.settings.spotterVoiceEnabled}
                      onChange={(e) =>
                        updateSettings({ spotterVoiceEnabled: e.target.checked })
                      }
                      className="accent-emerald-400 w-4 h-4"
                    />
                  </label>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Langue radio</span>
                    <select
                      value={config.settings.voiceLanguage}
                      onChange={(e) =>
                        updateSettings({ voiceLanguage: e.target.value as 'fr' | 'en' })
                      }
                      className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100"
                    >
                      <option value="fr" className="bg-[#0b0e14]">Français</option>
                      <option value="en" className="bg-[#0b0e14]">English</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Volume voix</span>
                      <span className="font-mono text-slate-200">
                        {Math.round(config.settings.voiceVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={config.settings.voiceVolume}
                      onChange={(e) =>
                        updateSettings({ voiceVolume: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-400"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-300 truncate">
                    {selectedMeta.name}
                  </div>
                  <button
                    onClick={handleResetSelectedWidget}
                    className="text-[10px] font-semibold px-2 py-1 rounded bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 flex items-center gap-1"
                    title="Réinitialiser ce widget aux valeurs par défaut"
                  >
                    <RotateCcw className="w-3 h-3" /> Réinitialiser
                  </button>
                </div>

                {/* Universal Per-Widget Appearance Overrides */}
                <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-slate-400">
                    Apparence du widget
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

                  {/* Header Override */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">En-tête</span>
                    <select
                      value={selectedCfg.headerMode ?? 'inherit'}
                      onChange={(e) =>
                        updateWidget(selectedId, {
                          headerMode: e.target.value as 'inherit' | 'show' | 'hide',
                        })
                      }
                      className="px-2 py-1 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
                    >
                      <option value="inherit" className="bg-[#0b0e14]">Suivre thème</option>
                      <option value="show" className="bg-[#0b0e14]">Toujours afficher</option>
                      <option value="hide" className="bg-[#0b0e14]">Toujours masquer</option>
                    </select>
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
