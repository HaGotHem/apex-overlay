import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { app } from 'electron';
import {
  createDefaultGenericConfig,
  createDefaultMozaGsV2pConfig,
  DASH_PAGE_LIST,
  DASH_PAGE_MAP,
  formatActionSummary,
  formatDashTargetSummary,
  normalizeDeviceMapperConfig,
} from '../src/registry/deviceMapperPresets';
import type {
  ActiveControlSummary,
  ControlMappingRule,
  DashPageId,
  DashRotarySlot,
  DashRotaryTarget,
  DeviceMapperConfig,
  DeviceMapperRuntimeState,
  HidDeviceInfo,
  IracingPitAction,
  LearnTargetDescriptor,
  MapperOutputAction,
  MapperTriggerEvent,
  MfmModuleChoice,
  PhysicalInputRef,
  WheelProfile,
} from '../src/types/deviceMapper';
import type { LayoutProfile } from '../src/types/overlay';

export interface DeviceMapperManagerCallbacks {
  getLayoutProfiles?: () => LayoutProfile[];
  onStateChanged: (state: DeviceMapperRuntimeState) => void;
  onLearnCapture: (target: LearnTargetDescriptor, input: PhysicalInputRef) => void;
  onApplyDashPage: (page: DashPageId) => void;
  onSetDashMfm: (side: 'left' | 'right', module: MfmModuleChoice) => void;
  onApplyLayoutProfile: (profileId: string) => void;
  onSetBrowserDashUrl: (url: string) => void;
  onPitAction: (action: IracingPitAction) => void;
  onOverlayCmd: (cmd: 'toggle_lock' | 'toggle_visibility') => void;
}

type BridgeEvent =
  | {
      type: 'ready';
      rawInputOk: boolean;
      vjoyAvailable: boolean;
      vjoyDevices: number[];
    }
  | { type: 'devices'; devices: HidDeviceInfo[] }
  | {
      type: 'initial_state';
      deviceId: string;
      deviceName: string;
      pressed: string[];
    }
  | {
      type: 'input';
      deviceId: string;
      deviceName: string;
      inputKey: string;
      pressed: boolean;
      ts: number;
    }
  | { type: 'output_ack'; cmd: string; ok: boolean; detail: string }
  | { type: 'pong'; ts: number };

function formatInputKeyShort(inputKey: string): string {
  if (inputKey.startsWith('btn_')) return `B${inputKey.slice(4)}`;
  if (inputKey === 'hat_up') return 'POV ▲';
  if (inputKey === 'hat_right') return 'POV ▶';
  if (inputKey === 'hat_down') return 'POV ▼';
  if (inputKey === 'hat_left') return 'POV ◀';
  return inputKey;
}

function shortDeviceName(name: string): string {
  const clean = name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  if (/moza/i.test(clean) && /gs/i.test(clean)) return 'Moza GS';
  return clean.slice(0, 16) || 'Volant';
}

function matchesPhysicalInput(
  ref: PhysicalInputRef | null | undefined,
  deviceId: string,
  inputKey: string
): boolean {
  if (!ref || !ref.inputKey) return false;
  if (ref.inputKey !== inputKey) return false;
  return !ref.deviceId || ref.deviceId === deviceId;
}

export class DeviceMapperManager {
  private filePath: string;
  private config: DeviceMapperConfig;
  private callbacks: DeviceMapperManagerCallbacks;

  private proc: ChildProcessWithoutNullStreams | null = null;
  private restartTimer: NodeJS.Timeout | null = null;
  private stopped = false;

  private bridgeReady = false;
  private rawInputOk = false;
  private vjoyAvailable = false;
  private vjoyDevices: number[] = [];
  private devices: HidDeviceInfo[] = [];

  private pressedInputs = new Set<string>();
  private heldMappings = new Map<string, MapperOutputAction>();
  private learningTarget: LearnTargetDescriptor | null = null;

  private profileDebounceTimer: NodeJS.Timeout | null = null;
  private dashDebounceTimer: NodeJS.Timeout | null = null;
  private delayedTestTimers = new Set<NodeJS.Timeout>();

  private lastProfileChangeAt = 0;
  private lastDashChangeAt = 0;
  private lastActionAt = 0;
  private lastEvent: MapperTriggerEvent | null = null;
  private recentEvents: MapperTriggerEvent[] = [];

  constructor(callbacks: DeviceMapperManagerCallbacks) {
    this.callbacks = callbacks;
    this.filePath = path.join(app.getPath('userData'), 'apex-device-mapper.json');
    this.config = this.load();
  }

  private resolveScriptPath(): string {
    if (app.isPackaged) {
      const resPath = path.join(process.resourcesPath, 'bridge', 'device_mapper_bridge.py');
      if (fs.existsSync(resPath)) return resPath;
    }
    return path.join(app.getAppPath(), 'bridge', 'device_mapper_bridge.py');
  }

  private load(): DeviceMapperConfig {
    try {
      if (!fs.existsSync(this.filePath)) {
        return createDefaultMozaGsV2pConfig();
      }
      const raw = JSON.parse(
        fs.readFileSync(this.filePath, 'utf-8')
      ) as Partial<DeviceMapperConfig>;
      return normalizeDeviceMapperConfig(raw);
    } catch {
      return createDefaultMozaGsV2pConfig();
    }
  }

  private saveToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DeviceMapper] Save failed:', err);
    }
  }

  public start(): void {
    this.stopped = false;
    this.spawnBridge('python');
  }

  private spawnBridge(cmd: string): void {
    if (this.stopped) return;
    const scriptPath = this.resolveScriptPath();
    if (!fs.existsSync(scriptPath)) {
      console.warn('[DeviceMapper] Bridge script not found:', scriptPath);
      return;
    }

    try {
      const child = spawn(cmd, ['-u', scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
      this.proc = child;

      const rl = readline.createInterface({ input: child.stdout });
      rl.on('line', (line) => {
        if (!line.trim()) return;
        try {
          const ev = JSON.parse(line) as BridgeEvent;
          this.handleBridgeEvent(ev);
        } catch {
          // ignore partial JSON line
        }
      });

      child.stderr.on('data', (chunk) => {
        const text = chunk.toString().trim();
        if (text) console.warn('[DeviceMapper stderr]', text);
      });

      child.on('error', () => {
        if (cmd === 'python') {
          this.spawnBridge('py');
        }
      });

      child.on('exit', () => {
        this.proc = null;
        this.bridgeReady = false;
        this.emitState();
        if (!this.stopped) {
          this.restartTimer = setTimeout(() => this.spawnBridge(cmd), 3500);
        }
      });
    } catch (err) {
      console.warn('[DeviceMapper] Failed to spawn bridge:', err);
    }
  }

  private sendBridgeCmd(payload: Record<string, unknown>): boolean {
    if (!this.proc || !this.proc.stdin || this.proc.stdin.destroyed) {
      return false;
    }
    try {
      this.proc.stdin.write(JSON.stringify(payload) + '\n');
      return true;
    } catch {
      return false;
    }
  }

  private releaseAllHeld(): void {
    if (this.heldMappings.size > 0) {
      for (const action of this.heldMappings.values()) {
        if (action.kind === 'vjoy') {
          this.sendBridgeCmd({
            cmd: 'vjoy_state',
            device: action.device,
            button: action.button,
            pressed: false,
          });
        }
      }
      this.heldMappings.clear();
    }
    this.sendBridgeCmd({ cmd: 'release_all' });
  }

  private pushEvent(
    kind: MapperTriggerEvent['kind'],
    title: string,
    detail: string,
    color: string
  ): void {
    const ev: MapperTriggerEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      kind,
      title,
      detail,
      color,
    };
    this.lastEvent = ev;
    this.recentEvents = [ev, ...this.recentEvents].slice(0, 24);
  }

  private handleBridgeEvent(ev: BridgeEvent): void {
    if (ev.type === 'ready') {
      this.bridgeReady = true;
      this.rawInputOk = ev.rawInputOk;
      this.vjoyAvailable = ev.vjoyAvailable;
      this.vjoyDevices = Array.isArray(ev.vjoyDevices) ? ev.vjoyDevices : [];
      this.emitState();
      return;
    }

    if (ev.type === 'devices') {
      this.devices = Array.isArray(ev.devices) ? ev.devices : [];
      this.emitState();
      return;
    }

    if (ev.type === 'initial_state') {
      for (const k of ev.pressed) {
        this.pressedInputs.add(`${ev.deviceId}::${k}`);
      }
      // Sync latching rotary positions silently on startup
      if (this.config.enabled) {
        let changed = false;
        if (
          this.config.profileRotary.enabled &&
          (this.config.profileRotary.hardwareMode === 'positions' ||
            this.config.profileRotary.hardwareMode === 'both')
        ) {
          for (const key of ev.pressed) {
            const matchProf = this.config.profiles.find((p) =>
              matchesPhysicalInput(p.selectorInput, ev.deviceId, key)
            );
            if (matchProf && matchProf.id !== this.config.activeProfileId) {
              this.config.activeProfileId = matchProf.id;
              this.lastProfileChangeAt = Date.now();
              changed = true;
              break;
            }
          }
        }
        if (
          this.config.dashRotary.enabled &&
          (this.config.dashRotary.hardwareMode === 'positions' ||
            this.config.dashRotary.hardwareMode === 'both')
        ) {
          for (const key of ev.pressed) {
            const matchDash = this.config.dashRotary.slots.find((s) =>
              matchesPhysicalInput(s.selectorInput, ev.deviceId, key)
            );
            if (matchDash && matchDash.id !== this.config.activeDashSlotId) {
              this.applyDashSlotInternal(matchDash, true);
              changed = true;
              break;
            }
          }
        }
        if (changed) {
          this.saveToDisk();
        }
      }
      this.emitState();
      return;
    }

    if (ev.type === 'input') {
      const compositeKey = `${ev.deviceId}::${ev.inputKey}`;
      if (ev.pressed) {
        this.pressedInputs.add(compositeKey);
      } else {
        this.pressedInputs.delete(compositeKey);
      }

      // Learning capture intercepts rising edge regardless of enabled state
      if (ev.pressed && this.learningTarget) {
        const target = this.learningTarget;
        this.learningTarget = null;
        const inputRef: PhysicalInputRef = {
          deviceId: ev.deviceId,
          deviceName: ev.deviceName,
          inputKey: ev.inputKey,
          label: `${shortDeviceName(ev.deviceName)} · ${formatInputKeyShort(ev.inputKey)}`,
        };
        this.pushEvent('learn', 'Entrée capturée', inputRef.label, '#facc15');
        this.callbacks.onLearnCapture(target, inputRef);
        this.emitState();
        return;
      }

      if (!this.config.enabled) {
        if (ev.pressed) {
          this.pushEvent(
            'raw_input',
            `${shortDeviceName(ev.deviceName)} ${formatInputKeyShort(ev.inputKey)}`,
            'Mapper en pause',
            '#64748b'
          );
        }
        this.emitState();
        return;
      }

      const handled = this.routePhysicalInput(ev.deviceId, ev.deviceName, ev.inputKey, ev.pressed);
      if (!handled && ev.pressed) {
        this.pushEvent(
          'raw_input',
          `${shortDeviceName(ev.deviceName)} · ${formatInputKeyShort(ev.inputKey)}`,
          'Entrée non assignée',
          '#475569'
        );
      }
      this.emitState();
    }
  }

  private routePhysicalInput(
    deviceId: string,
    deviceName: string,
    inputKey: string,
    pressed: boolean
  ): boolean {
    let handled = false;
    const compositeKey = `${deviceId}::${inputKey}`;

    // 1. Handle active HOLD release cleanly even if rotary profile shifted
    if (!pressed && this.heldMappings.has(compositeKey)) {
      const heldAction = this.heldMappings.get(compositeKey)!;
      this.heldMappings.delete(compositeKey);
      this.dispatchHoldRelease(heldAction);
      handled = true;
    }

    // 2. Profile Rotary (Rotary 1)
    const pr = this.config.profileRotary;
    if (pressed && pr.enabled) {
      if (pr.hardwareMode === 'positions' || pr.hardwareMode === 'both') {
        const matchedProfile = this.config.profiles.find((p) =>
          matchesPhysicalInput(p.selectorInput, deviceId, inputKey)
        );
        if (matchedProfile) {
          handled = true;
          this.scheduleProfileSelect(matchedProfile.id, pr.debounceMs);
        }
      }
      if (pr.hardwareMode === 'encoder' || pr.hardwareMode === 'both') {
        if (matchesPhysicalInput(pr.prevInput, deviceId, inputKey)) {
          handled = true;
          this.stepWheelProfile('prev');
        } else if (matchesPhysicalInput(pr.nextInput, deviceId, inputKey)) {
          handled = true;
          this.stepWheelProfile('next');
        }
      }
    }

    // 3. Dash Rotary (Rotary 2)
    const dr = this.config.dashRotary;
    if (pressed && dr.enabled) {
      if (dr.hardwareMode === 'positions' || dr.hardwareMode === 'both') {
        const matchedSlot = dr.slots.find((s) =>
          matchesPhysicalInput(s.selectorInput, deviceId, inputKey)
        );
        if (matchedSlot) {
          handled = true;
          this.scheduleDashSlotSelect(matchedSlot.id, dr.debounceMs);
        }
      }
      if (dr.hardwareMode === 'encoder' || dr.hardwareMode === 'both') {
        if (matchesPhysicalInput(dr.prevInput, deviceId, inputKey)) {
          handled = true;
          this.stepDashSlot('prev');
        } else if (matchesPhysicalInput(dr.nextInput, deviceId, inputKey)) {
          handled = true;
          this.stepDashSlot('next');
        }
      }
    }

    // 4. Active Profile Control Mappings + Global Mappings
    const activeProfile = this.getActiveProfile();
    const candidateRules: ControlMappingRule[] = [
      ...(activeProfile?.mappings ?? []),
      ...(this.config.globalMappings ?? []),
    ];

    for (const rule of candidateRules) {
      if (!rule.enabled) continue;
      if (!this.doesRuleMatchInput(rule, deviceId, inputKey)) continue;

      handled = true;
      const isHoldMode =
        (rule.action.kind === 'keyboard' || rule.action.kind === 'vjoy') &&
        rule.action.mode === 'hold';

      if (isHoldMode) {
        if (pressed) {
          this.heldMappings.set(compositeKey, rule.action);
          this.dispatchHoldPress(rule.action, rule.label);
        } else {
          this.heldMappings.delete(compositeKey);
          this.dispatchHoldRelease(rule.action);
        }
      } else if (pressed) {
        this.executeAction(rule.action, rule.label || `${shortDeviceName(deviceName)} ${formatInputKeyShort(inputKey)}`);
      }
    }

    return handled;
  }

  private doesRuleMatchInput(
    rule: ControlMappingRule,
    deviceId: string,
    inputKey: string
  ): boolean {
    if (rule.rawInput) {
      return matchesPhysicalInput(rule.rawInput, deviceId, inputKey);
    }
    if (rule.controlSlotId) {
      const slot = this.config.controlSlots.find((s) => s.id === rule.controlSlotId);
      return matchesPhysicalInput(slot?.input, deviceId, inputKey);
    }
    return false;
  }

  private scheduleProfileSelect(profileId: string, debounceMs: number): void {
    if (this.profileDebounceTimer) {
      clearTimeout(this.profileDebounceTimer);
      this.profileDebounceTimer = null;
    }
    const ms = Math.max(0, Math.min(400, Number(debounceMs) || 0));
    if (ms === 0) {
      this.setActiveProfile(profileId);
      return;
    }
    this.profileDebounceTimer = setTimeout(() => {
      this.profileDebounceTimer = null;
      this.setActiveProfile(profileId);
    }, ms);
  }

  private scheduleDashSlotSelect(slotId: string, debounceMs: number): void {
    if (this.dashDebounceTimer) {
      clearTimeout(this.dashDebounceTimer);
      this.dashDebounceTimer = null;
    }
    const ms = Math.max(0, Math.min(400, Number(debounceMs) || 0));
    if (ms === 0) {
      this.setActiveDashSlot(slotId);
      return;
    }
    this.dashDebounceTimer = setTimeout(() => {
      this.dashDebounceTimer = null;
      this.setActiveDashSlot(slotId);
    }, ms);
  }

  private dispatchHoldPress(action: MapperOutputAction, label: string): void {
    if (action.kind === 'keyboard') {
      this.sendBridgeCmd({ cmd: 'key_state', keys: action.keys, pressed: true });
    } else if (action.kind === 'vjoy') {
      this.sendBridgeCmd({
        cmd: 'vjoy_state',
        device: action.device,
        button: action.button,
        pressed: true,
      });
    }
    this.lastActionAt = Date.now();
    this.pushEvent(
      'action',
      label,
      formatActionSummary(action, this.callbacks.getLayoutProfiles?.()),
      this.getActiveProfile()?.color ?? '#38bdf8'
    );
  }

  private dispatchHoldRelease(action: MapperOutputAction): void {
    if (action.kind === 'keyboard') {
      this.sendBridgeCmd({ cmd: 'key_state', keys: action.keys, pressed: false });
    } else if (action.kind === 'vjoy') {
      this.sendBridgeCmd({
        cmd: 'vjoy_state',
        device: action.device,
        button: action.button,
        pressed: false,
      });
    }
  }

  private executeAction(action: MapperOutputAction, label: string): void {
    const profileColor = this.getActiveProfile()?.color ?? '#38bdf8';
    const summary = formatActionSummary(action, this.callbacks.getLayoutProfiles?.());

    switch (action.kind) {
      case 'keyboard': {
        this.sendBridgeCmd({
          cmd: 'key_pulse',
          keys: action.keys,
          durationMs: action.durationMs ?? 45,
          repeat: action.repeat ?? 1,
        });
        this.lastActionAt = Date.now();
        this.pushEvent('action', label, summary, profileColor);
        break;
      }
      case 'vjoy': {
        this.sendBridgeCmd({
          cmd: 'vjoy_pulse',
          device: action.device,
          button: action.button,
          durationMs: action.durationMs ?? 45,
        });
        this.lastActionAt = Date.now();
        this.pushEvent('action', label, summary, profileColor);
        break;
      }
      case 'dash_page': {
        this.setDashPage(action.page);
        break;
      }
      case 'dash_page_step': {
        this.stepDashPage(action.direction);
        break;
      }
      case 'dash_mfm': {
        this.callbacks.onSetDashMfm(action.side, action.module);
        this.lastActionAt = Date.now();
        this.pushEvent('dash_change', label, summary, '#a855f7');
        break;
      }
      case 'layout_profile': {
        this.callbacks.onApplyLayoutProfile(action.profileId);
        this.lastDashChangeAt = Date.now();
        this.pushEvent('dash_change', label, summary, '#22c55e');
        break;
      }
      case 'dash_url': {
        if (action.url.trim()) {
          this.callbacks.onSetBrowserDashUrl(action.url.trim());
          this.lastDashChangeAt = Date.now();
          this.pushEvent('dash_change', label, summary, '#06b6d4');
        }
        break;
      }
      case 'iracing_pit': {
        this.callbacks.onPitAction(action.pitAction);
        this.lastActionAt = Date.now();
        this.pushEvent('action', label, summary, '#22c55e');
        break;
      }
      case 'overlay_cmd': {
        this.callbacks.onOverlayCmd(action.cmd);
        this.lastActionAt = Date.now();
        this.pushEvent('action', label, summary, '#f59e0b');
        break;
      }
      case 'wheel_profile_step': {
        this.stepWheelProfile(action.direction);
        break;
      }
    }
  }

  private getActiveProfile(): WheelProfile | undefined {
    return (
      this.config.profiles.find((p) => p.id === this.config.activeProfileId) ??
      this.config.profiles[0]
    );
  }

  private stepWheelProfile(direction: 'next' | 'prev'): DeviceMapperRuntimeState {
    const list = this.config.profiles;
    if (list.length === 0) return this.getState();
    const curIdx = Math.max(
      0,
      list.findIndex((p) => p.id === this.config.activeProfileId)
    );
    const delta = direction === 'next' ? 1 : -1;
    let nextIdx = curIdx + delta;
    if (this.config.profileRotary.wrapAround) {
      nextIdx = (nextIdx + list.length) % list.length;
    } else {
      nextIdx = Math.max(0, Math.min(list.length - 1, nextIdx));
    }
    return this.setActiveProfile(list[nextIdx].id);
  }

  private stepDashSlot(direction: 'next' | 'prev'): DeviceMapperRuntimeState {
    const slots = this.config.dashRotary.slots;
    if (slots.length === 0) return this.getState();
    const curIdx = Math.max(
      0,
      slots.findIndex((s) => s.id === this.config.activeDashSlotId)
    );
    const delta = direction === 'next' ? 1 : -1;
    let nextIdx = curIdx + delta;
    if (this.config.dashRotary.wrapAround) {
      nextIdx = (nextIdx + slots.length) % slots.length;
    } else {
      nextIdx = Math.max(0, Math.min(slots.length - 1, nextIdx));
    }
    return this.setActiveDashSlot(slots[nextIdx].id);
  }

  private stepDashPage(direction: 'next' | 'prev'): DeviceMapperRuntimeState {
    const curIdx = Math.max(
      0,
      DASH_PAGE_LIST.findIndex((p) => p.id === this.config.activeDashPage)
    );
    const delta = direction === 'next' ? 1 : -1;
    const nextIdx = (curIdx + delta + DASH_PAGE_LIST.length) % DASH_PAGE_LIST.length;
    return this.setDashPage(DASH_PAGE_LIST[nextIdx].id);
  }

  private applyDashTarget(target: DashRotaryTarget, silent = false): void {
    if (target.kind === 'dash_page') {
      this.config.activeDashPage = target.page;
      if (!silent) this.callbacks.onApplyDashPage(target.page);
    } else if (target.kind === 'layout_profile') {
      if (!silent) this.callbacks.onApplyLayoutProfile(target.profileId);
    } else if (target.kind === 'dash_mfm') {
      if (!silent) this.callbacks.onSetDashMfm(target.side, target.module);
    } else if (target.kind === 'dash_url') {
      if (!silent && target.url.trim()) {
        this.callbacks.onSetBrowserDashUrl(target.url.trim());
      }
    }
  }

  private applyDashSlotInternal(slot: DashRotarySlot, silent = false): void {
    this.config.activeDashSlotId = slot.id;
    this.applyDashTarget(slot.target, silent);
    this.lastDashChangeAt = Date.now();
    if (!silent) {
      this.pushEvent(
        'dash_change',
        `Dash · ${slot.name}`,
        formatDashTargetSummary(slot.target, this.callbacks.getLayoutProfiles?.()),
        slot.color || '#38bdf8'
      );
    }
  }

  // ---- Public API ----

  public getConfig(): DeviceMapperConfig {
    return this.config;
  }

  public saveConfig(next: DeviceMapperConfig): {
    config: DeviceMapperConfig;
    state: DeviceMapperRuntimeState;
  } {
    this.releaseAllHeld();
    this.config = normalizeDeviceMapperConfig(next);
    this.saveToDisk();
    this.emitState();
    return { config: this.config, state: this.getState() };
  }

  public resetPreset(preset: 'moza-gs-v2p' | 'generic'): {
    config: DeviceMapperConfig;
    state: DeviceMapperRuntimeState;
  } {
    this.releaseAllHeld();
    this.config =
      preset === 'generic' ? createDefaultGenericConfig() : createDefaultMozaGsV2pConfig();
    this.saveToDisk();
    this.pushEvent(
      'profile_change',
      'Preset restauré',
      preset === 'generic' ? 'Générique' : 'Moza GS V2P (5 profils + 6 pages Dash)',
      '#ef4444'
    );
    this.emitState();
    return { config: this.config, state: this.getState() };
  }

  public setLearnMode(target: LearnTargetDescriptor | null): DeviceMapperRuntimeState {
    this.learningTarget = target;
    this.emitState();
    return this.getState();
  }

  public setActiveProfile(profileId: string): DeviceMapperRuntimeState {
    const target = this.config.profiles.find((p) => p.id === profileId);
    if (!target) return this.getState();

    this.releaseAllHeld();
    this.config.activeProfileId = target.id;
    this.lastProfileChangeAt = Date.now();

    if (target.linkedDashPage) {
      this.config.activeDashPage = target.linkedDashPage;
      this.callbacks.onApplyDashPage(target.linkedDashPage);
      const matchingDashSlot = this.config.dashRotary.slots.find(
        (s) => s.target.kind === 'dash_page' && s.target.page === target.linkedDashPage
      );
      if (matchingDashSlot) {
        this.config.activeDashSlotId = matchingDashSlot.id;
      }
      this.lastDashChangeAt = Date.now();
    }
    if (target.linkedLayoutProfileId) {
      this.callbacks.onApplyLayoutProfile(target.linkedLayoutProfileId);
    }

    this.saveToDisk();
    this.pushEvent(
      'profile_change',
      `Profil Volant ${target.position} · ${target.shortName}`,
      target.description || target.name,
      target.color
    );
    this.emitState();
    return this.getState();
  }

  public setActiveDashSlot(slotId: string): DeviceMapperRuntimeState {
    const slot = this.config.dashRotary.slots.find((s) => s.id === slotId);
    if (!slot) return this.getState();
    this.applyDashSlotInternal(slot, false);
    this.saveToDisk();
    this.emitState();
    return this.getState();
  }

  public setDashPage(page: DashPageId): DeviceMapperRuntimeState {
    if (!(page in DASH_PAGE_MAP)) return this.getState();
    this.config.activeDashPage = page;
    const matchSlot = this.config.dashRotary.slots.find(
      (s) => s.target.kind === 'dash_page' && s.target.page === page
    );
    if (matchSlot) {
      this.config.activeDashSlotId = matchSlot.id;
    }
    this.callbacks.onApplyDashPage(page);
    this.lastDashChangeAt = Date.now();
    const meta = DASH_PAGE_MAP[page];
    this.pushEvent('dash_change', `Dash · ${meta.label}`, meta.description, meta.color);
    this.saveToDisk();
    this.emitState();
    return this.getState();
  }

  public simulateControlSlot(slotId: string): DeviceMapperRuntimeState {
    const activeProfile = this.getActiveProfile();
    const rules = [
      ...(activeProfile?.mappings ?? []),
      ...(this.config.globalMappings ?? []),
    ].filter((r) => r.enabled && r.controlSlotId === slotId);

    const slotMeta = this.config.controlSlots.find((s) => s.id === slotId);
    if (rules.length === 0) {
      this.pushEvent(
        'raw_input',
        slotMeta?.name ?? slotId,
        'Aucune action sur ce profil',
        '#64748b'
      );
      this.emitState();
      return this.getState();
    }

    for (const r of rules) {
      this.executeAction(r.action, r.label || slotMeta?.name || slotId);
    }
    this.emitState();
    return this.getState();
  }

  public testAction(
    action: MapperOutputAction,
    delayMs = 0,
    label = 'Test manuel'
  ): { scheduledMs: number } {
    const delay = Math.max(0, Math.min(10000, Number(delayMs) || 0));
    if (delay <= 0) {
      this.executeAction(action, label);
      this.emitState();
      return { scheduledMs: 0 };
    }
    const timer = setTimeout(() => {
      this.delayedTestTimers.delete(timer);
      this.executeAction(action, label);
      this.emitState();
    }, delay);
    this.delayedTestTimers.add(timer);
    return { scheduledMs: delay };
  }

  public refreshDevices(): void {
    this.sendBridgeCmd({ cmd: 'refresh_devices' });
  }

  public getState(): DeviceMapperRuntimeState {
    const prof = this.getActiveProfile() ?? this.config.profiles[0];
    const dashSlot =
      this.config.dashRotary.slots.find((s) => s.id === this.config.activeDashSlotId) ??
      this.config.dashRotary.slots[0];
    const dashPageMeta = DASH_PAGE_MAP[this.config.activeDashPage];
    const layoutProfiles = this.callbacks.getLayoutProfiles?.();

    const activeProfileSummary: ActiveControlSummary[] = (prof?.mappings ?? [])
      .filter((m) => m.enabled)
      .map((m) => {
        const slot = m.controlSlotId
          ? this.config.controlSlots.find((s) => s.id === m.controlSlotId)
          : undefined;
        return {
          controlSlotId: m.controlSlotId ?? m.id,
          slotName: slot?.name ?? m.rawInput?.label ?? m.label,
          slotShort: slot?.shortName ?? m.shortLabel,
          ruleLabel: m.label,
          shortLabel: m.shortLabel,
          actionSummary: formatActionSummary(m.action, layoutProfiles),
        };
      });

    const learnDesc = this.learningTarget
      ? this.learningTarget.kind === 'control_slot'
        ? `slot:${this.learningTarget.slotId}`
        : this.learningTarget.kind === 'profile_selector'
        ? `profile:${this.learningTarget.profileId}`
        : this.learningTarget.kind === 'dash_selector'
        ? `dash:${this.learningTarget.slotId}`
        : `${this.learningTarget.kind}`
      : null;

    return {
      enabled: this.config.enabled,
      bridgeReady: this.bridgeReady,
      rawInputOk: this.rawInputOk,
      vjoyAvailable: this.vjoyAvailable,
      vjoyDevices: this.vjoyDevices,
      devices: this.devices,
      activeProfileId: prof?.id ?? '',
      activeProfilePosition: prof?.position ?? 1,
      activeProfileName: prof?.name ?? 'Aucun profil',
      activeProfileShort: prof?.shortName ?? 'P1',
      activeProfileColor: prof?.color ?? '#ef4444',
      activeDashSlotId: dashSlot?.id ?? '',
      activeDashPage: this.config.activeDashPage,
      activeDashName: dashSlot?.name ?? dashPageMeta?.label ?? 'Course',
      activeProfileSummary,
      pressedInputs: Array.from(this.pressedInputs),
      lastProfileChangeAt: this.lastProfileChangeAt,
      lastDashChangeAt: this.lastDashChangeAt,
      lastActionAt: this.lastActionAt,
      lastEvent: this.lastEvent,
      recentEvents: this.recentEvents,
      learningTarget: learnDesc,
    };
  }

  private emitState(): void {
    this.callbacks.onStateChanged(this.getState());
  }

  public stop(): void {
    this.stopped = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.profileDebounceTimer) {
      clearTimeout(this.profileDebounceTimer);
      this.profileDebounceTimer = null;
    }
    if (this.dashDebounceTimer) {
      clearTimeout(this.dashDebounceTimer);
      this.dashDebounceTimer = null;
    }
    for (const t of this.delayedTestTimers) {
      clearTimeout(t);
    }
    this.delayedTestTimers.clear();
    this.releaseAllHeld();
    this.sendBridgeCmd({ cmd: 'quit' });
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
      this.proc = null;
    }
  }
}
