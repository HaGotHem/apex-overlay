import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from 'lucide-react';
import { parseColumnsSetting } from '../registry/themes';
import type { ColumnChoiceDef } from '../types/overlay';

interface ColumnsEditorProps {
  label: string;
  hint?: string;
  value: string | number | boolean | undefined;
  choices: ColumnChoiceDef[];
  onChange: (nextCsv: string) => void;
}

export const ColumnsEditor: React.FC<ColumnsEditorProps> = ({
  label,
  hint,
  value,
  choices,
  onChange,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const activeIds = parseColumnsSetting(value, choices);
  const activeSet = new Set(activeIds);

  // Render active columns in their exact order first, followed by hidden columns
  const orderedChoices: ColumnChoiceDef[] = [
    ...activeIds
      .map((id) => choices.find((c) => c.id === id))
      .filter((c): c is ColumnChoiceDef => Boolean(c)),
    ...choices.filter((c) => !activeSet.has(c.id)),
  ];

  const toggleColumn = (id: string) => {
    if (activeSet.has(id)) {
      if (activeIds.length <= 1) return; // keep at least 1 visible column
      onChange(activeIds.filter((c) => c !== id).join(','));
    } else {
      onChange([...activeIds, id].join(','));
    }
  };

  const moveActive = (id: string, dir: -1 | 1) => {
    const idx = activeIds.indexOf(id);
    if (idx < 0) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= activeIds.length) return;
    const copy = [...activeIds];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onChange(copy.join(','));
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    if (!activeSet.has(draggedId) || !activeSet.has(targetId)) return;
    const fromIdx = activeIds.indexOf(draggedId);
    const toIdx = activeIds.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...activeIds];
    const [item] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, item);
    onChange(copy.join(','));
    setDraggedId(null);
  };

  const handleReset = () => {
    const def = choices.filter((c) => c.defaultVisible !== false).map((c) => c.id);
    onChange(def.join(','));
  };

  return (
    <div className="space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-300 font-medium">{label}</span>
        <button
          type="button"
          onClick={handleReset}
          className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/10 text-slate-300 flex items-center gap-1"
          title="Réinitialiser les colonnes par défaut"
        >
          <RotateCcw className="w-2.5 h-2.5" /> Défaut
        </button>
      </div>

      {hint && <p className="text-[10px] text-slate-500 leading-snug">{hint}</p>}

      <div className="space-y-1">
        {orderedChoices.map((col) => {
          const isVisible = activeSet.has(col.id);
          const activeIdx = activeIds.indexOf(col.id);
          return (
            <div
              key={col.id}
              draggable={isVisible}
              onDragStart={() => setDraggedId(col.id)}
              onDragOver={(e) => {
                if (isVisible) e.preventDefault();
              }}
              onDrop={() => handleDropOn(col.id)}
              onDragEnd={() => setDraggedId(null)}
              className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-md border transition-colors ${
                isVisible
                  ? draggedId === col.id
                    ? 'bg-cyan-500/20 border-cyan-400/60'
                    : 'bg-black/35 border-white/10 text-slate-100'
                  : 'bg-black/15 border-white/5 text-slate-500 opacity-70'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <GripVertical
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isVisible ? 'text-slate-500 cursor-grab' : 'text-slate-700'
                  }`}
                />
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={() => toggleColumn(col.id)}
                  className="accent-cyan-400 w-3.5 h-3.5 rounded cursor-pointer shrink-0"
                />
                <span className="truncate text-[11px]">{col.label}</span>
              </div>

              {isVisible && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={activeIdx <= 0}
                    onClick={() => moveActive(col.id, -1)}
                    className="p-0.5 rounded hover:bg-white/10 disabled:opacity-25 text-slate-300"
                    title="Déplacer à gauche / haut"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={activeIdx < 0 || activeIdx >= activeIds.length - 1}
                    onClick={() => moveActive(col.id, 1)}
                    className="p-0.5 rounded hover:bg-white/10 disabled:opacity-25 text-slate-300"
                    title="Déplacer à droite / bas"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
