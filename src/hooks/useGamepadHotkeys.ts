import { useEffect, useRef } from 'react';
import type { GamepadBindings, GamepadButtonBinding, HotkeyActionId } from '../types/overlay';

interface UseGamepadHotkeysParams {
  bindings: GamepadBindings | undefined;
  capturingAction: HotkeyActionId | null;
  onCaptureBinding: (action: HotkeyActionId, binding: GamepadButtonBinding) => void;
  onTriggerAction: (action: HotkeyActionId) => void;
}

/**
 * Polls browser Gamepad API (steering wheels, button boxes, controllers)
 * to support both binding capture and live trigger execution.
 */
export function useGamepadHotkeys({
  bindings,
  capturingAction,
  onCaptureBinding,
  onTriggerAction,
}: UseGamepadHotkeysParams): void {
  const prevPressedRef = useRef<Map<string, boolean[]>>(new Map());
  const bindingsRef = useRef(bindings);
  const capturingRef = useRef(capturingAction);
  const captureCbRef = useRef(onCaptureBinding);
  const triggerCbRef = useRef(onTriggerAction);

  bindingsRef.current = bindings;
  capturingRef.current = capturingAction;
  captureCbRef.current = onCaptureBinding;
  triggerCbRef.current = onTriggerAction;

  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }

    let rafId = 0;
    const poll = () => {
      const pads = navigator.getGamepads();
      const prevMap = prevPressedRef.current;

      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        const padKey = `${pad.index}:${pad.id}`;
        const prev = prevMap.get(padKey) ?? [];
        const next: boolean[] = new Array(pad.buttons.length);

        for (let idx = 0; idx < pad.buttons.length; idx += 1) {
          const pressed = Boolean(pad.buttons[idx]?.pressed);
          next[idx] = pressed;
          const risingEdge = pressed && !prev[idx];
          if (!risingEdge) continue;

          const cap = capturingRef.current;
          if (cap) {
            const shortPad = pad.id.replace(/\s*\(.*?\)\s*/g, ' ').trim().slice(0, 22);
            captureCbRef.current(cap, {
              gamepadId: pad.id,
              buttonIndex: idx,
              label: `${shortPad || 'Volant'} · B${idx + 1}`,
            });
          } else if (bindingsRef.current) {
            for (const [actionId, b] of Object.entries(bindingsRef.current) as Array<
              [HotkeyActionId, GamepadButtonBinding | undefined]
            >) {
              if (!b) continue;
              if (b.buttonIndex === idx && (b.gamepadId === pad.id || !b.gamepadId)) {
                triggerCbRef.current(actionId);
              }
            }
          }
        }
        prevMap.set(padKey, next);
      }

      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(rafId);
  }, []);
}
