import React from 'react';
import { Globe } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

export const BrowserSourceWidget: React.FC<WidgetProps> = ({ config, widgetConfig }) => {
  const url = config.settings.browserSourceUrl.trim();
  const showBorder = widgetConfig.settings.showBorder !== false;
  const obsBase = `http://127.0.0.1:${config.settings.serverPort}/#/overlay/standings?obs=1`;

  if (!showBorder && url) {
    return (
      <iframe
        src={url}
        title="Custom Browser Source"
        className="w-full h-full border-0 bg-transparent"
        sandbox="allow-scripts allow-same-origin"
      />
    );
  }

  return (
    <OverlayCard
      title="Browser Source"
      noPadding={Boolean(url)}
      badge={
        <span className="text-[10px] font-mono text-cyan-300">
          :{config.settings.serverPort}
        </span>
      }
    >
      {url ? (
        <iframe
          src={url}
          title="Custom Browser Source"
          className="w-full h-full border-0 bg-transparent"
          sandbox="allow-scripts allow-same-origin"
        />
      ) : (
        <div className="h-full flex flex-col items-center justify-center text-center gap-2 p-3">
          <Globe className="w-7 h-7 text-cyan-400 opacity-80" />
          <div className="text-xs font-semibold text-slate-200">
            Serveur OBS Browser Source actif
          </div>
          <div className="text-[10px] text-slate-400 max-w-[300px]">
            Ajoutez une URL dans les paramètres du widget pour afficher une page web ici, ou utilisez nos URLs locales dans OBS :
          </div>
          <code className="text-[10px] font-mono bg-black/50 border border-white/10 px-2 py-1 rounded text-cyan-300 break-all">
            {obsBase}
          </code>
        </div>
      )}
    </OverlayCard>
  );
};
