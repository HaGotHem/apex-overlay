import React from 'react';
import { hexToRgba, type ResolvedTheme } from '../../registry/themes';
import type { ClassBarStyle } from '../../types/overlay';
import type { FlagType } from '../../types/telemetry';
import { formatIRating, getLicenseColor } from '../../utils/format';
import formulaFsrWheel from '../../assets/wheels/formula-fsr.png';
import gt3GsWheel from '../../assets/wheels/gt3-gs.png';
import gt3KsWheel from '../../assets/wheels/gt3-ks.png';
import essenzaScv12Wheel from '../../assets/wheels/essenza-scv12.png';
import visionGsWheel from '../../assets/wheels/vision-gs.png';
import gtRoundRsWheel from '../../assets/wheels/gt-round-rs.png';
import mustangGtdWheel from '../../assets/wheels/mustang-gtd.png';

export type SteeringWheelStyle =
  | 'formula'
  | 'gt3'
  | 'gt3-ks'
  | 'lamborghini'
  | 'prototype'
  | 'gt'
  | 'mustang-gtd';

const WHEEL_ASSETS: Record<SteeringWheelStyle, { src: string; label: string }> = {
  formula: { src: formulaFsrWheel, label: 'Formula (MOZA FSR)' },
  gt3: { src: gt3GsWheel, label: 'GT3 Forged Carbon (MOZA GS)' },
  'gt3-ks': { src: gt3KsWheel, label: 'GT3 Butterfly (MOZA KS)' },
  lamborghini: { src: essenzaScv12Wheel, label: 'Lamborghini Essenza SCV12' },
  prototype: { src: visionGsWheel, label: 'Prototype (Vision GS)' },
  gt: { src: gtRoundRsWheel, label: 'GT Rond (MOZA RS V2)' },
  'mustang-gtd': { src: mustangGtdWheel, label: 'GT D-Shape (Mustang GTD)' },
};

export function normalizeWheelStyle(
  value: unknown,
  fallback: SteeringWheelStyle = 'formula'
): SteeringWheelStyle {
  const key = String(value ?? '');
  return key in WHEEL_ASSETS ? (key as SteeringWheelStyle) : fallback;
}

export function parseLicenseParts(licenseLevel: string): { letter: string; sr: string } {
  const trimmed = (licenseLevel || 'R 2.50').trim();
  const match = trimmed.match(/^([A-Za-z]+)\s*([0-9]+(?:\.[0-9]+)?)?/);
  const letter = (match?.[1] || trimmed.charAt(0) || 'R').toUpperCase().slice(0, 1);
  const rawNum = match?.[2] ? Number(match[2]) : NaN;
  const sr = Number.isFinite(rawNum) ? rawNum.toFixed(1) : '';
  return { letter, sr };
}

function getLicenseTextContrast(letter: string): string {
  return letter === 'C' ? '#0f172a' : '#ffffff';
}

export const ClassIndicator: React.FC<{
  classColor: string;
  styleMode: ClassBarStyle;
  height?: number;
}> = ({ classColor, styleMode, height = 16 }) => {
  if (styleMode === 'slanted-glow') {
    return (
      <span
        className="shrink-0 inline-block"
        style={{
          width: 4,
          height,
          backgroundColor: classColor,
          transform: 'skewX(-18deg)',
          borderRadius: 1,
          boxShadow: `0 0 8px ${hexToRgba(classColor, 0.5)}`,
        }}
      />
    );
  }

  if (styleMode === 'smoked-tab') {
    return (
      <span
        className="shrink-0 inline-block rounded-full"
        style={{
          width: 3.5,
          height: Math.max(12, height - 2),
          backgroundColor: classColor,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.45), 0 0 6px ${hexToRgba(classColor, 0.35)}`,
        }}
      />
    );
  }

  if (styleMode === 'pill') {
    return (
      <span
        className="shrink-0 inline-block rounded-full"
        style={{
          width: 7,
          height: 7,
          backgroundColor: classColor,
        }}
      />
    );
  }

  // vertical-bar (P1Doks)
  return (
    <span
      className="shrink-0 inline-block rounded-[1px]"
      style={{
        width: 3,
        height,
        backgroundColor: classColor,
      }}
    />
  );
};

export interface RowVisualResult {
  style: React.CSSProperties;
  lappedTextColor?: string;
}

export function getRowVisualStyle(
  theme: ResolvedTheme,
  opts: {
    isPlayer: boolean;
    classColor: string;
    isAlt?: boolean;
    lapDelta?: number;
    highlightLapped?: boolean;
    lappedStyle?: string;
  }
): RowVisualResult {
  const { isPlayer, classColor, isAlt = false, lapDelta = 0, highlightLapped = false, lappedStyle = 'auto' } = opts;
  const effectiveLappedStyle =
    lappedStyle === 'auto'
      ? theme.id === 'lumina-broadcast' || theme.surfaceStyle === 'raised-glass'
        ? 'edge-glow'
        : 'colored-text'
      : lappedStyle;

  const layers: string[] = [];
  let backgroundColor: string | undefined = isAlt ? theme.rowAltBg : undefined;
  let boxShadow: string | undefined;
  let lappedTextColor: string | undefined;

  if (isPlayer) {
    const pc = theme.playerHighlightColor;
    if (theme.playerRowStyle === 'gold-tint') {
      layers.push(
        `linear-gradient(90deg, ${hexToRgba(pc, 0.56)} 0%, ${hexToRgba(pc, 0.4)} 68%, ${hexToRgba(pc, 0.26)} 100%)`
      );
      boxShadow = `inset 0 1px 0 ${hexToRgba(pc, 0.5)}, inset 0 -1px 0 ${hexToRgba(pc, 0.45)}`;
    } else if (theme.playerRowStyle === 'accent-gradient') {
      layers.push(
        `linear-gradient(90deg, ${hexToRgba(pc, 0.38)} 0%, ${hexToRgba(pc, 0.16)} 58%, ${hexToRgba(pc, 0.04)} 100%)`
      );
      boxShadow = `inset 2px 0 0 ${pc}`;
    } else if (theme.playerRowStyle === 'emerald-glass') {
      layers.push(
        `linear-gradient(90deg, ${hexToRgba(pc, 0.18)} 0%, ${hexToRgba(pc, 0.09)} 100%)`
      );
      boxShadow = `inset 0 0 0 1px ${hexToRgba(pc, 0.36)}, inset 0 1px 0 rgba(255,255,255,0.14)`;
    } else {
      backgroundColor = hexToRgba(pc, 0.2);
      boxShadow = `inset 2px 0 0 ${pc}`;
    }
  } else {
    // RaceLab slanted class glow bleed on left edge
    if (theme.classBarStyle === 'slanted-glow' && !theme.lowPerformanceMode) {
      layers.push(
        `linear-gradient(90deg, ${hexToRgba(classColor, 0.22)} 0%, ${hexToRgba(classColor, 0.06)} 18%, transparent 40%)`
      );
    }

    if (highlightLapped && lapDelta !== 0) {
      const lapColor = lapDelta > 0 ? theme.palette.lappedAhead : theme.palette.lappedBehind;
      if (effectiveLappedStyle === 'edge-glow') {
        layers.push(
          `linear-gradient(270deg, ${hexToRgba(lapColor, 0.32)} 0%, ${hexToRgba(lapColor, 0.09)} 24%, transparent 48%)`
        );
      } else {
        lappedTextColor = lapColor;
      }
    }
  }

  return {
    style: {
      backgroundColor,
      backgroundImage: layers.length > 0 ? layers.join(', ') : undefined,
      boxShadow,
    },
    lappedTextColor,
  };
}

export const LicenseBadge: React.FC<{
  licenseLevel: string;
  theme: ResolvedTheme;
}> = ({ licenseLevel, theme }) => {
  const { letter, sr } = parseLicenseParts(licenseLevel);
  const bg = getLicenseColor(licenseLevel);
  const fg = getLicenseTextContrast(letter);

  if (theme.badgeStyle === 'split-pill') {
    // RaceLab Lumina split two-tone pill: [ 4.2 | A ]
    return (
      <span
        className="inline-flex items-center overflow-hidden rounded-[4px] text-[9.5px] leading-none font-bold ov-num shrink-0"
        style={{
          border: `1px solid ${hexToRgba(bg, 0.55)}`,
          backgroundColor: hexToRgba(bg, 0.24),
        }}
      >
        {sr && (
          <span
            className="px-1 py-[2.5px] font-semibold"
            style={{ color: theme.mode === 'light' ? '#0f172a' : '#f8fafc' }}
          >
            {sr}
          </span>
        )}
        <span
          className="px-1 py-[2.5px] font-black"
          style={{ backgroundColor: bg, color: fg }}
        >
          {letter}
        </span>
      </span>
    );
  }

  if (theme.badgeStyle === 'solid-pill') {
    // P1Doks solid full-color pill: [ A4.2 ]
    return (
      <span
        className="inline-flex items-center justify-center rounded-[4px] px-1.5 py-[2.5px] text-[9.5px] leading-none font-extrabold ov-num shrink-0"
        style={{ backgroundColor: bg, color: fg }}
      >
        {letter}
        {sr}
      </span>
    );
  }

  if (theme.badgeStyle === 'glass-chip') {
    // GO Fast smoked glass chip
    return (
      <span
        className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-[2.5px] text-[9.5px] leading-none font-semibold ov-num shrink-0"
        style={{
          backgroundColor: theme.mode === 'light' ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)',
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)',
          color: theme.mode === 'light' ? '#0f172a' : '#e2e8f0',
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: bg }} />
        <span>
          {letter}
          {sr}
        </span>
      </span>
    );
  }

  // compact
  return (
    <span
      className="inline-flex items-center justify-center rounded-[3px] px-1 py-[2px] text-[9px] leading-none font-bold ov-num shrink-0"
      style={{ backgroundColor: bg, color: fg }}
    >
      {letter}
    </span>
  );
};

export const IRatingBadge: React.FC<{
  iRating: number;
  delta?: number;
  showDelta?: boolean;
  theme: ResolvedTheme;
}> = ({ iRating, delta = 0, showDelta = false, theme }) => {
  const formatted = formatIRating(iRating);
  const roundedDelta = Math.round(delta);
  const deltaNode =
    showDelta && roundedDelta !== 0 ? (
      <span
        className="text-[8.5px] font-bold ov-num leading-none shrink-0"
        style={{
          color: roundedDelta > 0 ? theme.palette.deltaGood : theme.palette.deltaBad,
        }}
      >
        {roundedDelta > 0 ? `▲${roundedDelta}` : `▼${Math.abs(roundedDelta)}`}
      </span>
    ) : null;

  if (theme.badgeStyle === 'split-pill' || theme.badgeStyle === 'solid-pill') {
    // RaceLab & P1Doks high-contrast white pill
    return (
      <span className="inline-flex items-center gap-1 shrink-0">
        <span
          className="inline-flex items-center justify-center rounded-[4px] px-1.5 py-[2.5px] text-[9.5px] leading-none font-extrabold ov-num"
          style={{
            backgroundColor: theme.mode === 'light' ? '#0f172a' : '#f1f5f9',
            color: theme.mode === 'light' ? '#f8fafc' : '#0b0e14',
          }}
        >
          {formatted}
        </span>
        {deltaNode}
      </span>
    );
  }

  if (theme.badgeStyle === 'glass-chip') {
    return (
      <span className="inline-flex items-center gap-1 shrink-0">
        <span
          className="inline-flex items-center justify-center rounded-[4px] px-1.5 py-[2.5px] text-[9.5px] leading-none font-semibold ov-num"
          style={{
            backgroundColor: theme.mode === 'light' ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.09)',
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)',
            color: theme.mode === 'light' ? '#0f172a' : '#f1f5f9',
          }}
        >
          {formatted}
        </span>
        {deltaNode}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 shrink-0 text-[10px] ov-num text-slate-300">
      <span>{formatted}</span>
      {deltaNode}
    </span>
  );
};

export const SteeringWheelSvg: React.FC<{
  angleDeg: number;
  style: SteeringWheelStyle;
  accentColor?: string;
  rpmRatio?: number;
  size?: number | string;
  className?: string;
}> = ({ angleDeg, style, size = 56, className = '' }) => {
  const asset = WHEEL_ASSETS[style] ?? WHEEL_ASSETS.formula;
  const dimensionStyle =
    typeof size === 'number'
      ? { width: `${size}px`, height: `${size}px` }
      : { width: size, height: size };

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 select-none ${className}`}
      style={dimensionStyle}
    >
      <img
        src={asset.src}
        alt={asset.label}
        draggable={false}
        className="w-full h-full object-contain pointer-events-none select-none"
        style={{
          transform: `rotate(${-angleDeg}deg)`,
          transformOrigin: 'center center',
          filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.65))',
          willChange: 'transform',
        }}
      />
    </div>
  );
};

export const PitWallFlagChip: React.FC<{ flag: FlagType }> = ({ flag }) => {
  const map: Record<FlagType, { label: string; color: string; bg: string }> = {
    none: { label: 'GREEN', color: '#4DE95F', bg: 'rgba(77, 233, 95, 0.14)' },
    green: { label: 'GREEN', color: '#4DE95F', bg: 'rgba(77, 233, 95, 0.14)' },
    yellow: { label: 'YELLOW', color: '#facc15', bg: 'rgba(250, 204, 21, 0.18)' },
    yellowWaving: { label: 'YELLOW', color: '#facc15', bg: 'rgba(250, 204, 21, 0.24)' },
    caution: { label: 'FCY', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.24)' },
    blue: { label: 'BLUE', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.20)' },
    white: { label: 'LAST LAP', color: '#f8fafc', bg: 'rgba(248, 250, 252, 0.18)' },
    checkered: { label: 'FINISH', color: '#f8fafc', bg: 'rgba(248, 250, 252, 0.22)' },
    black: { label: 'BLACK', color: '#f87171', bg: 'rgba(239, 68, 68, 0.22)' },
    furled: { label: 'WARN', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.20)' },
    repair: { label: 'MEATBALL', color: '#f97316', bg: 'rgba(249, 115, 22, 0.24)' },
    debris: { label: 'DEBRIS', color: '#facc15', bg: 'rgba(250, 204, 21, 0.20)' },
    red: { label: 'RED FLAG', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.28)' },
  };
  const info = map[flag] ?? map.green;

  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded text-[9px] font-bold tracking-wider uppercase"
      style={{
        backgroundColor: info.bg,
        color: info.color,
        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)',
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: info.color }} />
      {info.label}
    </span>
  );
};
