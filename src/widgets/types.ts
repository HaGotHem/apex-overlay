import type { DeviceMapperRuntimeState } from '../types/deviceMapper';
import type { AppConfig, WidgetInstanceConfig } from '../types/overlay';
import type { InputSample, TelemetryState } from '../types/telemetry';

export interface WidgetProps {
  telemetry: TelemetryState;
  inputHistory: InputSample[];
  config: AppConfig;
  widgetConfig: WidgetInstanceConfig;
  mapperState?: DeviceMapperRuntimeState | null;
}
