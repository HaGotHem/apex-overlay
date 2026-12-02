import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { ControlPanel } from './components/ControlPanel';
import { OverlayWindowShell } from './components/OverlayWindowShell';
import { WIDGET_MAP } from './registry/widgets';
import type { WidgetId } from './types/overlay';
import './index.css';

function parseRoute():
  | { kind: 'control' }
  | { kind: 'overlay'; widgetId: WidgetId; port: number; isObsMode: boolean } {
  const hash = window.location.hash || '';
  const match = hash.match(/^#\/overlay\/([^?]+)(?:\?(.*))?$/);
  if (match) {
    const rawId = match[1] as WidgetId;
    const params = new URLSearchParams(match[2] ?? '');
    const port = Number(params.get('port') ?? 19850) || 19850;
    const isObsMode = params.get('obs') === '1';
    if (WIDGET_MAP[rawId]) {
      return { kind: 'overlay', widgetId: rawId, port, isObsMode };
    }
  }
  return { kind: 'control' };
}

const RootRouter: React.FC = () => {
  const [route, setRoute] = useState(parseRoute);

  useEffect(() => {
    document.body.className = route.kind === 'overlay' ? 'overlay-mode' : 'app-mode';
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
  return <ControlPanel />;
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
