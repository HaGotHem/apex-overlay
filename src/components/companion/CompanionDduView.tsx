import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Fuel,
  Maximize2,
  Radio,
  ShieldCheck,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTelemetry } from '../../hooks/useTelemetry';
import { DASH_PAGE_LIST } from '../../registry/deviceMapperPresets';
import { hexToRgba } from '../../registry/themes';
import { WidgetRenderer } from '../WidgetRenderer';

interface CompanionDduViewProps {
  port: number;
}

export const CompanionDduView: React.FC<CompanionDduViewProps> = ({ port }) => {
  const { telemetry, inputHistory, wsConnected, remoteConfig, mapperState, sendWsMessage } =
    useTelemetry({
      port,
      maxFps: 60,
      trackInputs: false,
    });
  const { config } = useAppConfig(remoteConfig);
  const [feedback, setFeedback] = useState<string>('');
  const [wakeLocked, setWakeLocked] = useState(false);

  // Keep mobile screen awake when supported
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    const reqWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          sentinel = await nav.wakeLock.request('screen');
          setWakeLocked(true);
        }
      } catch {
        setWakeLocked(false);
      }
    };
    void reqWakeLock();
    return () => {
      void sentinel?.release();
    };
  }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 2200);
  };

  const triggerAction = (action: string, payload?: unknown, label?: string) => {
    const ok = sendWsMessage({ type: 'action', action, payload });
    flash(ok ? label ?? 'Commande envoyée' : 'Hors ligne');
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const dashCfg = config.widgets['race-dashboard'];
  const activeDashPage = String(dashCfg.settings.dashPage ?? mapperState?.activeDashPage ?? 'race');

  return (
    <div className="w-screen h-screen bg-[#050608] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Slim Status Header */}
      <div className="h-9 px-3 bg-[#0c0e13] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-[11px] font-black tracking-wider uppercase text-white truncate">
            ApexOverlay DDU
          </span>
          {telemetry && (
            <span className="text-[10px] font-mono text-slate-400 truncate hidden sm:inline">
              · {telemetry.session.trackName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mapperState?.enabled && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-black tracking-wide"
              style={{
                backgroundColor: hexToRgba(mapperState.activeProfileColor || '#ef4444', 0.2),
                border: `1px solid ${hexToRgba(mapperState.activeProfileColor || '#ef4444', 0.5)}`,
                color: mapperState.activeProfileColor || '#ef4444',
              }}
            >
              P{mapperState.activeProfilePosition} · {mapperState.activeProfileShort}
            </span>
          )}
          {feedback && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold">
              {feedback}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono ${
              wsConnected
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {wsConnected ? 'LIVE' : 'OFFLINE'}
          </span>
          {wakeLocked && (
            <span className="text-[9px] font-mono text-cyan-300 hidden md:inline">WAKE</span>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1 rounded bg-white/[0.06] hover:bg-white/15 text-slate-300"
            title="Plein écran"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Full-Screen DDU Viewport */}
      <div className="flex-1 min-h-0 p-2 flex items-center justify-center">
        {telemetry ? (
          <div className="w-full h-full max-w-[1040px]">
            <WidgetRenderer
              widgetId="race-dashboard"
              telemetry={telemetry}
              inputHistory={inputHistory}
              config={config}
              widgetConfig={{
                ...dashCfg,
                opacity: 1,
                headerMode: 'hide',
              }}
              mapperState={mapperState}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <Radio className="w-6 h-6 animate-pulse text-cyan-400" />
            <div className="text-xs font-mono">Connexion au PC ApexOverlay (port {port})...</div>
          </div>
        )}
      </div>

      {/* Touch Dash Page Switcher */}
      <div className="px-2.5 pt-1.5 pb-1 bg-[#0a0c10] border-t border-white/10 grid grid-cols-6 gap-1 shrink-0">
        {DASH_PAGE_LIST.map((pg) => {
          const isActive = activeDashPage === pg.id;
          return (
            <button
              key={pg.id}
              type="button"
              onClick={() => triggerAction('mapper_dash_page', { page: pg.id }, `Dash : ${pg.label}`)}
              className="py-1 rounded text-[10px] font-black tracking-wider border transition-colors"
              style={{
                backgroundColor: isActive ? hexToRgba(pg.color, 0.24) : 'rgba(255,255,255,0.04)',
                borderColor: isActive ? hexToRgba(pg.color, 0.7) : 'rgba(255,255,255,0.08)',
                color: isActive ? pg.color : '#94a3b8',
              }}
            >
              {pg.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Touch Quick-Action Pit & MFM Control Bar */}
      <div className="px-2.5 py-2 bg-[#0c0e13] border-t border-white/10 grid grid-cols-3 sm:grid-cols-6 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => triggerAction('dash_module', { side: 'left' }, 'Page MFM gauche')}
          className="py-2 px-2 rounded-lg bg-white/[0.06] active:bg-cyan-500/30 border border-white/10 text-[11px] font-bold text-slate-100 flex items-center justify-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-cyan-400" />
          MFM G
        </button>

        <button
          type="button"
          onClick={() => triggerAction('dash_module', { side: 'right' }, 'Page MFM droite')}
          className="py-2 px-2 rounded-lg bg-white/[0.06] active:bg-cyan-500/30 border border-white/10 text-[11px] font-bold text-slate-100 flex items-center justify-center gap-1"
        >
          MFM D
          <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
        </button>

        <button
          type="button"
          onClick={() => triggerAction('auto_fuel', undefined, 'Auto-Fuel envoyé !')}
          className="py-2 px-2 rounded-lg bg-emerald-500/20 active:bg-emerald-500/40 border border-emerald-400/45 text-[11px] font-black text-emerald-300 flex items-center justify-center gap-1"
        >
          <Fuel className="w-3.5 h-3.5" />
          AUTO-FUEL
        </button>

        <button
          type="button"
          onClick={() => triggerAction('pit', { action: 'tyres_all' }, '4 Pneus cochés')}
          className="py-2 px-2 rounded-lg bg-amber-500/15 active:bg-amber-500/35 border border-amber-400/35 text-[11px] font-bold text-amber-300 flex items-center justify-center gap-1"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          4 PNEUS
        </button>

        <button
          type="button"
          onClick={() => triggerAction('pit', { action: 'clear_tyres' }, 'Pneus décochés')}
          className="py-2 px-2 rounded-lg bg-white/[0.06] active:bg-rose-500/30 border border-white/10 text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1"
        >
          <Wrench className="w-3.5 h-3.5 text-slate-400" />
          NO TYRES
        </button>

        <button
          type="button"
          onClick={() => triggerAction('pit', { action: 'windshield' }, 'Tearoff coché')}
          className="py-2 px-2 rounded-lg bg-sky-500/15 active:bg-sky-500/35 border border-sky-400/35 text-[11px] font-bold text-sky-300 flex items-center justify-center gap-1"
        >
          <Droplets className="w-3.5 h-3.5" />
          TEAROFF
        </button>
      </div>
    </div>
  );
};

export default CompanionDduView;
