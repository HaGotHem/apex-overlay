import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Grid, Magnet, Monitor, Sparkles } from 'lucide-react';
import { CATEGORY_LABELS, WIDGET_REGISTRY } from '../registry/widgets';
import type {
  AppConfig,
  DisplayInfo,
  WidgetId,
  WidgetInstanceConfig,
} from '../types/overlay';
import {
  computeAutoArrangeLayout,
  getWidgetSizing,
  snapPosition,
  type RectBox,
  type SnapGuide,
} from '../utils/layoutEngine';
import { VISIBILITY_TRIGGER_LABELS } from '../utils/visibilityEngine';

interface LayoutCanvasProps {
  config: AppConfig;
  selectedId: WidgetId;
  onSelectWidget: (id: WidgetId) => void;
  onUpdateWidget: (id: WidgetId, patch: Partial<WidgetInstanceConfig>) => void;
  onBatchUpdateWidgets: (
    patches: Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>>
  ) => void;
  onUpdateTargetDisplay: (displayId: number | null) => void;
}

const PRESET_MONITORS: Array<{ label: string; width: number; height: number }> = [
  { label: '1920×1080 (FHD)', width: 1920, height: 1080 },
  { label: '2560×1440 (QHD)', width: 2560, height: 1440 },
  { label: '3440×1440 (UW)', width: 3440, height: 1440 },
  { label: '3840×2160 (4K)', width: 3840, height: 2160 },
];

type DragState =
  | {
      kind: 'move';
      id: WidgetId;
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      effW: number;
      effH: number;
    }
  | {
      kind: 'resize';
      id: WidgetId;
      startMouseX: number;
      startMouseY: number;
      origW: number;
      origH: number;
      scale: number;
    };

export const LayoutCanvas: React.FC<LayoutCanvasProps> = ({
  config,
  selectedId,
  onSelectWidget,
  onUpdateWidget,
  onBatchUpdateWidgets,
  onUpdateTargetDisplay,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [monitorPresetIdx, setMonitorPresetIdx] = useState<number>(0);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 480 });
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [liveBox, setLiveBox] = useState<{
    id: WidgetId;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const liveBoxRef = useRef<typeof liveBox>(null);
  const [guides, setGuides] = useState<SnapGuide[]>([]);

  useEffect(() => {
    window.apexAPI
      ?.listDisplays()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setDisplays(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          width: Math.max(320, entry.contentRect.width),
          height: Math.max(220, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeDisplay = useMemo(() => {
    if (displays.length > 0) {
      const found =
        config.settings.targetDisplayId !== null
          ? displays.find((d) => d.id === config.settings.targetDisplayId)
          : displays.find((d) => d.isPrimary) ?? displays[0];
      if (found) return found;
    }
    const preset = PRESET_MONITORS[monitorPresetIdx] ?? PRESET_MONITORS[0];
    return {
      id: -1,
      label: preset.label,
      bounds: { x: 0, y: 0, width: preset.width, height: preset.height },
      isPrimary: true,
    };
  }, [displays, config.settings.targetDisplayId, monitorPresetIdx]);

  const screenW = activeDisplay.bounds.width;
  const screenH = activeDisplay.bounds.height;

  // Compute uniform canvas scale fitting inside container
  const canvasFit = useMemo(() => {
    const availW = Math.max(280, containerSize.width - 36);
    const availH = Math.max(180, containerSize.height - 36);
    const ratio = Math.min(availW / screenW, availH / screenH);
    return {
      ratio,
      pxW: Math.round(screenW * ratio),
      pxH: Math.round(screenH * ratio),
    };
  }, [containerSize, screenW, screenH]);

  const enabledWidgets = useMemo(
    () => WIDGET_REGISTRY.filter((m) => config.widgets[m.id]?.enabled),
    [config.widgets]
  );

  // Global mouse drag / resize handling
  useEffect(() => {
    if (!dragState) return;

    const onMove = (e: MouseEvent) => {
      const dxScreen = (e.clientX - dragState.startMouseX) / canvasFit.ratio;
      const dyScreen = (e.clientY - dragState.startMouseY) / canvasFit.ratio;
      const cfg = config.widgets[dragState.id];
      if (!cfg) return;

      if (dragState.kind === 'move') {
        const others: RectBox[] = enabledWidgets
          .filter((m) => m.id !== dragState.id)
          .map((m) => {
            const w = config.widgets[m.id];
            const sc = w.scale ?? 1;
            return {
              id: m.id,
              x: w.x,
              y: w.y,
              width: Math.round(w.width * sc),
              height: Math.round(w.height * sc),
            };
          });

        const rawX = dragState.origX + dxScreen;
        const rawY = dragState.origY + dyScreen;

        if (snapEnabled) {
          const snapped = snapPosition(
            rawX,
            rawY,
            dragState.effW,
            dragState.effH,
            others,
            screenW,
            screenH,
            showGrid ? 10 : 0,
            14
          );
          setGuides(snapped.guides);
          const nextBox = {
            id: dragState.id,
            x: snapped.x,
            y: snapped.y,
            width: cfg.width,
            height: cfg.height,
          };
          liveBoxRef.current = nextBox;
          setLiveBox(nextBox);
        } else {
          setGuides([]);
          const nextBox = {
            id: dragState.id,
            x: Math.round(Math.max(0, Math.min(screenW - dragState.effW, rawX))),
            y: Math.round(Math.max(0, Math.min(screenH - dragState.effH, rawY))),
            width: cfg.width,
            height: cfg.height,
          };
          liveBoxRef.current = nextBox;
          setLiveBox(nextBox);
        }
      } else {
        const sizing = getWidgetSizing(dragState.id);
        const nextW = Math.round(
          Math.max(
            sizing.minWidth,
            Math.min(sizing.maxWidth, dragState.origW + dxScreen / dragState.scale)
          )
        );
        let nextH = Math.round(
          Math.max(
            sizing.minHeight,
            Math.min(sizing.maxHeight, dragState.origH + dyScreen / dragState.scale)
          )
        );
        if (sizing.mode === 'fixed-aspect' && sizing.aspectRatio) {
          nextH = Math.round(nextW / sizing.aspectRatio);
        }
        setGuides([]);
        const nextBox = {
          id: dragState.id,
          x: cfg.x,
          y: cfg.y,
          width: nextW,
          height: nextH,
        };
        liveBoxRef.current = nextBox;
        setLiveBox(nextBox);
      }
    };

    const onUp = () => {
      const committed = liveBoxRef.current;
      if (committed) {
        onUpdateWidget(committed.id, {
          x: committed.x,
          y: committed.y,
          width: committed.width,
          height: committed.height,
        });
      }
      liveBoxRef.current = null;
      setDragState(null);
      setLiveBox(null);
      setGuides([]);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [
    dragState,
    canvasFit.ratio,
    config.widgets,
    enabledWidgets,
    snapEnabled,
    showGrid,
    screenW,
    screenH,
    onUpdateWidget,
  ]);

  const handleAutoArrange = () => {
    const ids = enabledWidgets.map((m) => m.id);
    const patches = computeAutoArrangeLayout(ids, config.widgets, screenW, screenH);
    onBatchUpdateWidgets(patches);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#08090c]">
      {/* Canvas Toolbar */}
      <div className="px-4 py-2 border-b border-white/[0.08] bg-[#0d0f14] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <Monitor className="w-3.5 h-3.5 text-slate-400" />
          {displays.length > 0 ? (
            <select
              value={config.settings.targetDisplayId ?? ''}
              onChange={(e) =>
                onUpdateTargetDisplay(e.target.value ? Number(e.target.value) : null)
              }
              className="px-2 py-1 rounded bg-black/50 border border-white/[0.09] text-slate-100 text-[11px] font-mono"
            >
              <option value="" className="bg-[#0b0e14]">
                Écran principal ({displays.find((d) => d.isPrimary)?.bounds.width ?? 1920}×
                {displays.find((d) => d.isPrimary)?.bounds.height ?? 1080})
              </option>
              {displays.map((d) => (
                <option key={d.id} value={d.id} className="bg-[#0b0e14]">
                  {d.label} ({d.bounds.width}×{d.bounds.height})
                </option>
              ))}
            </select>
          ) : (
            <select
              value={monitorPresetIdx}
              onChange={(e) => setMonitorPresetIdx(Number(e.target.value))}
              className="px-2 py-1 rounded bg-black/50 border border-white/[0.09] text-slate-100 text-[11px] font-mono"
            >
              {PRESET_MONITORS.map((m, idx) => (
                <option key={m.label} value={idx} className="bg-[#0b0e14]">
                  {m.label}
                </option>
              ))}
            </select>
          )}
          <span className="text-[11px] font-mono text-slate-500">
            {enabledWidgets.length} actif{enabledWidgets.length > 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            className={`px-2.5 py-1 rounded border font-semibold flex items-center gap-1 transition-colors ${
              snapEnabled
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-white'
            }`}
          >
            <Magnet className="w-3 h-3" />
            Aimantation
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`px-2.5 py-1 rounded border font-semibold flex items-center gap-1 transition-colors ${
              showGrid
                ? 'bg-white/[0.1] border-white/[0.18] text-white'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="w-3 h-3" />
            Grille
          </button>

          <button
            type="button"
            onClick={handleAutoArrange}
            className="px-3 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 transition-colors"
            title="Disposer automatiquement tous les overlays actifs sans chevauchement"
          >
            <Sparkles className="w-3 h-3" />
            Auto-arranger
          </button>
        </div>
      </div>

      {/* Scaled Virtual Monitor Surface */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden select-none"
      >
        <div
          className="relative rounded-lg border border-white/[0.15] shadow-2xl overflow-hidden"
          style={{
            width: canvasFit.pxW,
            height: canvasFit.pxH,
            backgroundImage: [
              'radial-gradient(ellipse 75% 50% at 50% 25%, rgba(255,255,255,0.04), transparent 70%)',
              'linear-gradient(180deg, #131720 0%, #0e1118 50%, #0a0c10 100%)',
            ].join(', '),
          }}
        >
          {/* Optional Snap Grid */}
          {showGrid && (
            <div
              className="absolute inset-0 pointer-events-none opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
                backgroundSize: `${Math.max(12, Math.round(80 * canvasFit.ratio))}px ${Math.max(
                  12,
                  Math.round(80 * canvasFit.ratio)
                )}px`,
              }}
            />
          )}

          {/* Center Crosshair */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/[0.06] pointer-events-none" />
          <div className="absolute top-1/2 left-0 right-0 h-px bg-white/[0.06] pointer-events-none" />

          {/* Snap Alignment Guides */}
          {guides.map((g, idx) =>
            g.axis === 'x' ? (
              <div
                key={`gx-${idx}`}
                className="absolute top-0 bottom-0 w-px bg-red-500 z-30 pointer-events-none"
                style={{ left: `${g.pos * canvasFit.ratio}px` }}
              />
            ) : (
              <div
                key={`gy-${idx}`}
                className="absolute left-0 right-0 h-px bg-red-500 z-30 pointer-events-none"
                style={{ top: `${g.pos * canvasFit.ratio}px` }}
              />
            )
          )}

          {/* Enabled Widgets */}
          {enabledWidgets.map((meta) => {
            const cfg = config.widgets[meta.id];
            const box = liveBox && liveBox.id === meta.id ? liveBox : cfg;
            const scale = cfg.scale ?? 1;
            const effW = box.width * scale;
            const effH = box.height * scale;
            const pxLeft = box.x * canvasFit.ratio;
            const pxTop = box.y * canvasFit.ratio;
            const pxWidth = Math.max(24, effW * canvasFit.ratio);
            const pxHeight = Math.max(18, effH * canvasFit.ratio);
            const isSelected = selectedId === meta.id;
            const trigger = cfg.visibility?.trigger ?? 'always';

            return (
              <div
                key={meta.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  onSelectWidget(meta.id);
                  setDragState({
                    kind: 'move',
                    id: meta.id,
                    startMouseX: e.clientX,
                    startMouseY: e.clientY,
                    origX: cfg.x,
                    origY: cfg.y,
                    effW,
                    effH,
                  });
                }}
                className={`absolute rounded-[5px] cursor-move transition-shadow flex flex-col justify-between p-1.5 overflow-hidden ${
                  isSelected
                    ? 'z-20 bg-[#1a1f2b]/95 border-2 border-red-500 shadow-[0_0_0_2px_rgba(239,68,68,0.25)]'
                    : 'z-10 bg-[#13161f]/90 border border-white/[0.18] hover:border-white/40'
                }`}
                style={{
                  left: `${pxLeft}px`,
                  top: `${pxTop}px`,
                  width: `${pxWidth}px`,
                  height: `${pxHeight}px`,
                }}
                title={`${meta.name} — ${Math.round(box.width)}×${Math.round(box.height)} (${Math.round(
                  scale * 100
                )}%)`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="text-[10px] font-bold text-white truncate leading-tight">
                    {meta.name}
                  </span>
                  {isSelected && pxWidth > 95 && (
                    <span className="text-[8.5px] font-mono px-1 rounded bg-red-600 text-white shrink-0">
                      {CATEGORY_LABELS[meta.category]}
                    </span>
                  )}
                </div>

                {pxHeight > 36 && (
                  <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-slate-400 leading-none">
                    <span className="truncate">
                      {Math.round(box.width)}×{Math.round(box.height)}
                      {scale !== 1 ? ` (${Math.round(scale * 100)}%)` : ''}
                    </span>
                    {trigger !== 'always' && pxWidth > 110 && (
                      <span className="text-amber-300 truncate max-w-[90px]">
                        {VISIBILITY_TRIGGER_LABELS[trigger].split(' ')[0]}
                      </span>
                    )}
                  </div>
                )}

                {/* Bottom-Right Resize Handle */}
                {!cfg.autoFitHeight && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onSelectWidget(meta.id);
                      setDragState({
                        kind: 'resize',
                        id: meta.id,
                        startMouseX: e.clientX,
                        startMouseY: e.clientY,
                        origW: cfg.width,
                        origH: cfg.height,
                        scale,
                      });
                    }}
                    className="absolute right-0 bottom-0 w-3 h-3 cursor-nwse-resize flex items-end justify-end p-0.5"
                    title="Redimensionner"
                  >
                    <span className="w-1.5 h-1.5 rounded-[1px] bg-white/60" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
