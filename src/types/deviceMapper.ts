export type DashPageId =
  | 'race'
  | 'qualify'
  | 'tyres'
  | 'fuel'
  | 'electronics'
  | 'engine';

export interface PhysicalInputRef {
  /** Stable HID or Gamepad identifier (e.g. "hid:346e:0012#..." or pad.id) */
  deviceId: string;
  deviceName: string;
  /** Canonical input key: "btn_1".."btn_128", "hat_up", "hat_right", "hat_down", "hat_left" */
  inputKey: string;
  /** Human-readable badge (e.g. "GS V2P · B23") */
  label: string;
}

export type WheelControlKind =
  | 'encoder_up'
  | 'encoder_down'
  | 'button'
  | 'joystick'
  | 'paddle';

export interface WheelControlSlot {
  id: string;
  name: string;
  shortName: string;
  group: 'thumb_left' | 'thumb_right' | 'buttons_left' | 'buttons_right' | 'joysticks' | 'paddles';
  kind: WheelControlKind;
  /** Optional visual coordinate (%) over the Moza GS V2P wheel render */
  xPct?: number;
  yPct?: number;
  input: PhysicalInputRef | null;
}

export type MfmModuleChoice = 'cycle' | 'timing' | 'fuel' | 'tyres' | 'relative' | 'engine';
export type IracingPitAction =
  | 'auto_fuel'
  | 'tyres_all'
  | 'clear_tyres'
  | 'windshield'
  | 'fast_repair'
  | 'clear';

export type MapperOutputAction =
  | {
      kind: 'keyboard';
      keys: string[]; // canonical codes e.g. ["Control", "Alt", "Numpad1"]
      mode: 'pulse' | 'hold';
      durationMs?: number; // default 45
      repeat?: number; // 1..5
    }
  | {
      kind: 'vjoy';
      device: number; // 1..16
      button: number; // 1..128
      mode: 'pulse' | 'hold';
      durationMs?: number;
    }
  | {
      kind: 'dash_page';
      page: DashPageId;
    }
  | {
      kind: 'dash_page_step';
      direction: 'next' | 'prev';
    }
  | {
      kind: 'dash_mfm';
      side: 'left' | 'right';
      module: MfmModuleChoice;
    }
  | {
      kind: 'layout_profile';
      profileId: string;
    }
  | {
      kind: 'dash_url';
      url: string;
    }
  | {
      kind: 'iracing_pit';
      pitAction: IracingPitAction;
    }
  | {
      kind: 'overlay_cmd';
      cmd: 'toggle_lock' | 'toggle_visibility';
    }
  | {
      kind: 'wheel_profile_step';
      direction: 'next' | 'prev';
    };

export interface ControlMappingRule {
  id: string;
  label: string;
  shortLabel: string;
  category?: string;
  /** References a calibrated WheelControlSlot.id (e.g. "left_thumb_up") */
  controlSlotId?: string;
  /** Optional direct raw input override if not using a named WheelControlSlot */
  rawInput?: PhysicalInputRef | null;
  action: MapperOutputAction;
  enabled: boolean;
}

export interface WheelProfile {
  id: string;
  position: number; // 1..12
  name: string;
  shortName: string;
  color: string;
  description?: string;
  /** Physical input when the Moza rotary is in Band/Knob absolute position mode */
  selectorInput: PhysicalInputRef | null;
  /** Optional Race Dashboard page auto-activated when selecting this wheel profile */
  linkedDashPage?: DashPageId | '';
  /** Optional ApexOverlay layout profile auto-activated with this wheel profile */
  linkedLayoutProfileId?: string;
  mappings: ControlMappingRule[];
}

export type DashRotaryTarget =
  | { kind: 'dash_page'; page: DashPageId }
  | { kind: 'layout_profile'; profileId: string }
  | { kind: 'dash_mfm'; side: 'left' | 'right'; module: MfmModuleChoice }
  | { kind: 'dash_url'; url: string };

export interface DashRotarySlot {
  id: string;
  position: number; // 1..12
  name: string;
  shortName: string;
  color: string;
  selectorInput: PhysicalInputRef | null;
  target: DashRotaryTarget;
}

export type RotaryHardwareMode = 'positions' | 'encoder' | 'both';

export interface ProfileRotaryConfig {
  enabled: boolean;
  /** Visual rotary ID on the Moza GS V2P diagram ("rotary_tc", "rotary_ebrake", etc.) */
  visualKnobId: string;
  hardwareMode: RotaryHardwareMode;
  prevInput: PhysicalInputRef | null;
  nextInput: PhysicalInputRef | null;
  wrapAround: boolean;
  /** Settle debounce (ms) for fast switching across intermediate rotary detents */
  debounceMs: number;
}

export interface DashRotaryConfig {
  enabled: boolean;
  visualKnobId: string;
  hardwareMode: RotaryHardwareMode;
  prevInput: PhysicalInputRef | null;
  nextInput: PhysicalInputRef | null;
  wrapAround: boolean;
  debounceMs: number;
  slots: DashRotarySlot[];
}

export interface DeviceMapperConfig {
  version: 1;
  enabled: boolean;
  wheelPreset: 'moza-gs-v2p' | 'generic';
  activeProfileId: string;
  activeDashSlotId: string;
  activeDashPage: DashPageId;
  controlSlots: WheelControlSlot[];
  profileRotary: ProfileRotaryConfig;
  profiles: WheelProfile[];
  dashRotary: DashRotaryConfig;
  /** Mappings always active regardless of the current Wheel Profile */
  globalMappings: ControlMappingRule[];
}

export interface HidDeviceInfo {
  deviceId: string;
  name: string;
  vendorId: number;
  productId: number;
  numButtons: number;
  hasHat: boolean;
  isMoza: boolean;
}

export interface MapperTriggerEvent {
  id: string;
  timestamp: number;
  kind: 'profile_change' | 'dash_change' | 'action' | 'raw_input' | 'learn';
  title: string;
  detail: string;
  color: string;
}

export interface ActiveControlSummary {
  controlSlotId: string;
  slotName: string;
  slotShort: string;
  ruleLabel: string;
  shortLabel: string;
  actionSummary: string;
}

export interface DeviceMapperRuntimeState {
  enabled: boolean;
  bridgeReady: boolean;
  rawInputOk: boolean;
  vjoyAvailable: boolean;
  vjoyDevices: number[];
  devices: HidDeviceInfo[];
  activeProfileId: string;
  activeProfilePosition: number;
  activeProfileName: string;
  activeProfileShort: string;
  activeProfileColor: string;
  activeDashSlotId: string;
  activeDashPage: DashPageId;
  activeDashName: string;
  activeProfileSummary: ActiveControlSummary[];
  /** Currently held physical inputs formatted as `${deviceId}::${inputKey}` */
  pressedInputs: string[];
  lastProfileChangeAt: number;
  lastDashChangeAt: number;
  lastActionAt: number;
  lastEvent: MapperTriggerEvent | null;
  recentEvents: MapperTriggerEvent[];
  learningTarget: string | null;
}

export type LearnTargetDescriptor =
  | { kind: 'control_slot'; slotId: string }
  | { kind: 'profile_selector'; profileId: string }
  | { kind: 'profile_encoder'; direction: 'prev' | 'next' }
  | { kind: 'dash_selector'; slotId: string }
  | { kind: 'dash_encoder'; direction: 'prev' | 'next' }
  | { kind: 'rule_raw'; scope: 'profile' | 'global'; profileId?: string; ruleId: string };
