import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileUp,
  FolderKanban,
  Layers,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppConfig, LayoutProfile } from '../types/overlay';

interface ProfilesTabProps {
  config: AppConfig;
  applyProfile: (profileId: string) => void;
  saveProfile: (name: string, description?: string) => void;
  deleteProfile: (profileId: string) => void;
  importConfig: (incoming: Partial<AppConfig>) => void;
}

interface ShareableProfileBundle {
  format: 'apex-profile-v1';
  exportedAt: number;
  profile: LayoutProfile;
  settings: Partial<AppConfig['settings']>;
  widgets: AppConfig['widgets'];
}

export const ProfilesTab: React.FC<ProfilesTabProps> = ({
  config,
  applyProfile,
  saveProfile,
  deleteProfile,
  importConfig,
}) => {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedComposite, setCopiedComposite] = useState(false);
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const compositeObsUrl = `http://127.0.0.1:${config.settings.serverPort}/composite`;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    saveProfile(newName.trim(), newDesc.trim() || 'Profil personnalisé sauvegardé');
    setNewName('');
    setNewDesc('');
  };

  const handleExportCopy = () => {
    const json = JSON.stringify(config, null, 2);
    if (window.apexAPI) {
      window.apexAPI.copyText(json);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(json);
    }
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyComposite = () => {
    if (window.apexAPI) {
      window.apexAPI.copyText(compositeObsUrl);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(compositeObsUrl);
    }
    setCopiedComposite(true);
    setTimeout(() => setCopiedComposite(false), 1800);
  };

  const handleDownloadProfileFile = () => {
    const active = config.profiles.find((p) => p.id === config.activeProfileId) ?? config.profiles[0];
    const bundle: ShareableProfileBundle = {
      format: 'apex-profile-v1',
      exportedAt: Date.now(),
      profile: active,
      settings: config.settings,
      widgets: config.widgets,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(active?.id || 'custom').replace(/[^a-z0-9-_]/gi, '-')}.apexprofile.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyParsedPayload = (rawText: string) => {
    const parsed = JSON.parse(rawText) as Partial<AppConfig> & Partial<ShareableProfileBundle>;
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');

    if (parsed.format === 'apex-profile-v1' && parsed.profile) {
      const importedProfile: LayoutProfile = {
        ...parsed.profile,
        id: `imp-${Date.now()}`,
        builtIn: false,
      };
      const existingCustom = config.profiles.filter((p) => !p.builtIn);
      importConfig({
        activeProfileId: importedProfile.id,
        profiles: [...existingCustom, importedProfile],
        settings: { ...config.settings, ...(parsed.settings ?? {}) },
        widgets: parsed.widgets ?? config.widgets,
      });
    } else {
      importConfig(parsed);
    }
  };

  const handleImport = () => {
    try {
      applyParsedPayload(importText);
      setImportStatus('ok');
      setImportText('');
      setTimeout(() => setImportStatus('idle'), 2400);
    } catch {
      setImportStatus('err');
      setTimeout(() => setImportStatus('idle'), 2800);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      applyParsedPayload(await file.text());
      setImportStatus('ok');
      setTimeout(() => setImportStatus('idle'), 2400);
    } catch {
      setImportStatus('err');
      setTimeout(() => setImportStatus('idle'), 2800);
    }
  };

  return (
    <div className="space-y-4">
      {/* Profiles List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <FolderKanban className="w-3.5 h-3.5" />
            Profils de course &amp; Layouts
          </div>
          <span className="text-[9.5px] font-mono text-slate-500">Ctrl+Shift+1..5</span>
        </div>

        <div className="space-y-1.5">
          {config.profiles.map((prof, idx) => {
            const isActive = config.activeProfileId === prof.id;
            return (
              <div
                key={prof.id}
                className={`rounded-xl p-2.5 border transition-all ${
                  isActive
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-white/10 bg-white/[0.025] hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => applyProfile(prof.id)}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-white truncate">
                        {prof.name}
                      </span>
                      {idx < 5 && (
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white/10 text-slate-300">
                          ⌃⇧{idx + 1}
                        </span>
                      )}
                      {isActive && (
                        <span className="text-[8.5px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-300 font-bold">
                          ACTIF
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug mt-1">
                      {prof.description}
                    </p>
                    <div className="text-[9.5px] font-mono text-slate-500 mt-1">
                      {prof.enabledWidgets.length} widgets · Thème{' '}
                      {prof.settingsPatch.themeId ?? 'personnalisé'}
                    </div>
                  </button>

                  {!prof.builtIn && (
                    <button
                      type="button"
                      onClick={() => deleteProfile(prof.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      title="Supprimer ce profil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Save Current Setup as New Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="space-y-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3"
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <BookmarkPlus className="w-3.5 h-3.5" />
          Sauvegarder ma configuration actuelle
        </div>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Ex: GT3 Endurance Spa, IMSA Stream..."
          className="w-full px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <input
          type="text"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          placeholder="Description courte (optionnel)"
          className="w-full px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="w-full py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 border border-emerald-400/40 text-emerald-300 text-xs font-bold transition-colors"
        >
          Enregistrer comme nouveau profil
        </button>
      </form>

      {/* OBS Composite Single URL */}
      <div className="space-y-2 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          OBS Browser Source Composite
        </div>
        <p className="text-[10px] text-slate-400 leading-snug">
          Une seule URL OBS regroupant tous les widgets actifs à leurs positions exactes.
        </p>
        <div className="font-mono text-[10px] text-amber-200 bg-black/50 border border-white/10 rounded px-2 py-1 truncate">
          {compositeObsUrl}
        </div>
        <button
          type="button"
          onClick={handleCopyComposite}
          className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
        >
          {copiedComposite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedComposite ? 'URL Composite copiée !' : 'Copier l’URL OBS Composite'}
        </button>
      </div>

      {/* Export / Import .apexprofile.json */}
      <div className="space-y-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <Share2 className="w-3.5 h-3.5 text-cyan-400" />
          Partage .apexprofile.json
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.apexprofile.json"
          onChange={handleImportFile}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownloadProfileFile}
            className="py-1.5 px-2 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" /> .apexprofile
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-1.5 px-2 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1"
          >
            <FileUp className="w-3.5 h-3.5 text-emerald-400" /> Ouvrir fichier
          </button>

          <button
            type="button"
            onClick={handleExportCopy}
            className="col-span-2 py-1.5 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 flex items-center justify-center gap-1.5"
          >
            {copiedJson ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Config complète copiée !
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-cyan-400" /> Copier JSON complet
              </>
            )}
          </button>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <textarea
            rows={3}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Ou collez un JSON .apexprofile ici..."
            className="w-full px-2 py-1.5 rounded-lg bg-black/45 border border-white/10 font-mono text-[10px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={handleImport}
            className="w-full py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-400/40 text-cyan-300 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Importer ce JSON
          </button>
          {importStatus === 'ok' && (
            <div className="text-[10px] text-emerald-400 font-semibold">
              Profil / configuration importé et appliqué !
            </div>
          )}
          {importStatus === 'err' && (
            <div className="text-[10px] text-rose-400 font-semibold">
              JSON invalide — vérifiez le fichier ou le contenu collé.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
