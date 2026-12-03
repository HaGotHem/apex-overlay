import React, { Suspense, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { OverlayWindowShell } from './components/OverlayWindowShell';
import { WIDGET_MAP } from './registry/widgets';
import type { WidgetId } from './types/overlay';
import './index.css';

// Lazy-load heavy views so individual overlay windows stay tiny & instantaneous
const ControlPanel = React.lazy(() =>
  import('./components/ControlPanel').then((m) => ({ default: m.ControlPanel }))
);
const CompositeOverlayShell = React.lazy(() => import('./components/CompositeOverlayShell'));
const CompanionDduView = React.lazy(() => import('./components/companion/CompanionDduView'));
const EnduranceLiveView = React.lazy(() => import('./components/endurance/EnduranceLiveView'));

type AppRoute =
  | { kind: 'control' }
  | { kind: 'overlay'; widgetId: WidgetId; port: number; isObsMode: boolean }
  | { kind: 'composite'; port: number }
  | { kind: 'ddu'; port: number }
  | { kind: 'endurance-live'; port: number };

function parsePort(search: string | undefined): number {
  const params = new URLSearchParams(search ?? '');
  const p = Number(params.get('port'));
  if (Number.isFinite(p) && p > 0) return p;
  if (typeof window !== 'undefined' && window.location.port) {
    const locPort = Number(window.location.port);
    if (Number.isFinite(locPort) && locPort > 0 && locPort !== 5178) return locPort;
  }
  return 19850;
}

function parseRoute(): AppRoute {
  const hash = window.location.hash || '';

  const overlayMatch = hash.match(/^#\/overlay\/([^?]+)(?:\?(.*))?$/);
  if (overlayMatch) {
    const rawId = overlayMatch[1] as WidgetId;
    const params = new URLSearchParams(overlayMatch[2] ?? '');
    const port = parsePort(overlayMatch[2]);
    const isObsMode = params.get('obs') === '1';
    if (WIDGET_MAP[rawId]) {
      return { kind: 'overlay', widgetId: rawId, port, isObsMode };
    }
  }

  const compositeMatch = hash.match(/^#\/composite(?:\?(.*))?$/);
  if (compositeMatch) {
    return { kind: 'composite', port: parsePort(compositeMatch[1]) };
  }

  const dduMatch = hash.match(/^#\/ddu(?:\?(.*))?$/);
  if (dduMatch) {
    return { kind: 'ddu', port: parsePort(dduMatch[1]) };
  }

  const enduranceMatch = hash.match(/^#\/endurance-live(?:\?(.*))?$/);
  if (enduranceMatch) {
    return { kind: 'endurance-live', port: parsePort(enduranceMatch[1]) };
  }

  return { kind: 'control' };
}

const LoadingFallback: React.FC<{ transparent?: boolean }> = ({ transparent }) => (
  <div
    className={`w-screen h-screen flex items-center justify-center text-xs font-mono ${
      transparent ? 'bg-transparent text-transparent' : 'bg-[#090a0d] text-slate-400'
    }`}
  >
    Chargement ApexOverlay...
  </div>
);

const RootRouter: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(parseRoute);

  useEffect(() => {
    const isTransparent = route.kind === 'overlay' || route.kind === 'composite';
    document.body.className = isTransparent ? 'overlay-mode' : 'app-mode';
  }, [route.kind]);

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (route.kind === 'overlay') {
    return (
      <OverlayWindowShell
        widgetId={route.widgetId}
        port={route.port}
        isObsMode={route.isObsMode}
      />
    );
  }

  if (route.kind === 'composite') {
    return (
      <Suspense fallback={<LoadingFallback transparent />}>
        <CompositeOverlayShell port={route.port} />
      </Suspense>
    );
  }

  if (route.kind === 'ddu') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <CompanionDduView port={route.port} />
      </Suspense>
    );
  }

  if (route.kind === 'endurance-live') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <EnduranceLiveView port={route.port} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<LoadingFallback />}>
      <ControlPanel />
    </Suspense>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
