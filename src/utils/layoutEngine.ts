import type { WidgetId, WidgetInstanceConfig, WidgetSizingMeta } from '../types/overlay';

export type AnchorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface SnapGuide {
  axis: 'x' | 'y';
  pos: number;
}

const AUTO_HEIGHT_IDS = new Set<WidgetId>([
  'standings',
  'relative',
  'timing-tower',
  'lap-history',
  'crew-chief-radio',
]);

const WIDGET_SIZING_OVERRIDES: Partial<Record<WidgetId, WidgetSizingMeta>> = {
  standings: { mode: 'auto-height', minWidth: 340, maxWidth: 820, minHeight: 160, maxHeight: 920 },
  relative: { mode: 'auto-height', minWidth: 320, maxWidth: 760, minHeight: 120, maxHeight: 680 },
  'timing-tower': { mode: 'auto-height', minWidth: 200, maxWidth: 440, minHeight: 160, maxHeight: 900 },
  'lap-history': { mode: 'auto-height', minWidth: 260, maxWidth: 620, minHeight: 120, maxHeight: 640 },
  'crew-chief-radio': { mode: 'auto-height', minWidth: 280, maxWidth: 600, minHeight: 90, maxHeight: 460 },
  'race-dashboard': {
    mode: 'fixed-aspect',
    minWidth: 460,
    maxWidth: 960,
    minHeight: 215,
    maxHeight: 450,
    aspectRatio: 680 / 320,
  },
  radar: {
    mode: 'fixed-aspect',
    minWidth: 140,
    maxWidth: 420,
    minHeight: 140,
    maxHeight: 420,
    aspectRatio: 1,
  },
  'friction-circle': {
    mode: 'fixed-aspect',
    minWidth: 150,
    maxWidth: 380,
    minHeight: 150,
    maxHeight: 380,
    aspectRatio: 1,
  },
  'track-map': {
    mode: 'fixed-aspect',
    minWidth: 180,
    maxWidth: 540,
    minHeight: 155,
    maxHeight: 470,
    aspectRatio: 310 / 270,
  },
  'speed-gear-rpm': {
    mode: 'fixed-aspect',
    minWidth: 210,
    maxWidth: 480,
    minHeight: 76,
    maxHeight: 180,
    aspectRatio: 290 / 106,
  },
  delta: {
    mode: 'fixed-aspect',
    minWidth: 230,
    maxWidth: 580,
    minHeight: 58,
    maxHeight: 145,
    aspectRatio: 310 / 74,
  },
  tyres: {
    mode: 'fixed-aspect',
    minWidth: 230,
    maxWidth: 480,
    minHeight: 170,
    maxHeight: 360,
    aspectRatio: 284 / 214,
  },
  pedals: {
    mode: 'fixed-aspect',
    minWidth: 160,
    maxWidth: 340,
    minHeight: 145,
    maxHeight: 310,
    aspectRatio: 195 / 185,
  },
  'inputs-graph': {
    mode: 'fixed-aspect',
    minWidth: 320,
    maxWidth: 760,
    minHeight: 110,
    maxHeight: 260,
    aspectRatio: 470 / 155,
  },
};

export function getWidgetSizing(id: WidgetId): WidgetSizingMeta {
  if (WIDGET_SIZING_OVERRIDES[id]) {
    return WIDGET_SIZING_OVERRIDES[id]!;
  }
  return {
    mode: AUTO_HEIGHT_IDS.has(id) ? 'auto-height' : 'free',
    minWidth: 150,
    maxWidth: 1600,
    minHeight: 44,
    maxHeight: 1000,
  };
}

export function isAutoHeightWidget(id: WidgetId): boolean {
  return AUTO_HEIGHT_IDS.has(id);
}

export function computeAnchorPosition(
  anchor: AnchorPosition,
  widgetWidth: number,
  widgetHeight: number,
  scale: number,
  screenWidth: number,
  screenHeight: number,
  margin = 20
): { x: number; y: number } {
  const effectiveW = widgetWidth * scale;
  const effectiveH = widgetHeight * scale;

  let x = margin;
  if (anchor.endsWith('center')) {
    x = Math.round((screenWidth - effectiveW) / 2);
  } else if (anchor.endsWith('right')) {
    x = Math.round(screenWidth - effectiveW - margin);
  }

  let y = margin;
  if (anchor.startsWith('middle') || anchor === 'center') {
    y = Math.round((screenHeight - effectiveH) / 2);
  } else if (anchor.startsWith('bottom')) {
    y = Math.round(screenHeight - effectiveH - margin);
  }

  return {
    x: Math.max(0, Math.min(Math.max(0, screenWidth - effectiveW), x)),
    y: Math.max(0, Math.min(Math.max(0, screenHeight - effectiveH), y)),
  };
}

export interface RectBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function snapPosition(
  rawX: number,
  rawY: number,
  w: number,
  h: number,
  others: RectBox[],
  screenW: number,
  screenH: number,
  gridSize = 0,
  snapThreshold = 10
): { x: number; y: number; guides: SnapGuide[] } {
  let x = Math.max(0, Math.min(Math.max(0, screenW - w), rawX));
  let y = Math.max(0, Math.min(Math.max(0, screenH - h), rawY));
  const guides: SnapGuide[] = [];

  if (snapThreshold > 0) {
    const xTargets: Array<{ target: number; guide: number; offset: number }> = [
      { target: 16, guide: 16, offset: 0 },
      { target: screenW - w - 16, guide: screenW - 16, offset: 0 },
      { target: (screenW - w) / 2, guide: screenW / 2, offset: 0 },
    ];
    const yTargets: Array<{ target: number; guide: number; offset: number }> = [
      { target: 16, guide: 16, offset: 0 },
      { target: screenH - h - 16, guide: screenH - 16, offset: 0 },
      { target: (screenH - h) / 2, guide: screenH / 2, offset: 0 },
    ];

    for (const o of others) {
      // Align left-to-left, left-to-right, right-to-left, right-to-right, center-to-center
      xTargets.push({ target: o.x, guide: o.x, offset: 0 });
      xTargets.push({ target: o.x + o.width + 12, guide: o.x + o.width + 12, offset: 0 });
      xTargets.push({ target: o.x - w - 12, guide: o.x - 12, offset: 0 });
      xTargets.push({ target: o.x + o.width - w, guide: o.x + o.width, offset: 0 });
      xTargets.push({ target: o.x + o.width / 2 - w / 2, guide: o.x + o.width / 2, offset: 0 });

      yTargets.push({ target: o.y, guide: o.y, offset: 0 });
      yTargets.push({ target: o.y + o.height + 12, guide: o.y + o.height + 12, offset: 0 });
      yTargets.push({ target: o.y - h - 12, guide: o.y - 12, offset: 0 });
      yTargets.push({ target: o.y + o.height - h, guide: o.y + o.height, offset: 0 });
      yTargets.push({ target: o.y + o.height / 2 - h / 2, guide: o.y + o.height / 2, offset: 0 });
    }

    let bestDx = snapThreshold + 1;
    let bestX: number | null = null;
    let bestXGuide: number | null = null;
    for (const t of xTargets) {
      const dist = Math.abs(x - t.target);
      if (dist < bestDx) {
        bestDx = dist;
        bestX = t.target;
        bestXGuide = t.guide;
      }
    }
    if (bestX !== null && bestXGuide !== null) {
      x = bestX;
      guides.push({ axis: 'x', pos: bestXGuide });
    } else if (gridSize > 1) {
      x = Math.round(x / gridSize) * gridSize;
    }

    let bestDy = snapThreshold + 1;
    let bestY: number | null = null;
    let bestYGuide: number | null = null;
    for (const t of yTargets) {
      const dist = Math.abs(y - t.target);
      if (dist < bestDy) {
        bestDy = dist;
        bestY = t.target;
        bestYGuide = t.guide;
      }
    }
    if (bestY !== null && bestYGuide !== null) {
      y = bestY;
      guides.push({ axis: 'y', pos: bestYGuide });
    } else if (gridSize > 1) {
      y = Math.round(y / gridSize) * gridSize;
    }
  } else if (gridSize > 1) {
    x = Math.round(x / gridSize) * gridSize;
    y = Math.round(y / gridSize) * gridSize;
  }

  return {
    x: Math.round(Math.max(0, Math.min(Math.max(0, screenW - w), x))),
    y: Math.round(Math.max(0, Math.min(Math.max(0, screenH - h), y))),
    guides,
  };
}

type ZoneSlot = 'top-left' | 'top-center' | 'top-right' | 'center-mid' | 'bottom-left' | 'bottom-center' | 'bottom-right';

const PREFERRED_ZONES: Partial<Record<WidgetId, ZoneSlot>> = {
  'standings-ticker': 'top-center',
  flags: 'top-center',
  'marshal-panel': 'top-center',
  delta: 'top-center',
  battle: 'top-center',
  'session-clock': 'top-center',
  'pit-lights': 'top-center',
  'pit-stall-assist': 'top-center',
  'traffic-warning': 'top-center',
  'spotter-hud': 'center-mid',
  'spotter-proximity-arcs': 'center-mid',
  radar: 'center-mid',
  'side-bars': 'center-mid',
  'car-alongside': 'center-mid',
  standings: 'top-left',
  'timing-tower': 'top-left',
  'lap-history': 'top-left',
  'lap-trend': 'top-left',
  consistency: 'top-left',
  'crew-chief-radio': 'top-left',
  'race-engineer-brief': 'top-left',
  'track-map': 'top-right',
  'zoom-map': 'top-right',
  wind: 'top-right',
  'track-conditions': 'top-right',
  'rain-radar': 'top-right',
  'pit-window': 'top-right',
  'pit-strategy-board': 'top-right',
  'stream-counters': 'top-right',
  'browser-source': 'top-right',
  'inputs-graph': 'bottom-left',
  pedals: 'bottom-left',
  'friction-circle': 'bottom-left',
  tyres: 'bottom-left',
  damage: 'bottom-left',
  'bottoming-detector': 'bottom-left',
  'electronics-hud': 'bottom-center',
  'wheel-mapper-hud': 'bottom-center',
  'twitch-chat': 'bottom-left',
  'race-dashboard': 'bottom-center',
  'speed-gear-rpm': 'bottom-center',
  'boost-battery': 'bottom-center',
  'lap-strip': 'bottom-center',
  relative: 'bottom-right',
  'fuel-calculator': 'bottom-right',
  'race-card': 'bottom-right',
  'custom-readout': 'bottom-right',
  'incident-penalty-watch': 'bottom-right',
  'garage-cover': 'center-mid',
};

export function computeAutoArrangeLayout(
  enabledIds: WidgetId[],
  widgets: Record<WidgetId, WidgetInstanceConfig>,
  screenW: number,
  screenH: number
): Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>> {
  const margin = 20;
  const gap = 12;
  const result: Partial<Record<WidgetId, Partial<WidgetInstanceConfig>>> = {};
  const placed: Array<{ x: number; y: number; w: number; h: number }> = [];

  const buckets: Record<ZoneSlot, WidgetId[]> = {
    'top-left': [],
    'top-center': [],
    'top-right': [],
    'center-mid': [],
    'bottom-left': [],
    'bottom-center': [],
    'bottom-right': [],
  };

  for (const id of enabledIds) {
    if (id === 'garage-cover') {
      const w = Math.min(1200, Math.round(screenW * 0.72));
      const h = Math.min(720, Math.round(screenH * 0.75));
      result[id] = {
        x: Math.round((screenW - w) / 2),
        y: Math.round((screenH - h) / 2),
      };
      continue;
    }
    const zone = PREFERRED_ZONES[id] ?? 'bottom-right';
    buckets[zone].push(id);
  }

  const getDim = (id: WidgetId) => {
    const cfg = widgets[id];
    const scale = cfg?.scale ?? 1;
    return {
      w: Math.round((cfg?.width ?? 300) * scale),
      h: Math.round((cfg?.height ?? 140) * scale),
    };
  };

  const overlaps = (x: number, y: number, w: number, h: number) =>
    placed.some(
      (b) => x < b.x + b.w + gap && x + w + gap > b.x && y < b.y + b.h + gap && y + h + gap > b.y
    );

  const commit = (id: WidgetId, x: number, y: number, w: number, h: number) => {
    let finalX = Math.max(margin, Math.min(Math.max(margin, screenW - w - margin), Math.round(x)));
    let finalY = Math.max(margin, Math.min(Math.max(margin, screenH - h - margin), Math.round(y)));
    let guard = 0;
    while (overlaps(finalX, finalY, w, h) && guard < 24) {
      finalY += Math.min(48, Math.round(h * 0.5) + gap);
      if (finalY + h > screenH - margin) {
        finalY = margin;
        finalX = Math.min(screenW - w - margin, finalX + 40);
      }
      guard++;
    }
    placed.push({ x: finalX, y: finalY, w, h });
    result[id] = { x: finalX, y: finalY };
  };

  // Stack top-left downward
  let yTL = margin;
  for (const id of buckets['top-left']) {
    const { w, h } = getDim(id);
    commit(id, margin, yTL, w, h);
    yTL += h + gap;
  }

  // Stack top-center downward centered
  let yTC = margin;
  for (const id of buckets['top-center']) {
    const { w, h } = getDim(id);
    commit(id, (screenW - w) / 2, yTC, w, h);
    yTC += h + gap;
  }

  // Stack top-right downward right-aligned
  let yTR = margin;
  for (const id of buckets['top-right']) {
    const { w, h } = getDim(id);
    commit(id, screenW - w - margin, yTR, w, h);
    yTR += h + gap;
  }

  // Stack bottom-center upward centered
  let yBC = screenH - margin;
  for (const id of buckets['bottom-center']) {
    const { w, h } = getDim(id);
    yBC -= h;
    commit(id, (screenW - w) / 2, yBC, w, h);
    yBC -= gap;
  }

  // Stack bottom-left upward
  let yBL = screenH - margin;
  for (const id of buckets['bottom-left']) {
    const { w, h } = getDim(id);
    yBL -= h;
    commit(id, margin, yBL, w, h);
    yBL -= gap;
  }

  // Stack bottom-right upward
  let yBR = screenH - margin;
  for (const id of buckets['bottom-right']) {
    const { w, h } = getDim(id);
    yBR -= h;
    commit(id, screenW - w - margin, yBR, w, h);
    yBR -= gap;
  }

  // Center-mid items arranged side-by-side above center / below top-center
  const midList = buckets['center-mid'];
  if (midList.length > 0) {
    const totalW = midList.reduce((acc, id, idx) => acc + getDim(id).w + (idx > 0 ? gap : 0), 0);
    let cursorX = (screenW - totalW) / 2;
    const baseMidY = Math.max(yTC + 8, Math.round(screenH * 0.27));
    for (const id of midList) {
      const { w, h } = getDim(id);
      commit(id, cursorX, baseMidY, w, h);
      cursorX += w + gap;
    }
  }

  return result;
}
