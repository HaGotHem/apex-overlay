import React from 'react';
import { Cloud, Droplets, Gauge, Thermometer } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import { formatTemp } from '../../utils/format';
import type { WidgetProps } from '../types';

export const TrackConditionsWidget: React.FC<WidgetProps> = ({
  telemetry,
  config,
  widgetConfig,
}) => {
  const w = telemetry.weather;
  const units = config.settings.units;
  const s = widgetConfig.settings;
  const showHumidity = s.showHumidity !== false;
  const showTrackUsage = s.showTrackUsage !== false;
  const showSkies = s.showSkies !== false;
  const showPrecipitation = s.showPrecipitation !== false;

  return (
    <OverlayCard
      title="Track Conditions"
      badge={
        <span className="text-[10px] font-mono text-sky-300 font-semibold">{w.trackWetness}</span>
      }
    >
      <div className="h-full grid grid-cols-2 gap-2 tabular-nums">
        <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2 flex items-center gap-2">
          <Thermometer className="w-4 h-4 text-amber-400 shrink-0" />
          <div>
            <div className="text-[9px] uppercase text-slate-400">Piste / Air</div>
            <div className="font-mono text-xs font-bold text-white">
              {formatTemp(w.trackTempC, units)}{' '}
              <span className="text-slate-400">/ {formatTemp(w.airTempC, units)}</span>
            </div>
          </div>
        </div>

        {(showPrecipitation || showHumidity) && (
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2 flex items-center gap-2">
            <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <div className="text-[9px] uppercase text-slate-400">
                {showPrecipitation && showHumidity
                  ? 'Pluie / Hum.'
                  : showPrecipitation
                  ? 'Pluie'
                  : 'Humidité'}
              </div>
              <div className="font-mono text-xs font-bold text-white">
                {showPrecipitation && `${w.precipitationPct}%`}
                {showPrecipitation && showHumidity && <span className="text-slate-400"> / </span>}
                {showHumidity && <span className="text-slate-300">{w.humidityPct}%</span>}
              </div>
            </div>
          </div>
        )}

        {showTrackUsage && (
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-[9px] uppercase text-slate-400">Gomme / Grip</div>
              <div className="font-mono text-xs font-bold text-emerald-300">{w.trackUsagePct}%</div>
            </div>
          </div>
        )}

        {showSkies && (
          <div className="rounded-lg bg-white/[0.04] border border-white/5 p-2 flex items-center gap-2">
            <Cloud className="w-4 h-4 text-slate-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] uppercase text-slate-400">Ciel</div>
              <div className="text-xs font-semibold text-white truncate">{w.skies}</div>
            </div>
          </div>
        )}
      </div>
    </OverlayCard>
  );
};
