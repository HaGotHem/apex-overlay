import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FolderKanban,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppConfig } from '../types/overlay';

interface ProfilesTabProps {
  config: AppConfig;
  applyProfile: (profileId: string) => void;
  saveProfile: (name: string, description?: string) => void;
  deleteProfile: (profileId: string) => void;
  importConfig: (incoming: Partial<AppConfig>) => void;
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
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'err'>('idle');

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

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-overlay-${config.activeProfileId || 'config'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    try {
      const parsed = JSON.parse(importText) as Partial<AppConfig>;
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
      importConfig(parsed);
      setImportStatus('ok');
      setImportText('');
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

      {/* Export / Import JSON */}
      <div className="space-y-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
          Partage &amp; Sauvegarde JSON
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportCopy}
            className="py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
          >
            {copiedJson ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Copié !
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-cyan-400" /> Copier JSON
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" /> Exporter .json
          </button>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <textarea
            rows={3}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Collez un JSON ApexOverlay ici pour importer un thème / layout..."
            className="w-full px-2 py-1.5 rounded-lg bg-black/45 border border-white/10 font-mono text-[10px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={handleImport}
            className="w-full py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-400/40 text-cyan-300 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Importer cette configuration
          </button>
          {importStatus === 'ok' && (
            <div className="text-[10px] text-emerald-400 font-semibold">
              Configuration importée et appliquée !
            </div>
          )}
          {importStatus === 'err' && (
            <div className="text-[10px] text-rose-400 font-semibold">
              JSON invalide — vérifiez le contenu collé.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
