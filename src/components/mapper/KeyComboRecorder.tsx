import React, { useState } from 'react';
import { AlertTriangle, Keyboard, X } from 'lucide-react';
import { formatKeyCode, formatKeyCombo } from '../../registry/deviceMapperPresets';

interface KeyComboRecorderProps {
  keys: string[];
  onChange: (nextKeys: string[]) => void;
}

const MODIFIER_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
]);

const VALID_MAIN_CODES = new Set<string>([
  'Space',
  'Enter',
  'Tab',
  'Backspace',
  'Insert',
  'Delete',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'NumpadAdd',
  'NumpadSubtract',
  'NumpadMultiply',
  'NumpadDivide',
  'NumpadDecimal',
  'NumpadEnter',
  'Minus',
  'Equal',
  'BracketLeft',
  'BracketRight',
  'Backslash',
  'Semicolon',
  'Quote',
  'Comma',
  'Period',
  'Slash',
  'Backquote',
]);

for (let c = 65; c <= 90; c += 1) VALID_MAIN_CODES.add(`Key${String.fromCharCode(c)}`);
for (let d = 0; d <= 9; d += 1) {
  VALID_MAIN_CODES.add(`Digit${d}`);
  VALID_MAIN_CODES.add(`Numpad${d}`);
}
for (let f = 1; f <= 24; f += 1) VALID_MAIN_CODES.add(`F${f}`);

export const KeyComboRecorder: React.FC<KeyComboRecorderProps> = ({ keys, onChange }) => {
  const [recording, setRecording] = useState(false);

  const hasAltF4 = keys.includes('Alt') && keys.includes('F4');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.code === 'Escape') {
      setRecording(false);
      return;
    }

    if (MODIFIER_CODES.has(e.code)) {
      return;
    }

    if (!VALID_MAIN_CODES.has(e.code)) {
      return;
    }

    const combo: string[] = [];
    if (e.ctrlKey) combo.push('Control');
    if (e.altKey) combo.push('Alt');
    if (e.shiftKey) combo.push('Shift');
    combo.push(e.code);

    onChange(combo);
    setRecording(false);
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setRecording((r) => !r)}
          onBlur={() => setRecording(false)}
          onKeyDown={handleKeyDown}
          title={
            recording
              ? 'Appuyez sur une combinaison (Échap pour annuler)'
              : `Cliquer pour enregistrer une touche (${formatKeyCombo(keys)})`
          }
          className={`flex-1 min-w-0 px-2 py-1 rounded text-[11px] font-mono border flex items-center gap-1.5 transition-colors text-left ${
            recording
              ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
              : 'bg-black/50 border-white/15 text-slate-100 hover:border-white/30'
          }`}
        >
          <Keyboard className="w-3 h-3 text-cyan-400 shrink-0" />
          {recording ? (
            <span className="truncate">Appuyez sur une touche (Échap = annuler)...</span>
          ) : keys.length > 0 ? (
            <span className="flex items-center gap-1 flex-wrap">
              {keys.map((k, idx) => (
                <React.Fragment key={`${k}-${idx}`}>
                  {idx > 0 && <span className="text-slate-500">+</span>}
                  <span className="px-1.5 py-[1px] rounded bg-white/[0.09] border border-white/15 text-white text-[10px] font-bold">
                    {formatKeyCode(k)}
                  </span>
                </React.Fragment>
              ))}
            </span>
          ) : (
            <span className="text-slate-500">Cliquer pour définir...</span>
          )}
        </button>

        {keys.length > 0 && !recording && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="p-1 rounded bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-300 shrink-0"
            title="Effacer la touche"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {hasAltF4 && (
        <div className="flex items-center gap-1 text-[10px] text-rose-400 font-semibold">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>Alt + F4 ferme le jeu : choisissez une autre combinaison !</span>
        </div>
      )}
    </div>
  );
};
