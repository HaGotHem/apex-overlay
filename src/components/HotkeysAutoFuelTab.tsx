import React, { useState } from 'react';
import { Fuel, Gamepad2, Keyboard, Send, Trash2 } from 'lucide-react';
import type {
  AppSettings,
  AutoFuelSettings,
  GamepadBindings,
  HotkeyActionId,
  HotkeyBindings,
  PitCommandPayload,
} from '../types/overlay';

interface HotkeysAutoFuelTabProps {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  capturingGamepadAction: HotkeyActionId | null;
  onStartCaptureGamepad: (action: HotkeyActionId | null) => void;
  onOpenMapper?: () => void;
}

const HOTKEY_LABELS: Array<{ id: HotkeyActionId; label: string }> = [
  { id: 'toggleLock', label: 'Verrouiller / Déverrouiller overlays' },
  { id: 'toggleVisibility', label: 'Afficher / Masquer tous les overlays' },
  { id: 'applyAutoFuel', label: 'Appliquer Auto-Fuel SDK iRacing' },
  { id: 'cycleDashLeft', label: 'Race Dashboard : Page MFM gauche' },
  { id: 'cycleDashRight', label: 'Race Dashboard : Page MFM droite' },
  { id: 'profile1', label: 'Activer Profil 1' },
  { id: 'profile2', label: 'Activer Profil 2' },
  { id: 'profile3', label: 'Activer Profil 3' },
  { id: 'profile4', label: 'Activer Profil 4' },
  { id: 'profile5', label: 'Activer Profil 5' },
];

function keyEventToAccelerator(e: React.KeyboardEvent): string | null {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let keyName = e.key;
  if (keyName === ' ') keyName = 'Space';
  else if (keyName.startsWith('Arrow')) keyName = keyName.replace('Arrow', '');
  else if (keyName.length === 1) keyName = keyName.toUpperCase();
  parts.push(keyName);
  return parts.join('+');
}

export const HotkeysAutoFuelTab: React.FC<HotkeysAutoFuelTabProps> = ({
  settings,
  updateSettings,
  capturingGamepadAction,
  onStartCaptureGamepad,
  onOpenMapper,
}) => {
  const [capturingKeyAction, setCapturingKeyAction] = useState<HotkeyActionId | null>(null);
  const [pitStatus, setPitStatus] = useState<string>('');

  const hotkeys: HotkeyBindings = settings.hotkeys;
  const gamepadBindings: GamepadBindings = settings.gamepadBindings ?? {};
  const autoFuel: AutoFuelSettings = settings.autoFuel;

  const updateAutoFuel = (patch: Partial<AutoFuelSettings>) => {
    updateSettings({ autoFuel: { ...autoFuel, ...patch } });
  };

  const sendPit = async (payload: PitCommandPayload, label: string) => {
    const res = await window.apexAPI?.sendPitCommand(payload);
    setPitStatus(res?.ok ? `Envoyé : ${label}` : `Commande ${label} prête (iRacing hors ligne)`);
    window.setTimeout(() => setPitStatus(''), 3000);
  };

  const applyAutoFuelNow = async () => {
    const res = await window.apexAPI?.applyAutoFuelNow();
    if (res) {
      setPitStatus(res.message);
      window.setTimeout(() => setPitStatus(''), 3500);
    }
  };

  const clearGamepadBinding = (id: HotkeyActionId) => {
    const next = { ...gamepadBindings };
    delete next[id];
    updateSettings({ gamepadBindings: next });
  };

  return (
    <div className="space-y-4">
      {/* Auto-Fuel & Pit Commands SDK */}
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <Fuel className="w-3.5 h-3.5" />
          Auto-Fuel &amp; Commandes Pit iRacing SDK
        </div>

        <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
          <span>Activer le calculateur Auto-Fuel</span>
          <input
            type="checkbox"
            checked={autoFuel.enabled}
            onChange={(e) => updateAutoFuel({ enabled: e.target.checked })}
            className="accent-emerald-400"
          />
        </label>

        <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
          <span>Envoyer auto dès l’entrée dans les stands</span>
          <input
            type="checkbox"
            checked={autoFuel.autoApplyInPits}
            onChange={(e) => updateAutoFuel({ autoApplyInPits: e.target.checked })}
            className="accent-emerald-400"
          />
        </label>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Marge sécurité (tours)</span>
            <input
              type="number"
              min={0}
              max={5}
              step={0.2}
              value={autoFuel.safetyLaps}
              onChange={(e) => updateAutoFuel({ safetyLaps: Number(e.target.value) || 0 })}
              className="w-full px-2 py-1 rounded bg-black/50 border border-white/10 font-mono text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Politique Pneus Pit</span>
            <select
              value={autoFuel.tyrePolicy}
              onChange={(e) =>
                updateAutoFuel({ tyrePolicy: e.target.value as AutoFuelSettings['tyrePolicy'] })
              }
              className="w-full px-2 py-1 rounded bg-black/50 border border-white/10 text-white"
            >
              <option value="keep" className="bg-[#0b0e14]">Ne pas toucher</option>
              <option value="none" className="bg-[#0b0e14]">Décocher les 4 pneus</option>
              <option value="all" className="bg-[#0b0e14]">Changer les 4 pneus</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoFuel.windshieldTearoff}
              onChange={(e) => updateAutoFuel({ windshieldTearoff: e.target.checked })}
              className="accent-cyan-400"
            />
            Tearoff pare-brise
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoFuel.fastRepair}
              onChange={(e) => updateAutoFuel({ fastRepair: e.target.checked })}
              className="accent-cyan-400"
            />
            Fast Repair
          </label>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={applyAutoFuelNow}
            className="col-span-2 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Appliquer Auto-Fuel maintenant
          </button>
          <button
            type="button"
            onClick={() => sendPit({ action: 'clear_tyres' }, 'Décocher pneus')}
            className="py-1 rounded bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200"
          >
            Décocher pneus
          </button>
          <button
            type="button"
            onClick={() => sendPit({ action: 'tyres_all' }, '4 pneus')}
            className="py-1 rounded bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-amber-300"
          >
            Cocher 4 pneus
          </button>
        </div>

        {pitStatus && (
          <div className="text-[10.5px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-400/30 rounded px-2 py-1">
            {pitStatus}
          </div>
        )}
      </div>

      {/* Keyboard Hotkeys + Steering Wheel / Button Box Gamepad Bindings */}
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
        {onOpenMapper && (
          <button
            type="button"
            onClick={onOpenMapper}
            className="w-full py-2 px-2.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/45 text-red-200 text-xs font-bold flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5 text-red-400" />
              Ouvrir Device Mapper (Moza GS V2P / Rotaries)
            </span>
            <span className="font-mono text-[11px]">→</span>
          </button>
        )}

        <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
          <Keyboard className="w-3.5 h-3.5" />
          Raccourcis Clavier &amp; Boutons Volant
        </div>
        <p className="text-[10px] text-slate-400">
          Cliquez sur une touche pour la réassigner, ou sur <Gamepad2 className="inline w-3 h-3 text-amber-300" /> puis appuyez sur un bouton de votre volant / boîte à boutons.
        </p>

        <div className="space-y-1.5">
          {HOTKEY_LABELS.map(({ id, label }) => {
            const isCapKey = capturingKeyAction === id;
            const isCapPad = capturingGamepadAction === id;
            const padBind = gamepadBindings[id];

            return (
              <div
                key={id}
                className="rounded-lg bg-black/35 border border-white/[0.07] p-2 space-y-1.5"
              >
                <div className="text-[11px] font-semibold text-slate-200">{label}</div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onStartCaptureGamepad(null);
                      setCapturingKeyAction(isCapKey ? null : id);
                    }}
                    onKeyDown={(e) => {
                      if (!isCapKey) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.key === 'Escape') {
                        setCapturingKeyAction(null);
                        return;
                      }
                      const acc = keyEventToAccelerator(e);
                      if (acc) {
                        updateSettings({ hotkeys: { ...hotkeys, [id]: acc } });
                        setCapturingKeyAction(null);
                      }
                    }}
                    className={`flex-1 px-2 py-1 rounded text-[10px] font-mono text-left border transition-colors ${
                      isCapKey
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 animate-pulse'
                        : 'bg-white/[0.05] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {isCapKey ? 'Appuyez sur une combinaison...' : hotkeys[id] || 'Non assigné'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCapturingKeyAction(null);
                      onStartCaptureGamepad(isCapPad ? null : id);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-mono border flex items-center gap-1 shrink-0 ${
                      isCapPad
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                        : padBind
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                        : 'bg-white/[0.05] border-white/10 text-slate-400 hover:text-white'
                    }`}
                    title="Assigner un bouton volant / Gamepad"
                  >
                    <Gamepad2 className="w-3 h-3" />
                    {isCapPad ? 'Appuyez...' : padBind ? `B${padBind.buttonIndex + 1}` : 'Volant'}
                  </button>

                  {padBind && (
                    <button
                      type="button"
                      onClick={() => clearGamepadBinding(id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400"
                      title="Effacer le bouton volant"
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
    </div>
  );
};
