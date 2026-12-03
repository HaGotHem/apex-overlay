import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Layers, Smartphone, Wifi } from 'lucide-react';
import { generateQrMatrix } from '../../utils/qrCode';

interface CompanionTabProps {
  serverPort: number;
  lanCompanionEnabled: boolean;
  onToggleLan: (enabled: boolean) => void;
}

export const CompanionTab: React.FC<CompanionTabProps> = ({
  serverPort,
  lanCompanionEnabled,
  onToggleLan,
}) => {
  const [lanIps, setLanIps] = useState<string[]>(['127.0.0.1']);
  const [selectedIp, setSelectedIp] = useState<string>('127.0.0.1');
  const [clientCount, setClientCount] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string>('');

  useEffect(() => {
    const load = () => {
      window.apexAPI?.getNetworkInfo().then((info) => {
        if (!info) return;
        setLanIps(info.lanIps);
        setSelectedIp((cur) => (info.lanIps.includes(cur) ? cur : info.lanIps[0] ?? '127.0.0.1'));
        setClientCount(info.clientCount);
      });
    };
    load();
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, []);

  const dduUrl = `http://${selectedIp}:${serverPort}/ddu`;
  const compositeObsUrl = `http://127.0.0.1:${serverPort}/composite`;
  const qrMatrix = useMemo(() => generateQrMatrix(dduUrl), [dduUrl]);

  const copy = (key: string, text: string) => {
    if (window.apexAPI) window.apexAPI.copyText(text);
    else navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Smartphone / Tablet Wi-Fi DDU */}
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5" />
            Companion DDU Wi-Fi (Mobile / Tablette)
          </div>
          <span className="text-[10px] font-mono text-emerald-300 flex items-center gap-1">
            <Wifi className="w-3 h-3" /> {clientCount} client{clientCount > 1 ? 's' : ''}
          </span>
        </div>

        <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
          <span>Autoriser l’accès réseau local (Wi-Fi LAN)</span>
          <input
            type="checkbox"
            checked={lanCompanionEnabled}
            onChange={(e) => onToggleLan(e.target.checked)}
            className="accent-cyan-400"
          />
        </label>

        {lanIps.length > 1 && (
          <select
            value={selectedIp}
            onChange={(e) => setSelectedIp(e.target.value)}
            className="w-full px-2 py-1 rounded bg-black/50 border border-white/10 text-xs font-mono text-white"
          >
            {lanIps.map((ip) => (
              <option key={ip} value={ip} className="bg-[#0b0e14]">
                Interface LAN : {ip}
              </option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-white shrink-0 shadow">
            <svg
              width={116}
              height={116}
              viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
              shapeRendering="crispEdges"
            >
              {qrMatrix.map((row, r) =>
                row.map((dark, c) =>
                  dark ? (
                    <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#090a0d" />
                  ) : null
                )
              )}
            </svg>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[10.5px] text-slate-400 leading-snug">
              Scannez ce QR code depuis un smartphone ou iPad sur le même Wi-Fi pour afficher le Race
              Dashboard OLED + boutons tactiles Pit &amp; Auto-Fuel.
            </p>
            <div className="font-mono text-[10px] text-cyan-300 bg-black/50 border border-white/10 rounded px-2 py-1 truncate">
              {dduUrl}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => copy('ddu', dduUrl)}
                className="flex-1 py-1 px-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold flex items-center justify-center gap-1"
              >
                {copiedKey === 'ddu' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedKey === 'ddu' ? 'Copié' : 'Copier URL'}
              </button>
              <button
                type="button"
                onClick={() => window.apexAPI?.openExternal(dduUrl)}
                className="p-1.5 rounded bg-white/[0.06] hover:bg-white/15 border border-white/10 text-slate-200"
                title="Ouvrir dans le navigateur"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Single Composite OBS Browser Source */}
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          OBS Browser Source Composite (1 seule source)
        </div>
        <p className="text-[10.5px] text-slate-400 leading-snug">
          Ajoutez une unique source Navigateur dans OBS (1920×1080) qui affiche automatiquement tous
          vos widgets actifs à leur position exacte.
        </p>
        <div className="font-mono text-[10px] text-amber-200 bg-black/50 border border-white/10 rounded px-2 py-1.5 truncate">
          {compositeObsUrl}
        </div>
        <button
          type="button"
          onClick={() => copy('obs', compositeObsUrl)}
          className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
        >
          {copiedKey === 'obs' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedKey === 'obs' ? 'URL OBS Composite copiée !' : 'Copier l’URL OBS Composite'}
        </button>
      </div>
    </div>
  );
};
