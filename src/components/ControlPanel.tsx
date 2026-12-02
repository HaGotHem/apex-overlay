import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Eye,
  EyeOff,
  Gauge,
  Lock,
  Radio,
  RotateCcw,
  Search,
  Sliders,
  Unlock,
} from 'lucide-react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useTelemetry } from '../hooks/useTelemetry';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  WIDGET_MAP,
  WIDGET_REGISTRY,
} from '../registry/widgets';
import type { WidgetId } from '../types/overlay';
import { WidgetRenderer } from './WidgetRenderer';

const ACCENT_PRESETS = [
  '#00d4ff',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#a855f7',
  '#3b82f6',
  '#ec4899',
];

export const ControlPanel: React.FC = () => {
  const { config, iracingConnected, updateSettings, updateWidget, resetLayout } = useAppConfig();
  const { telemetry, inputHistory, wsConnected } = useTelemetry(config.settings.serverPort);
  const [selectedId, setSelectedId] = useState<WidgetId>('standings');
  const [search, setSearch] = useState('');
  const [copiedObs, setCopiedObs] = useState(false);

  const selectedMeta = WIDGET_MAP[selectedId];
  const selectedCfg = config.widgets[selectedId];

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

  return (
    <div className="w-full h-full flex flex-col bg-[#07090d] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 border-b border-white/10 bg-[#0b0e14] px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-slate-950 shadow-lg"
            style={{ backgroundColor: config.settings.accentColor }}
          >
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black tracking-wide text-white">ApexOverlay</h1>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-cyan-300">
                LOCAL · SANS COMPTE
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {activeCount} overlay{activeCount > 1 ? 's' : ''} actif{activeCount > 1 ? 's' : ''} ·{' '}
              Raccourcis : <span className="font-mono text-slate-300">Ctrl+Shift+L</span> (verrou) ·{' '}
              <span className="font-mono text-slate-300">Ctrl+Shift+H</span> (masquer)
            </div>
          </div>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-2">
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
              Simulation Démo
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

          {/* Reset */}
          <button
            onClick={() => resetLayout()}
            className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-slate-400 hover:text-white"
            title="Réinitialiser toutes les positions et réglages"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main 3-Column Layout */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Sidebar: 7 Categories & All 39 Widgets */}
        <aside className="w-64 shrink-0 border-r border-white/10 bg-[#090c11] flex flex-col">
          <div className="p-3 border-b border-white/10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un overlay..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
            {filteredByCategory.map((group) => (
              <div key={group.category}>
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-500 tracking-wide">
                  {group.label}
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

                        {/* Toggle Pill */}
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
          {/* Selected Widget Subheader */}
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

          {/* Live Preview Canvas */}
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

            {/* Live telemetry status footer */}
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

        {/* Right Inspector: Widget Appearance, Geometry & Specific Settings */}
        <aside className="w-80 shrink-0 border-l border-white/10 bg-[#090c11] flex flex-col overflow-y-auto p-4 space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Sliders className="w-4 h-4 text-cyan-400" />
            Paramètres · {selectedMeta.name}
          </div>

          {/* Opacity & Scale */}
          <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">Opacité fond</span>
                <span className="font-mono text-slate-200">
                  {Math.round(selectedCfg.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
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
                <span className="text-slate-400">Échelle</span>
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
          </div>

          {/* Position & Size */}
          <div className="space-y-2 rounded-xl bg-white/[0.03] border border-white/10 p-3">
            <div className="text-[11px] font-semibold text-slate-400">Position & Dimensions (px)</div>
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

          {/* Widget-specific options */}
          <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
            <div className="text-[11px] font-semibold text-slate-400">Options du widget</div>

            {selectedId === 'standings' && (
              <>
                <label className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Lignes max</span>
                  <input
                    type="number"
                    min={4}
                    max={30}
                    value={Number(selectedCfg.settings.maxRows ?? 12)}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { maxRows: Number(e.target.value) },
                      })
                    }
                    className="w-16 px-2 py-1 rounded bg-black/40 border border-white/10 font-mono text-right"
                  />
                </label>
                <label className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Afficher iRating / Licence</span>
                  <input
                    type="checkbox"
                    checked={selectedCfg.settings.showIRating !== false}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { showIRating: e.target.checked },
                      })
                    }
                    className="accent-cyan-400"
                  />
                </label>
              </>
            )}

            {selectedId === 'relative' && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Devant</span>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={Number(selectedCfg.settings.carsAhead ?? 4)}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { carsAhead: Number(e.target.value) },
                      })
                    }
                    className="px-2 py-1 rounded bg-black/40 border border-white/10 font-mono"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Derrière</span>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={Number(selectedCfg.settings.carsBehind ?? 4)}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { carsBehind: Number(e.target.value) },
                      })
                    }
                    className="px-2 py-1 rounded bg-black/40 border border-white/10 font-mono"
                  />
                </label>
              </div>
            )}

            {selectedId === 'fuel-calculator' && (
              <label className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Marge sécurité (tours)</span>
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={5}
                  value={Number(selectedCfg.settings.safetyLaps ?? 1)}
                  onChange={(e) =>
                    updateWidget(selectedId, {
                      settings: { safetyLaps: Number(e.target.value) },
                    })
                  }
                  className="w-20 px-2 py-1 rounded bg-black/40 border border-white/10 font-mono text-right"
                />
              </label>
            )}

            {selectedId === 'inputs-graph' && (
              <>
                <label className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Courbe volant</span>
                  <input
                    type="checkbox"
                    checked={selectedCfg.settings.showSteering !== false}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { showSteering: e.target.checked },
                      })
                    }
                    className="accent-cyan-400"
                  />
                </label>
                <label className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Courbe embrayage</span>
                  <input
                    type="checkbox"
                    checked={selectedCfg.settings.showClutch === true}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { showClutch: e.target.checked },
                      })
                    }
                    className="accent-cyan-400"
                  />
                </label>
              </>
            )}

            {selectedId === 'delta' && (
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-400">Référence Delta</span>
                <select
                  value={String(selectedCfg.settings.reference ?? 'best')}
                  onChange={(e) =>
                    updateWidget(selectedId, { settings: { reference: e.target.value } })
                  }
                  className="px-2 py-1.5 rounded bg-black/40 border border-white/10 text-slate-100"
                >
                  <option value="best">Meilleur tour personnel</option>
                  <option value="optimal">Tour optimal (secteurs)</option>
                  <option value="session">Meilleur tour session</option>
                </select>
              </label>
            )}

            {selectedId === 'radar' && (
              <label className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Portée radar (m)</span>
                <input
                  type="number"
                  min={10}
                  max={40}
                  value={Number(selectedCfg.settings.rangeMeters ?? 20)}
                  onChange={(e) =>
                    updateWidget(selectedId, {
                      settings: { rangeMeters: Number(e.target.value) },
                    })
                  }
                  className="w-20 px-2 py-1 rounded bg-black/40 border border-white/10 font-mono text-right"
                />
              </label>
            )}

            {selectedId === 'custom-readout' && (
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-400">Canaux (séparés par virgule)</span>
                <input
                  type="text"
                  value={String(selectedCfg.settings.channels ?? '')}
                  onChange={(e) =>
                    updateWidget(selectedId, { settings: { channels: e.target.value } })
                  }
                  className="px-2 py-1.5 rounded bg-black/40 border border-white/10 font-mono text-[11px]"
                />
                <span className="text-[10px] text-slate-500">
                  Dispo : brakeBias, tcLevel, absLevel, oilTemp, waterTemp, fuelPress, engineMap, rpm, voltage
                </span>
              </label>
            )}

            {selectedId === 'twitch-chat' && (
              <label className="flex flex-col gap-1 text-xs">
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
              <label className="flex flex-col gap-1 text-xs">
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
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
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
              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between">
                  <span className="text-slate-300">Forcer l’aperçu du cache</span>
                  <input
                    type="checkbox"
                    checked={selectedCfg.settings.forcePreview === true}
                    onChange={(e) =>
                      updateWidget(selectedId, {
                        settings: { forcePreview: e.target.checked },
                      })
                    }
                    className="accent-cyan-400"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Titre affiché</span>
                  <input
                    type="text"
                    value={config.settings.garageCoverTitle}
                    onChange={(e) => updateSettings({ garageCoverTitle: e.target.value })}
                    className="px-2 py-1 rounded bg-black/40 border border-white/10"
                  />
                </label>
              </div>
            )}

            {/* Accent Color */}
            <div className="pt-2 border-t border-white/10">
              <div className="text-[11px] text-slate-400 mb-2">Couleur d’accent globale</div>
              <div className="flex items-center gap-2">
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
          </div>

          {/* OBS Info Box */}
          <div className="rounded-xl bg-cyan-500/5 border border-cyan-500/20 p-3 text-[11px] text-slate-300 space-y-1.5">
            <div className="font-bold text-cyan-300">Mode iRacing + OBS Studio</div>
            <p className="text-slate-400 leading-relaxed">
              Lancez iRacing en mode <strong>Fenêtré sans bordures</strong> (Borderless Windowed) pour afficher les overlays au-dessus du jeu. Appuyez sur{' '}
              <code className="text-cyan-300">Ctrl+Shift+L</code> pour verrouiller les clics.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
