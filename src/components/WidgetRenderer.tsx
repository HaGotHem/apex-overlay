import React from 'react';
import type { WidgetId } from '../types/overlay';
import type { WidgetProps } from '../widgets/types';

// Essentiels
import { StandingsWidget } from '../widgets/essentials/StandingsWidget';
import { RelativeWidget } from '../widgets/essentials/RelativeWidget';
import { FuelCalculatorWidget } from '../widgets/essentials/FuelCalculatorWidget';
import { PedalsWidget } from '../widgets/essentials/PedalsWidget';
import { InputsGraphWidget } from '../widgets/essentials/InputsGraphWidget';
import { TrackMapWidget } from '../widgets/essentials/TrackMapWidget';
import { WindWidget } from '../widgets/essentials/WindWidget';

// Chronos
import { TimingTowerWidget } from '../widgets/timing/TimingTowerWidget';
import { StandingsTickerWidget } from '../widgets/timing/StandingsTickerWidget';
import { BattleWidget } from '../widgets/timing/BattleWidget';
import { SessionClockWidget } from '../widgets/timing/SessionClockWidget';

// Stratégie et stands
import { PitLightsWidget } from '../widgets/strategy/PitLightsWidget';
import { PitWindowWidget } from '../widgets/strategy/PitWindowWidget';
import { PitStallAssistWidget } from '../widgets/strategy/PitStallAssistWidget';
import { TyresWidget } from '../widgets/strategy/TyresWidget';
import { TrackConditionsWidget } from '../widgets/strategy/TrackConditionsWidget';

// Pilotage
import { SpeedGearRpmWidget } from '../widgets/driving/SpeedGearRpmWidget';
import { RaceDashboardWidget } from '../widgets/driving/RaceDashboardWidget';
import { DeltaWidget } from '../widgets/driving/DeltaWidget';
import { FrictionCircleWidget } from '../widgets/driving/FrictionCircleWidget';
import { BoostBatteryWidget } from '../widgets/driving/BoostBatteryWidget';
import { DamageWidget } from '../widgets/driving/DamageWidget';
import { RaceCardWidget } from '../widgets/driving/RaceCardWidget';
import { CustomReadoutWidget } from '../widgets/driving/CustomReadoutWidget';

// Environnement
import { RadarWidget } from '../widgets/environment/RadarWidget';
import { SideBarsWidget } from '../widgets/environment/SideBarsWidget';
import { CarAlongsideWidget } from '../widgets/environment/CarAlongsideWidget';
import { ZoomMapWidget } from '../widgets/environment/ZoomMapWidget';
import { LapStripWidget } from '../widgets/environment/LapStripWidget';
import { FlagsWidget } from '../widgets/environment/FlagsWidget';
import { MarshalPanelWidget } from '../widgets/environment/MarshalPanelWidget';
import { TrafficWarningWidget } from '../widgets/environment/TrafficWarningWidget';

// Analyse des tours
import { LapHistoryWidget } from '../widgets/analysis/LapHistoryWidget';
import { LapTrendWidget } from '../widgets/analysis/LapTrendWidget';
import { ConsistencyWidget } from '../widgets/analysis/ConsistencyWidget';

// Autres
import { BrowserSourceWidget } from '../widgets/other/BrowserSourceWidget';
import { TwitchChatWidget } from '../widgets/other/TwitchChatWidget';
import { StreamCountersWidget } from '../widgets/other/StreamCountersWidget';
import { GarageCoverWidget } from '../widgets/other/GarageCoverWidget';

const WIDGET_COMPONENTS: Record<WidgetId, React.FC<WidgetProps>> = {
  standings: StandingsWidget,
  relative: RelativeWidget,
  'fuel-calculator': FuelCalculatorWidget,
  pedals: PedalsWidget,
  'inputs-graph': InputsGraphWidget,
  'track-map': TrackMapWidget,
  wind: WindWidget,

  'timing-tower': TimingTowerWidget,
  'standings-ticker': StandingsTickerWidget,
  battle: BattleWidget,
  'session-clock': SessionClockWidget,

  'pit-lights': PitLightsWidget,
  'pit-window': PitWindowWidget,
  'pit-stall-assist': PitStallAssistWidget,
  tyres: TyresWidget,
  'track-conditions': TrackConditionsWidget,

  'speed-gear-rpm': SpeedGearRpmWidget,
  'race-dashboard': RaceDashboardWidget,
  delta: DeltaWidget,
  'friction-circle': FrictionCircleWidget,
  'boost-battery': BoostBatteryWidget,
  damage: DamageWidget,
  'race-card': RaceCardWidget,
  'custom-readout': CustomReadoutWidget,

  radar: RadarWidget,
  'side-bars': SideBarsWidget,
  'car-alongside': CarAlongsideWidget,
  'zoom-map': ZoomMapWidget,
  'lap-strip': LapStripWidget,
  flags: FlagsWidget,
  'marshal-panel': MarshalPanelWidget,
  'traffic-warning': TrafficWarningWidget,

  'lap-history': LapHistoryWidget,
  'lap-trend': LapTrendWidget,
  consistency: ConsistencyWidget,

  'browser-source': BrowserSourceWidget,
  'twitch-chat': TwitchChatWidget,
  'stream-counters': StreamCountersWidget,
  'garage-cover': GarageCoverWidget,
};

interface WidgetRendererProps extends WidgetProps {
  widgetId: WidgetId;
}

export const WidgetRenderer: React.FC<WidgetRendererProps> = ({ widgetId, ...props }) => {
  const Component = WIDGET_COMPONENTS[widgetId];
  if (!Component) return null;
  return <Component {...props} />;
};
