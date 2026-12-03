export interface EnduranceDriver {
  id: string;
  name: string;
  shortName: string;
  iRating: number;
  color: string;
  avgLapSec: number;
  fuelPerLapL: number;
}

export interface EnduranceStint {
  index: number;
  driverId: string;
  startRaceSec: number;
  endRaceSec: number;
  laps: number;
  fuelL: number;
  changeTyres: boolean;
  pitDurationSec: number;
  completed?: boolean;
}

export interface EndurancePlan {
  eventName: string;
  trackName: string;
  carName: string;
  raceDurationHours: number;
  tankCapacityL: number;
  pitStopFuelOnlySec: number;
  pitStopWithTyresSec: number;
  tyreStintRatio: number; // change tyres every N stints (1 = every stint, 2 = double-stint)
  drivers: EnduranceDriver[];
  stints: EnduranceStint[];
  activeStintIndex: number;
  activeDriverStartedAtMs: number | null;
  discordWebhookUrl: string;
  autoDiscordOnPit: boolean;
}
