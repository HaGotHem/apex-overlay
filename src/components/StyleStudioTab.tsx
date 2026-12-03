import React from 'react';
import {
  Eye,
  Layers,
  Sparkles,
  Type,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  COLORBLIND_PALETTES,
  FONT_FAMILY_OPTIONS,
  THEME_LIST,
  type ThemePreset,
} from '../registry/themes';
import type {
  AppConfig,
  BadgeStyle,
  ClassBarStyle,
  ColorblindMode,
  DensityMode,
  FontFamilyId,
  PlayerRowStyle,
  SurfaceStyle,
} from '../types/overlay';

const ACCENT_PRESETS = [
  '#facc15',
  '#4DE95F',
  '#2b6bff',
  '#e8ecf3',
  '#ff7a3c',
  '#1fc8b4',
  '#c75bff',
  '#00d4ff',
  '#e10600',
  '#ec4899',
];

interface StyleStudioTabProps {
  config: AppConfig;
  updateSettings: (patch: Partial<AppConfig['settings']>) => void;
}

const ThemeSwatchCard: React.FC<{
  preset: ThemePreset;
  active: boolean;
  onSelect: () => void;
}> = ({ preset, active, onSelect }) => (
  <button
    type="button"
    onClick={onSelect}
    className={`text-left rounded-xl p-2.5 border transition-all flex items-center gap-2.5 w-full ${
      active
        ? 'border-cyan-400 bg-cyan-500/10'
        : 'border-white/10 bg-white/[0.025] hover:bg-white/[0.06]'
    }`}
  >
    {/* Mini live visual preview swatch */}
    <div
      className="w-12 h-11 rounded-lg shrink-0 flex flex-col justify-between p-1.5 overflow-hidden relative"
      style={{
        backgroundColor: `rgb(${preset.bgRgb})`,
        border:
          preset.defaultSurface === 'raised-glass'
            ? 'none'
            : `1px solid ${preset.borderColor}`,
        borderRadius: `${Math.min(10, preset.defaultRadius)}px`,
        boxShadow:
          preset.defaultSurface === 'raised-glass'
            ? 'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 0 0 1px rgba(255,255,255,0.1)'
            : undefined,
      }}
    >
      <div className="flex items-center gap-1">
        <span
          className="w-1 h-2.5 shrink-0"
          style={{
            backgroundColor: preset.defaultAccent,
            transform: preset.defaultClassBar === 'slanted-glow' ? 'skewX(-18deg)' : undefined,
          }}
        />
        <span className="h-1.5 flex-1 rounded-sm bg-white/30" />
        <span
          className="w-3 h-1.5 rounded-[2px]"
          style={{
            backgroundColor:
              preset.defaultBadge === 'split-pill' || preset.defaultBadge === 'solid-pill'
                ? '#f8fafc'
                : 'rgba(255,255,255,0.2)',
          }}
        />
      </div>
      <div
        className="flex items-center gap-1 px-1 py-0.5 rounded-[3px]"
        style={{
          backgroundColor: `${preset.defaultPlayerColor}55`,
        }}
      >
        <span
          className="w-1 h-2 shrink-0"
          style={{ backgroundColor: preset.defaultPlayerColor }}
        />
        <span className="h-1 flex-1 rounded-sm bg-white/75" />
      </div>
    </div>

    <div className="min-w-0 flex-1">
      <div className="text-xs font-bold text-white flex items-center justify-between gap-1">
        <span className="truncate">{preset.name}</span>
        {active ? (
          <span className="text-[8.5px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-300 shrink-0">
            ACTIF
          </span>
        ) : preset.inspiration ? (
          <span className="text-[8.5px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400 shrink-0">
            {preset.inspiration}
          </span>
        ) : null}
      </div>
      <div className="text-[10px] text-slate-400 leading-snug mt-0.5 line-clamp-2">
        {preset.description}
      </div>
    </div>
  </button>
);

export const StyleStudioTab: React.FC<StyleStudioTabProps> = ({
  config,
  updateSettings,
}) => {
  const s = config.settings;
  const proThemes = THEME_LIST.filter((t) => t.group === 'pro');
  const classicThemes = THEME_LIST.filter((t) => t.group === 'classic');

  const applyThemePreset = (preset: ThemePreset) => {
    updateSettings({
      themeId: preset.id,
      accentColor: preset.defaultAccent,
      borderRadius: preset.defaultRadius,
      surfaceStyle: 'theme',
      classBarStyle: 'theme',
      badgeStyle: 'theme',
      playerRowStyle: 'theme',
      fontFamily: 'theme',
      monoNumbers: preset.defaultMonoNumbers,
      customBgColor: '',
      playerHighlightColor: '',
    });
  };

  return (
    <div className="space-y-4">
      {/* Pro Style Gallery */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Thèmes Pro
          </div>
          <span className="text-[10px] font-mono text-slate-500">{proThemes.length}</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {proThemes.map((preset) => (
            <ThemeSwatchCard
              key={preset.id}
              preset={preset}
              active={s.themeId === preset.id}
              onSelect={() => applyThemePreset(preset)}
            />
          ))}
        </div>
      </div>

      {/* Classic Gallery */}
      <details className="rounded-xl bg-white/[0.02] border border-white/10 p-2.5">
        <summary className="text-[11px] font-bold uppercase tracking-wider text-slate-400 cursor-pointer select-none flex items-center justify-between">
          <span>Thèmes classiques ({classicThemes.length})</span>
          <span className="text-[10px] font-mono text-slate-500">Afficher</span>
        </summary>
        <div className="grid grid-cols-1 gap-1.5 mt-2.5">
          {classicThemes.map((preset) => (
            <ThemeSwatchCard
              key={preset.id}
              preset={preset}
              active={s.themeId === preset.id}
              onSelect={() => applyThemePreset(preset)}
            />
          ))}
        </div>
      </details>

      {/* Surface, Material & Colors */}
      <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          Matériau, Profondeur &amp; Couleurs
        </div>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">Style de surface</span>
          <select
            value={s.surfaceStyle ?? 'theme'}
            onChange={(e) =>
              updateSettings({ surfaceStyle: e.target.value as SurfaceStyle | 'theme' })
            }
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
          >
            <option value="theme" className="bg-[#0b0e14]">Selon le thème actif</option>
            <option value="raised-glass" className="bg-[#0b0e14]">Verre fumé surélevé</option>
            <option value="bordered" className="bg-[#0b0e14]">Mat encadré fin</option>
            <option value="flat" className="bg-[#0b0e14]">Ardoise dense sans bordure</option>
            <option value="minimal" className="bg-[#0b0e14]">Minimal transparent (HUD VR)</option>
          </select>
        </label>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Opacité globale</span>
            <span className="font-mono text-cyan-300">
              {Math.round((s.globalOpacity ?? 1) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.03}
            value={s.globalOpacity ?? 1}
            onChange={(e) => updateSettings({ globalOpacity: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Arrondi</span>
              <span className="font-mono text-cyan-300">{s.borderRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={s.borderRadius}
              onChange={(e) => updateSettings({ borderRadius: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="flex flex-col justify-between text-xs">
            <span className="text-slate-300 mb-1">Bordure</span>
            <div className="grid grid-cols-3 rounded-lg bg-black/40 border border-white/10 p-0.5 font-mono">
              {[0, 1, 2].map((bw) => (
                <button
                  key={bw}
                  type="button"
                  onClick={() => updateSettings({ borderWidth: bw })}
                  className={`py-0.5 rounded text-[10px] font-bold ${
                    (s.borderWidth ?? 1) === bw
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {bw}px
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Accent Color */}
        <div>
          <div className="flex justify-between items-center text-xs mb-1.5">
            <span className="text-slate-300">Couleur d’accent</span>
            <input
              type="color"
              value={s.accentColor}
              onChange={(e) => updateSettings({ accentColor: e.target.value })}
              className="w-6 h-5 bg-transparent border border-white/15 rounded cursor-pointer"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => updateSettings({ accentColor: c })}
                className={`w-5 h-5 rounded-full border-2 transition-transform ${
                  s.accentColor === c
                    ? 'border-white scale-110'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        {/* Custom Background & Player Highlight overrides */}
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Fond perso</span>
              {s.customBgColor && (
                <button
                  type="button"
                  onClick={() => updateSettings({ customBgColor: '' })}
                  className="text-[9.5px] text-cyan-300 hover:underline"
                >
                  Auto
                </button>
              )}
            </div>
            <label className="flex items-center gap-1.5 px-2 py-1 rounded bg-black/40 border border-white/10 cursor-pointer text-[10px] font-mono">
              <input
                type="color"
                value={s.customBgColor || '#14171f'}
                onChange={(e) => updateSettings({ customBgColor: e.target.value })}
                className="w-5 h-4 bg-transparent border-0 cursor-pointer"
              />
              <span className="truncate text-slate-300">
                {s.customBgColor || 'Thème'}
              </span>
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Ligne joueur</span>
              {s.playerHighlightColor && (
                <button
                  type="button"
                  onClick={() => updateSettings({ playerHighlightColor: '' })}
                  className="text-[9.5px] text-cyan-300 hover:underline"
                >
                  Auto
                </button>
              )}
            </div>
            <label className="flex items-center gap-1.5 px-2 py-1 rounded bg-black/40 border border-white/10 cursor-pointer text-[10px] font-mono">
              <input
                type="color"
                value={s.playerHighlightColor || '#8b7735'}
                onChange={(e) => updateSettings({ playerHighlightColor: e.target.value })}
                className="w-5 h-4 bg-transparent border-0 cursor-pointer"
              />
              <span className="truncate text-slate-300">
                {s.playerHighlightColor || 'Thème'}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Component Mix-and-Match */}
      <div className="space-y-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
          Mix &amp; Match Composants
        </div>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">Indicateur de classe</span>
          <select
            value={s.classBarStyle ?? 'theme'}
            onChange={(e) =>
              updateSettings({ classBarStyle: e.target.value as ClassBarStyle | 'theme' })
            }
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
          >
            <option value="theme" className="bg-[#0b0e14]">Selon thème</option>
            <option value="slanted-glow" className="bg-[#0b0e14]">Barre inclinée + lueur</option>
            <option value="vertical-bar" className="bg-[#0b0e14]">Barre verticale 3px</option>
            <option value="smoked-tab" className="bg-[#0b0e14]">Onglet verre fumé</option>
            <option value="pill" className="bg-[#0b0e14]">Pastille ronde</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">Style badges SR &amp; iRating</span>
          <select
            value={s.badgeStyle ?? 'theme'}
            onChange={(e) =>
              updateSettings({ badgeStyle: e.target.value as BadgeStyle | 'theme' })
            }
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
          >
            <option value="theme" className="bg-[#0b0e14]">Selon thème</option>
            <option value="split-pill" className="bg-[#0b0e14]">SR 2 tons + iR blanc</option>
            <option value="solid-pill" className="bg-[#0b0e14]">SR plein + iR blanc</option>
            <option value="glass-chip" className="bg-[#0b0e14]">Puces verre fumé</option>
            <option value="compact" className="bg-[#0b0e14]">Compact minimal</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">Surbrillance de votre ligne</span>
          <select
            value={s.playerRowStyle ?? 'theme'}
            onChange={(e) =>
              updateSettings({ playerRowStyle: e.target.value as PlayerRowStyle | 'theme' })
            }
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
          >
            <option value="theme" className="bg-[#0b0e14]">Selon thème</option>
            <option value="gold-tint" className="bg-[#0b0e14]">Teinte or olive</option>
            <option value="accent-gradient" className="bg-[#0b0e14]">Dégradé horizontal accent</option>
            <option value="emerald-glass" className="bg-[#0b0e14]">Verre émeraude bordé</option>
            <option value="accent-tint" className="bg-[#0b0e14]">Aplat teinté simple</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="flex items-center justify-between text-xs cursor-pointer bg-black/25 px-2 py-1.5 rounded border border-white/5">
            <span className="text-slate-300">En-têtes</span>
            <input
              type="checkbox"
              checked={s.showHeaders}
              onChange={(e) => updateSettings({ showHeaders: e.target.checked })}
              className="accent-cyan-400 w-3.5 h-3.5"
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer bg-black/25 px-2 py-1.5 rounded border border-white/5">
            <span className="text-slate-300">Pieds de page</span>
            <input
              type="checkbox"
              checked={s.showFooters !== false}
              onChange={(e) => updateSettings({ showFooters: e.target.checked })}
              className="accent-cyan-400 w-3.5 h-3.5"
            />
          </label>
        </div>
      </div>

      {/* Typography & Density */}
      <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5" />
          Typographie &amp; Densité
        </div>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate-400">Police principale</span>
          <select
            value={s.fontFamily ?? 'theme'}
            onChange={(e) =>
              updateSettings({ fontFamily: e.target.value as FontFamilyId | 'theme' })
            }
            className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
          >
            <option value="theme" className="bg-[#0b0e14]">Selon thème</option>
            {FONT_FAMILY_OPTIONS.map((f) => (
              <option key={f.id} value={f.id} className="bg-[#0b0e14]">
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">Taille texte</span>
          <div className="flex rounded-lg bg-black/40 border border-white/10 p-0.5 font-mono">
            {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => updateSettings({ fontSize: sz })}
                className={`px-2 py-0.5 rounded uppercase text-[10px] font-bold ${
                  s.fontSize === sz
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">Densité lignes</span>
          <div className="flex rounded-lg bg-black/40 border border-white/10 p-0.5 text-[10px]">
            {(
              [
                { id: 'compact', label: 'Compact' },
                { id: 'normal', label: 'Normal' },
                { id: 'relaxed', label: 'Confort' },
              ] as Array<{ id: DensityMode; label: string }>
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => updateSettings({ density: d.id })}
                className={`px-2 py-0.5 rounded font-bold ${
                  (s.density ?? 'normal') === d.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-slate-300">Chiffres JetBrains Mono (zéros barrés)</span>
          <input
            type="checkbox"
            checked={Boolean(s.monoNumbers)}
            onChange={(e) => updateSettings({ monoNumbers: e.target.checked })}
            className="accent-cyan-400 w-4 h-4"
          />
        </label>
      </div>

      {/* Accessibility (Colorblind) & Performance */}
      <div className="space-y-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5" />
          Accessibilité &amp; Performance (FPS+)
        </div>

        <div className="space-y-1.5">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-slate-400 flex items-center gap-1">
              <Eye className="w-3 h-3" /> Palette daltonisme
            </span>
            <select
              value={s.colorblindMode ?? 'none'}
              onChange={(e) =>
                updateSettings({ colorblindMode: e.target.value as ColorblindMode })
              }
              className="px-2 py-1.5 rounded bg-black/50 border border-white/10 text-slate-100 text-[11px]"
            >
              <option value="none" className="bg-[#0b0e14]">Standard (Vert / Rouge / Jaune)</option>
              <option value="deuteranopia" className="bg-[#0b0e14]">Deutéranopie (Bleu / Ambre)</option>
              <option value="protanopia" className="bg-[#0b0e14]">Protanopie (Bleu / Ambre)</option>
              <option value="tritanopia" className="bg-[#0b0e14]">Tritanopie (Émeraude / Vermillon)</option>
            </select>
          </label>
          {/* Palette preview dots */}
          {(() => {
            const pal = COLORBLIND_PALETTES[s.colorblindMode ?? 'none'];
            return (
              <div className="flex items-center gap-2 text-[9.5px] font-mono text-slate-400 pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.throttle }} />
                  Gaz
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.brake }} />
                  Frein
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.warn }} />
                  Alerte
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.fastest }} />
                  Best
                </span>
              </div>
            );
          })()}
        </div>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <div>
            <div className="text-slate-200">Mode Performance VR / FPS+</div>
            <div className="text-[10px] text-slate-500">Coupe le flou, ombres et animations GPU</div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(s.lowPerformanceMode)}
            onChange={(e) => updateSettings({ lowPerformanceMode: e.target.checked })}
            className="accent-emerald-400 w-4 h-4 shrink-0"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-slate-300">Flou glassmorphism (Blur)</span>
          <input
            type="checkbox"
            disabled={Boolean(s.lowPerformanceMode)}
            checked={s.blurEnabled && !s.lowPerformanceMode}
            onChange={(e) => updateSettings({ blurEnabled: e.target.checked })}
            className="accent-cyan-400 w-4 h-4 disabled:opacity-40"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <div>
            <div className="text-slate-200">Masquer automatiquement quand iRacing est fermé</div>
            <div className="text-[10px] text-slate-500">En mode Live, cache les overlays hors connexion</div>
          </div>
          <input
            type="checkbox"
            checked={s.autoHideWhenDisconnected !== false}
            onChange={(e) => updateSettings({ autoHideWhenDisconnected: e.target.checked })}
            className="accent-cyan-400 w-4 h-4 shrink-0"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <div>
            <div className="text-slate-200">Masquer automatiquement au garage</div>
            <div className="text-[10px] text-slate-500">Cache tous les overlays hors piste</div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(s.hideWhenNotDriving)}
            onChange={(e) => updateSettings({ hideWhenNotDriving: e.target.checked })}
            className="accent-cyan-400 w-4 h-4 shrink-0"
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
            checked={s.spotterVoiceEnabled}
            onChange={(e) => updateSettings({ spotterVoiceEnabled: e.target.checked })}
            className="accent-emerald-400 w-4 h-4"
          />
        </label>

        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">Langue radio</span>
          <select
            value={s.voiceLanguage}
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
              {Math.round(s.voiceVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={s.voiceVolume}
            onChange={(e) => updateSettings({ voiceVolume: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
        </div>
      </div>
    </div>
  );
};
