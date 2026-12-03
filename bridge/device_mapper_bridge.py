#!/usr/bin/env python3
"""
ApexOverlay — Moza GS V2P & USB HID Device Mapper Bridge (Windows)

Zero-dependency Python 3 bridge using native Win32 APIs via ctypes:
  - Raw Input (RIDEV_INPUTSINK | RIDEV_DEVNOTIFY) to capture steering wheel buttons,
    rotary switches (Band/Knob & Encoder), funky switches, and paddles even when
    iRacing is fullscreen & focused.
  - SendInput with hardware scan codes (MapVirtualKeyW) for reliable DirectInput /
    iRacing key combos (AZERTY/QWERTY layout-independent key codes).
  - Optional vJoy (vJoyInterface.dll) virtual joystick button output if installed.

Protocol (JSON Lines over stdin/stdout):
  Stdout events:
    {"type": "ready", "rawInputOk": bool, "vjoyAvailable": bool, "vjoyDevices": [...]}
    {"type": "devices", "devices": [...]}
    {"type": "initial_state", "deviceId": str, "deviceName": str, "pressed": [...]}
    {"type": "input", "deviceId": str, "deviceName": str, "inputKey": str, "pressed": bool, "ts": int}
    {"type": "output_ack", "ok": bool, "cmd": str, "detail": str}
  Stdin commands:
    {"cmd": "key_pulse", "keys": [...], "durationMs": 45, "repeat": 1}
    {"cmd": "key_state", "keys": [...], "pressed": true}
    {"cmd": "vjoy_pulse", "device": 1, "button": 1, "durationMs": 45}
    {"cmd": "vjoy_state", "device": 1, "button": 1, "pressed": true}
    {"cmd": "release_all"}
    {"cmd": "refresh_devices"}
    {"cmd": "ping"}
    {"cmd": "quit"}
"""

import ctypes
import ctypes.wintypes as wt
import json
import os
import queue
import struct
import sys
import threading
import time
from typing import Any, Dict, List, Optional, Set, Tuple

# Ensure stdout line buffering / utf-8
try:
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)  # type: ignore[attr-defined]
except Exception:
    pass

_STDOUT_LOCK = threading.Lock()


def emit(payload: Dict[str, Any]) -> None:
    line = json.dumps(payload, ensure_ascii=False)
    with _STDOUT_LOCK:
        sys.stdout.write(line + "\n")
        sys.stdout.flush()


# Canonical key code -> (VK_CODE, is_extended_key)
KEY_MAP: Dict[str, Tuple[int, bool]] = {
    # Modifiers
    "Control": (0x11, False),
    "LControl": (0xA2, False),
    "RControl": (0xA3, True),
    "Shift": (0x10, False),
    "LShift": (0xA0, False),
    "RShift": (0xA1, False),
    "Alt": (0x12, False),
    "LAlt": (0xA4, False),
    "RAlt": (0xA5, True),
    # Function keys
    "F1": (0x70, False),
    "F2": (0x71, False),
    "F3": (0x72, False),
    "F4": (0x73, False),
    "F5": (0x74, False),
    "F6": (0x75, False),
    "F7": (0x76, False),
    "F8": (0x77, False),
    "F9": (0x78, False),
    "F10": (0x79, False),
    "F11": (0x7A, False),
    "F12": (0x7B, False),
    "F13": (0x7C, False),
    "F14": (0x7D, False),
    "F15": (0x7E, False),
    "F16": (0x7F, False),
    "F17": (0x80, False),
    "F18": (0x81, False),
    "F19": (0x82, False),
    "F20": (0x83, False),
    "F21": (0x84, False),
    "F22": (0x85, False),
    "F23": (0x86, False),
    "F24": (0x87, False),
    # Numpad
    "Numpad0": (0x60, False),
    "Numpad1": (0x61, False),
    "Numpad2": (0x62, False),
    "Numpad3": (0x63, False),
    "Numpad4": (0x64, False),
    "Numpad5": (0x65, False),
    "Numpad6": (0x66, False),
    "Numpad7": (0x67, False),
    "Numpad8": (0x68, False),
    "Numpad9": (0x69, False),
    "NumpadMultiply": (0x6A, False),
    "NumpadAdd": (0x6B, False),
    "NumpadSubtract": (0x6D, False),
    "NumpadDecimal": (0x6E, False),
    "NumpadDivide": (0x6F, True),
    "NumpadEnter": (0x0D, True),
    # Navigation & editing
    "ArrowUp": (0x26, True),
    "ArrowDown": (0x28, True),
    "ArrowLeft": (0x25, True),
    "ArrowRight": (0x27, True),
    "Insert": (0x2D, True),
    "Delete": (0x2E, True),
    "Home": (0x24, True),
    "End": (0x23, True),
    "PageUp": (0x21, True),
    "PageDown": (0x22, True),
    "Space": (0x20, False),
    "Enter": (0x0D, False),
    "Tab": (0x09, False),
    "Backspace": (0x08, False),
    "Escape": (0x1B, False),
    # OEM punctuation
    "Minus": (0xBD, False),
    "Equal": (0xBB, False),
    "BracketLeft": (0xDB, False),
    "BracketRight": (0xDD, False),
    "Backslash": (0xDC, False),
    "Semicolon": (0xBA, False),
    "Quote": (0xDE, False),
    "Comma": (0xBC, False),
    "Period": (0xBE, False),
    "Slash": (0xBF, False),
    "Backquote": (0xC0, False),
}

for _ch in range(ord("A"), ord("Z") + 1):
    KEY_MAP[f"Key{chr(_ch)}"] = (_ch, False)

for _d in range(0, 10):
    KEY_MAP[f"Digit{str(_d)}"] = (0x30 + _d, False)

MODIFIER_KEYS = {
    "Control",
    "LControl",
    "RControl",
    "Shift",
    "LShift",
    "RShift",
    "Alt",
    "LAlt",
    "RAlt",
}


if sys.platform == "win32":
    user32 = ctypes.windll.user32
    kernel32 = ctypes.windll.kernel32
    hid_dll = ctypes.windll.hid

    LRESULT = ctypes.c_ssize_t
    WPARAM = ctypes.c_size_t
    LPARAM = ctypes.c_ssize_t
    ULONG_PTR = ctypes.c_size_t

    WM_DESTROY = 0x0002
    WM_QUIT = 0x0012
    WM_INPUT = 0x00FF
    WM_INPUT_DEVICE_CHANGE = 0x00FE

    RIM_TYPEHID = 2
    RID_INPUT = 0x10000003
    RIDI_PREPARSEDDATA = 0x20000005
    RIDI_DEVICENAME = 0x20000007
    RIDI_DEVICEINFO = 0x2000000B

    RIDEV_INPUTSINK = 0x00000100
    RIDEV_DEVNOTIFY = 0x00002000

    HWND_MESSAGE = ctypes.c_void_p(-3)

    INPUT_KEYBOARD = 1
    KEYEVENTF_EXTENDEDKEY = 0x0001
    KEYEVENTF_KEYUP = 0x0002

    HIDP_STATUS_SUCCESS = 0x00110000
    HIDP_INPUT = 0

    FILE_SHARE_READ = 0x00000001
    FILE_SHARE_WRITE = 0x00000002
    OPEN_EXISTING = 3
    INVALID_HANDLE_VALUE = ctypes.c_void_p(-1).value

    WNDPROC = ctypes.WINFUNCTYPE(LRESULT, wt.HWND, wt.UINT, WPARAM, LPARAM)

    class WNDCLASSEXW(ctypes.Structure):
        _fields_ = [
            ("cbSize", wt.UINT),
            ("style", wt.UINT),
            ("lpfnWndProc", WNDPROC),
            ("cbClsExtra", ctypes.c_int),
            ("cbWndExtra", ctypes.c_int),
            ("hInstance", wt.HINSTANCE),
            ("hIcon", wt.HANDLE),
            ("hCursor", wt.HANDLE),
            ("hbrBackground", wt.HANDLE),
            ("lpszMenuName", wt.LPCWSTR),
            ("lpszClassName", wt.LPCWSTR),
            ("hIconSm", wt.HANDLE),
        ]

    class RAWINPUTDEVICE(ctypes.Structure):
        _fields_ = [
            ("usUsagePage", wt.USHORT),
            ("usUsage", wt.USHORT),
            ("dwFlags", wt.DWORD),
            ("hwndTarget", wt.HWND),
        ]

    class RAWINPUTDEVICELIST(ctypes.Structure):
        _fields_ = [
            ("hDevice", wt.HANDLE),
            ("dwType", wt.DWORD),
        ]

    class RID_DEVICE_INFO_HID(ctypes.Structure):
        _fields_ = [
            ("dwVendorId", wt.DWORD),
            ("dwProductId", wt.DWORD),
            ("dwVersionNumber", wt.DWORD),
            ("usUsagePage", wt.USHORT),
            ("usUsage", wt.USHORT),
        ]

    class RID_DEVICE_INFO_UNION(ctypes.Union):
        _fields_ = [
            ("hid", RID_DEVICE_INFO_HID),
            ("_pad", ctypes.c_byte * 32),
        ]

    class RID_DEVICE_INFO(ctypes.Structure):
        _fields_ = [
            ("cbSize", wt.DWORD),
            ("dwType", wt.DWORD),
            ("u", RID_DEVICE_INFO_UNION),
        ]

    class RAWINPUTHEADER(ctypes.Structure):
        _fields_ = [
            ("dwType", wt.DWORD),
            ("dwSize", wt.DWORD),
            ("hDevice", wt.HANDLE),
            ("wParam", WPARAM),
        ]

    class HIDP_CAPS(ctypes.Structure):
        _fields_ = [
            ("Usage", wt.USHORT),
            ("UsagePage", wt.USHORT),
            ("InputReportByteLength", wt.USHORT),
            ("OutputReportByteLength", wt.USHORT),
            ("FeatureReportByteLength", wt.USHORT),
            ("Reserved", wt.USHORT * 17),
            ("NumberLinkCollectionNodes", wt.USHORT),
            ("NumberInputButtonCaps", wt.USHORT),
            ("NumberInputValueCaps", wt.USHORT),
            ("NumberInputDataIndices", wt.USHORT),
            ("NumberOutputButtonCaps", wt.USHORT),
            ("NumberOutputValueCaps", wt.USHORT),
            ("NumberOutputDataIndices", wt.USHORT),
            ("NumberFeatureButtonCaps", wt.USHORT),
            ("NumberFeatureValueCaps", wt.USHORT),
            ("NumberFeatureDataIndices", wt.USHORT),
        ]

    class HIDP_RANGE(ctypes.Structure):
        _fields_ = [
            ("UsageMin", wt.USHORT),
            ("UsageMax", wt.USHORT),
            ("StringMin", wt.USHORT),
            ("StringMax", wt.USHORT),
            ("DesignatorMin", wt.USHORT),
            ("DesignatorMax", wt.USHORT),
            ("DataIndexMin", wt.USHORT),
            ("DataIndexMax", wt.USHORT),
        ]

    class HIDP_NOTRANGE(ctypes.Structure):
        _fields_ = [
            ("Usage", wt.USHORT),
            ("Reserved1", wt.USHORT),
            ("StringIndex", wt.USHORT),
            ("Reserved2", wt.USHORT),
            ("DesignatorIndex", wt.USHORT),
            ("Reserved3", wt.USHORT),
            ("DataIndex", wt.USHORT),
            ("Reserved4", wt.USHORT),
        ]

    class HIDP_CAPS_RANGE_UNION(ctypes.Union):
        _fields_ = [("Range", HIDP_RANGE), ("NotRange", HIDP_NOTRANGE)]

    class HIDP_BUTTON_CAPS(ctypes.Structure):
        _fields_ = [
            ("UsagePage", wt.USHORT),
            ("ReportID", ctypes.c_ubyte),
            ("IsAlias", ctypes.c_ubyte),
            ("BitField", wt.USHORT),
            ("LinkCollection", wt.USHORT),
            ("LinkUsage", wt.USHORT),
            ("LinkUsagePage", wt.USHORT),
            ("IsRange", ctypes.c_ubyte),
            ("IsStringRange", ctypes.c_ubyte),
            ("IsDesignatorRange", ctypes.c_ubyte),
            ("IsAbsolute", ctypes.c_ubyte),
            ("Reserved", wt.ULONG * 10),
            ("u", HIDP_CAPS_RANGE_UNION),
        ]

    class HIDP_VALUE_CAPS(ctypes.Structure):
        _fields_ = [
            ("UsagePage", wt.USHORT),
            ("ReportID", ctypes.c_ubyte),
            ("IsAlias", ctypes.c_ubyte),
            ("BitField", wt.USHORT),
            ("LinkCollection", wt.USHORT),
            ("LinkUsage", wt.USHORT),
            ("LinkUsagePage", wt.USHORT),
            ("IsRange", ctypes.c_ubyte),
            ("IsStringRange", ctypes.c_ubyte),
            ("IsDesignatorRange", ctypes.c_ubyte),
            ("IsAbsolute", ctypes.c_ubyte),
            ("HasNull", ctypes.c_ubyte),
            ("Reserved", ctypes.c_ubyte),
            ("BitSize", wt.USHORT),
            ("ReportCount", wt.USHORT),
            ("Reserved2", wt.USHORT * 5),
            ("UnitsExp", wt.ULONG),
            ("Units", wt.ULONG),
            ("LogicalMin", wt.LONG),
            ("LogicalMax", wt.LONG),
            ("PhysicalMin", wt.LONG),
            ("PhysicalMax", wt.LONG),
            ("u", HIDP_CAPS_RANGE_UNION),
        ]

    class KEYBDINPUT(ctypes.Structure):
        _fields_ = [
            ("wVk", wt.WORD),
            ("wScan", wt.WORD),
            ("dwFlags", wt.DWORD),
            ("time", wt.DWORD),
            ("dwExtraInfo", ULONG_PTR),
        ]

    class MOUSEINPUT(ctypes.Structure):
        _fields_ = [
            ("dx", wt.LONG),
            ("dy", wt.LONG),
            ("mouseData", wt.DWORD),
            ("dwFlags", wt.DWORD),
            ("time", wt.DWORD),
            ("dwExtraInfo", ULONG_PTR),
        ]

    class HARDWAREINPUT(ctypes.Structure):
        _fields_ = [
            ("uMsg", wt.DWORD),
            ("wParamL", wt.WORD),
            ("wParamH", wt.WORD),
        ]

    class INPUT_UNION(ctypes.Union):
        _fields_ = [
            ("mi", MOUSEINPUT),
            ("ki", KEYBDINPUT),
            ("hi", HARDWAREINPUT),
        ]

    class INPUT(ctypes.Structure):
        _fields_ = [
            ("type", wt.DWORD),
            ("u", INPUT_UNION),
        ]

    # Explicit 64-bit Win32 signatures
    kernel32.GetModuleHandleW.argtypes = [wt.LPCWSTR]
    kernel32.GetModuleHandleW.restype = wt.HMODULE

    kernel32.GetCurrentThreadId.argtypes = []
    kernel32.GetCurrentThreadId.restype = wt.DWORD

    kernel32.CreateFileW.argtypes = [
        wt.LPCWSTR,
        wt.DWORD,
        wt.DWORD,
        ctypes.c_void_p,
        wt.DWORD,
        wt.DWORD,
        wt.HANDLE,
    ]
    kernel32.CreateFileW.restype = wt.HANDLE

    kernel32.CloseHandle.argtypes = [wt.HANDLE]
    kernel32.CloseHandle.restype = wt.BOOL

    user32.DefWindowProcW.argtypes = [wt.HWND, wt.UINT, WPARAM, LPARAM]
    user32.DefWindowProcW.restype = LRESULT

    user32.RegisterClassExW.argtypes = [ctypes.POINTER(WNDCLASSEXW)]
    user32.RegisterClassExW.restype = wt.ATOM

    user32.CreateWindowExW.argtypes = [
        wt.DWORD,
        wt.LPCWSTR,
        wt.LPCWSTR,
        wt.DWORD,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_int,
        wt.HWND,
        wt.HMENU,
        wt.HINSTANCE,
        wt.LPVOID,
    ]
    user32.CreateWindowExW.restype = wt.HWND

    user32.DestroyWindow.argtypes = [wt.HWND]
    user32.DestroyWindow.restype = wt.BOOL

    user32.GetMessageW.argtypes = [ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT]
    user32.GetMessageW.restype = wt.BOOL

    user32.TranslateMessage.argtypes = [ctypes.POINTER(wt.MSG)]
    user32.TranslateMessage.restype = wt.BOOL

    user32.DispatchMessageW.argtypes = [ctypes.POINTER(wt.MSG)]
    user32.DispatchMessageW.restype = LRESULT

    user32.PostThreadMessageW.argtypes = [wt.DWORD, wt.UINT, WPARAM, LPARAM]
    user32.PostThreadMessageW.restype = wt.BOOL

    user32.RegisterRawInputDevices.argtypes = [
        ctypes.POINTER(RAWINPUTDEVICE),
        wt.UINT,
        wt.UINT,
    ]
    user32.RegisterRawInputDevices.restype = wt.BOOL

    user32.GetRawInputDeviceList.argtypes = [
        ctypes.POINTER(RAWINPUTDEVICELIST),
        ctypes.POINTER(wt.UINT),
        wt.UINT,
    ]
    user32.GetRawInputDeviceList.restype = wt.UINT

    user32.GetRawInputDeviceInfoW.argtypes = [
        wt.HANDLE,
        wt.UINT,
        ctypes.c_void_p,
        ctypes.POINTER(wt.UINT),
    ]
    user32.GetRawInputDeviceInfoW.restype = wt.UINT

    user32.GetRawInputData.argtypes = [
        wt.HANDLE,
        wt.UINT,
        ctypes.c_void_p,
        ctypes.POINTER(wt.UINT),
        wt.UINT,
    ]
    user32.GetRawInputData.restype = wt.UINT

    user32.MapVirtualKeyW.argtypes = [wt.UINT, wt.UINT]
    user32.MapVirtualKeyW.restype = wt.UINT

    user32.SendInput.argtypes = [wt.UINT, ctypes.POINTER(INPUT), ctypes.c_int]
    user32.SendInput.restype = wt.UINT

    hid_dll.HidD_GetProductString.argtypes = [wt.HANDLE, ctypes.c_void_p, wt.ULONG]
    hid_dll.HidD_GetProductString.restype = ctypes.c_ubyte

    hid_dll.HidD_GetManufacturerString.argtypes = [wt.HANDLE, ctypes.c_void_p, wt.ULONG]
    hid_dll.HidD_GetManufacturerString.restype = ctypes.c_ubyte

    hid_dll.HidP_GetCaps.argtypes = [ctypes.c_void_p, ctypes.POINTER(HIDP_CAPS)]
    hid_dll.HidP_GetCaps.restype = wt.ULONG

    hid_dll.HidP_GetButtonCaps.argtypes = [
        ctypes.c_int,
        ctypes.POINTER(HIDP_BUTTON_CAPS),
        ctypes.POINTER(wt.USHORT),
        ctypes.c_void_p,
    ]
    hid_dll.HidP_GetButtonCaps.restype = wt.ULONG

    hid_dll.HidP_GetValueCaps.argtypes = [
        ctypes.c_int,
        ctypes.POINTER(HIDP_VALUE_CAPS),
        ctypes.POINTER(wt.USHORT),
        ctypes.c_void_p,
    ]
    hid_dll.HidP_GetValueCaps.restype = wt.ULONG

    hid_dll.HidP_MaxUsageListLength.argtypes = [
        ctypes.c_int,
        wt.USHORT,
        ctypes.c_void_p,
    ]
    hid_dll.HidP_MaxUsageListLength.restype = wt.ULONG

    hid_dll.HidP_GetUsages.argtypes = [
        ctypes.c_int,
        wt.USHORT,
        wt.USHORT,
        ctypes.POINTER(wt.USHORT),
        ctypes.POINTER(wt.ULONG),
        ctypes.c_void_p,
        ctypes.c_char_p,
        wt.ULONG,
    ]
    hid_dll.HidP_GetUsages.restype = wt.ULONG

    hid_dll.HidP_GetUsageValue.argtypes = [
        ctypes.c_int,
        wt.USHORT,
        wt.USHORT,
        wt.USHORT,
        ctypes.POINTER(wt.ULONG),
        ctypes.c_void_p,
        ctypes.c_char_p,
        wt.ULONG,
    ]
    hid_dll.HidP_GetUsageValue.restype = wt.ULONG


class KeyboardOutput:
    """Thread-safe SendInput emitter using scan codes for DirectInput/iRacing compatibility."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._held_vks: Dict[int, bool] = {}  # vk -> is_extended

    def _send_vk(self, vk: int, is_extended: bool, key_up: bool) -> bool:
        if sys.platform != "win32":
            return False
        scan = int(user32.MapVirtualKeyW(vk, 0))
        flags = 0
        if is_extended:
            flags |= KEYEVENTF_EXTENDEDKEY
        if key_up:
            flags |= KEYEVENTF_KEYUP
        inp = INPUT()
        inp.type = INPUT_KEYBOARD
        inp.u.ki.wVk = vk
        inp.u.ki.wScan = scan
        inp.u.ki.dwFlags = flags
        inp.u.ki.time = 0
        inp.u.ki.dwExtraInfo = 0
        sent = user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))
        return sent == 1

    def resolve_keys(self, keys: List[str]) -> Tuple[List[Tuple[int, bool]], List[Tuple[int, bool]]]:
        mods: List[Tuple[int, bool]] = []
        normals: List[Tuple[int, bool]] = []
        for code in keys:
            pair = KEY_MAP.get(code)
            if not pair:
                continue
            if code in MODIFIER_KEYS:
                if pair not in mods:
                    mods.append(pair)
            else:
                if pair not in normals:
                    normals.append(pair)
        return mods, normals

    def pulse(self, keys: List[str], duration_ms: int = 45, repeat: int = 1) -> bool:
        mods, normals = self.resolve_keys(keys)
        if not mods and not normals:
            return False
        dur_s = max(0.015, min(0.5, duration_ms / 1000.0))
        rep = max(1, min(5, int(repeat)))

        with self._lock:
            for r_idx in range(rep):
                for vk, ext in mods:
                    self._send_vk(vk, ext, False)
                    self._held_vks[vk] = ext
                if mods and normals:
                    time.sleep(0.010)
                for vk, ext in normals:
                    self._send_vk(vk, ext, False)
                    self._held_vks[vk] = ext
                time.sleep(dur_s)
                for vk, ext in reversed(normals):
                    self._send_vk(vk, ext, True)
                    self._held_vks.pop(vk, None)
                if mods and normals:
                    time.sleep(0.010)
                for vk, ext in reversed(mods):
                    self._send_vk(vk, ext, True)
                    self._held_vks.pop(vk, None)
                if r_idx + 1 < rep:
                    time.sleep(0.020)
        return True

    def set_state(self, keys: List[str], pressed: bool) -> bool:
        mods, normals = self.resolve_keys(keys)
        if not mods and not normals:
            return False
        with self._lock:
            if pressed:
                for vk, ext in mods:
                    self._send_vk(vk, ext, False)
                    self._held_vks[vk] = ext
                if mods and normals:
                    time.sleep(0.008)
                for vk, ext in normals:
                    self._send_vk(vk, ext, False)
                    self._held_vks[vk] = ext
            else:
                for vk, ext in reversed(normals):
                    self._send_vk(vk, ext, True)
                    self._held_vks.pop(vk, None)
                if mods and normals:
                    time.sleep(0.008)
                for vk, ext in reversed(mods):
                    self._send_vk(vk, ext, True)
                    self._held_vks.pop(vk, None)
        return True

    def release_all(self) -> None:
        with self._lock:
            items = list(self._held_vks.items())
            self._held_vks.clear()
            for vk, ext in reversed(items):
                self._send_vk(vk, ext, True)


class VJoyOutput:
    """Optional vJoy virtual button output when vJoyInterface.dll is installed."""

    def __init__(self) -> None:
        self._dll: Any = None
        self.available: bool = False
        self.devices: List[int] = []
        self._acquired: Set[int] = set()
        self._lock = threading.Lock()
        self._probe()

    def _probe(self) -> None:
        if sys.platform != "win32":
            return
        candidates = [
            r"C:\Program Files\vJoy\x64\vJoyInterface.dll",
            r"C:\Program Files (x86)\vJoy\x64\vJoyInterface.dll",
            r"C:\Windows\System32\vJoyInterface.dll",
            "vJoyInterface.dll",
        ]
        for path in candidates:
            if path != "vJoyInterface.dll" and not os.path.exists(path):
                continue
            try:
                dll = ctypes.WinDLL(path)
                dll.vJoyEnabled.argtypes = []
                dll.vJoyEnabled.restype = wt.BOOL
                dll.GetVJDStatus.argtypes = [wt.UINT]
                dll.GetVJDStatus.restype = ctypes.c_int
                dll.AcquireVJD.argtypes = [wt.UINT]
                dll.AcquireVJD.restype = wt.BOOL
                dll.RelinquishVJD.argtypes = [wt.UINT]
                dll.RelinquishVJD.restype = None
                dll.SetBtn.argtypes = [wt.BOOL, wt.UINT, ctypes.c_ubyte]
                dll.SetBtn.restype = wt.BOOL

                if not dll.vJoyEnabled():
                    continue
                self._dll = dll
                self.available = True
                # VJD_STAT_OWN=0, VJD_STAT_FREE=1
                avail: List[int] = []
                for dev in range(1, 17):
                    st = int(dll.GetVJDStatus(dev))
                    if st in (0, 1):
                        avail.append(dev)
                self.devices = avail
                return
            except Exception:
                continue

    def _ensure_acquired(self, device: int) -> bool:
        if not self.available or not self._dll:
            return False
        if device in self._acquired:
            return True
        try:
            if self._dll.AcquireVJD(device):
                self._acquired.add(device)
                return True
        except Exception:
            pass
        return False

    def set_button(self, device: int, button: int, pressed: bool) -> bool:
        btn = max(1, min(128, int(button)))
        dev = max(1, min(16, int(device)))
        with self._lock:
            if not self._ensure_acquired(dev):
                return False
            try:
                return bool(self._dll.SetBtn(bool(pressed), dev, btn))
            except Exception:
                return False

    def pulse_button(self, device: int, button: int, duration_ms: int = 45) -> bool:
        dur_s = max(0.015, min(0.5, duration_ms / 1000.0))
        if not self.set_button(device, button, True):
            return False
        time.sleep(dur_s)
        return self.set_button(device, button, False)

    def release_all(self) -> None:
        with self._lock:
            if not self._dll:
                return
            for dev in list(self._acquired):
                try:
                    self._dll.RelinquishVJD(dev)
                except Exception:
                    pass
            self._acquired.clear()


class DeviceRecord:
    def __init__(
        self,
        h_device: int,
        device_id: str,
        name: str,
        vendor_id: int,
        product_id: int,
        is_moza: bool,
        preparsed_buf: Optional[ctypes.Array],  # type: ignore[type-arg]
        num_buttons: int,
        hat_caps: Optional[Tuple[int, int, int, int]],  # (report_id, lmin, lmax, link_col)
    ) -> None:
        self.h_device = h_device
        self.device_id = device_id
        self.name = name
        self.vendor_id = vendor_id
        self.product_id = product_id
        self.is_moza = is_moza
        self.preparsed_buf = preparsed_buf
        self.preparsed_ptr = ctypes.cast(preparsed_buf, ctypes.c_void_p) if preparsed_buf is not None else None
        self.num_buttons = num_buttons
        self.hat_caps = hat_caps
        self.initialized = False
        self.pressed_by_report: Dict[int, Set[str]] = {}
        self.all_pressed: Set[str] = set()

    def to_public_dict(self) -> Dict[str, Any]:
        return {
            "deviceId": self.device_id,
            "name": self.name,
            "vendorId": self.vendor_id,
            "productId": self.product_id,
            "numButtons": self.num_buttons,
            "hasHat": self.hat_caps is not None,
            "isMoza": self.is_moza,
        }


def _read_hid_strings(device_path: str) -> Tuple[str, str]:
    if sys.platform != "win32" or not device_path:
        return "", ""
    handle = kernel32.CreateFileW(
        device_path,
        0,
        FILE_SHARE_READ | FILE_SHARE_WRITE,
        None,
        OPEN_EXISTING,
        0,
        None,
    )
    if not handle or handle == INVALID_HANDLE_VALUE:
        return "", ""
    prod = ""
    mfg = ""
    try:
        pbuf = ctypes.create_unicode_buffer(128)
        if hid_dll.HidD_GetProductString(handle, pbuf, ctypes.sizeof(pbuf)):
            prod = pbuf.value.strip()
        mbuf = ctypes.create_unicode_buffer(128)
        if hid_dll.HidD_GetManufacturerString(handle, mbuf, ctypes.sizeof(mbuf)):
            mfg = mbuf.value.strip()
    finally:
        kernel32.CloseHandle(handle)
    return prod, mfg


def _stable_device_id(vid: int, pid: int, path: str) -> str:
    # Strip volatile trailing device interface GUID if present, keep instance slug
    clean = path.strip()
    if clean.startswith("\\\\?\\"):
        clean = clean[4:]
    parts = clean.split("#")
    if len(parts) >= 3:
        inst = parts[2]
        return f"hid:{vid:04x}:{pid:04x}#{inst}"
    return f"hid:{vid:04x}:{pid:04x}"


def enumerate_hid_game_devices() -> Dict[int, DeviceRecord]:
    records: Dict[int, DeviceRecord] = {}
    if sys.platform != "win32":
        return records

    num = wt.UINT(0)
    if user32.GetRawInputDeviceList(None, ctypes.byref(num), ctypes.sizeof(RAWINPUTDEVICELIST)) == 0xFFFFFFFF:
        return records
    if num.value == 0:
        return records

    arr = (RAWINPUTDEVICELIST * num.value)()
    count = user32.GetRawInputDeviceList(arr, ctypes.byref(num), ctypes.sizeof(RAWINPUTDEVICELIST))
    if count == 0xFFFFFFFF:
        return records

    for idx in range(count):
        dev = arr[idx]
        if dev.dwType != RIM_TYPEHID:
            continue
        h_raw = int(ctypes.cast(dev.hDevice, ctypes.c_void_p).value or 0)
        if not h_raw:
            continue

        info = RID_DEVICE_INFO()
        info.cbSize = ctypes.sizeof(RID_DEVICE_INFO)
        info_sz = wt.UINT(info.cbSize)
        if user32.GetRawInputDeviceInfoW(dev.hDevice, RIDI_DEVICEINFO, ctypes.byref(info), ctypes.byref(info_sz)) == 0xFFFFFFFF:
            continue

        hid_info = info.u.hid
        if hid_info.usUsagePage != 0x01 or hid_info.usUsage not in (4, 5, 8):
            continue

        path_sz = wt.UINT(0)
        user32.GetRawInputDeviceInfoW(dev.hDevice, RIDI_DEVICENAME, None, ctypes.byref(path_sz))
        dev_path = ""
        if path_sz.value > 0:
            pbuf = ctypes.create_unicode_buffer(path_sz.value)
            user32.GetRawInputDeviceInfoW(dev.hDevice, RIDI_DEVICENAME, pbuf, ctypes.byref(path_sz))
            dev_path = pbuf.value

        prod, mfg = _read_hid_strings(dev_path)
        vid = int(hid_info.dwVendorId)
        pid = int(hid_info.dwProductId)
        is_moza = vid == 0x346E or ("moza" in prod.lower()) or ("moza" in mfg.lower())
        display_name = prod or (f"{mfg} ({vid:04x}:{pid:04x})".strip() if mfg else f"HID Wheel {vid:04x}:{pid:04x}")

        pp_sz = wt.UINT(0)
        user32.GetRawInputDeviceInfoW(dev.hDevice, RIDI_PREPARSEDDATA, None, ctypes.byref(pp_sz))
        pp_buf = None
        num_buttons = 0
        hat_caps: Optional[Tuple[int, int, int, int]] = None

        if pp_sz.value > 0:
            pp_buf = ctypes.create_string_buffer(pp_sz.value)
            got = user32.GetRawInputDeviceInfoW(dev.hDevice, RIDI_PREPARSEDDATA, pp_buf, ctypes.byref(pp_sz))
            if got != 0xFFFFFFFF:
                pp_ptr = ctypes.cast(pp_buf, ctypes.c_void_p)
                caps = HIDP_CAPS()
                if hid_dll.HidP_GetCaps(pp_ptr, ctypes.byref(caps)) == HIDP_STATUS_SUCCESS:
                    max_usages = int(hid_dll.HidP_MaxUsageListLength(HIDP_INPUT, 0x09, pp_ptr))
                    if caps.NumberInputButtonCaps > 0:
                        bc_len = wt.USHORT(caps.NumberInputButtonCaps)
                        bc_arr = (HIDP_BUTTON_CAPS * caps.NumberInputButtonCaps)()
                        if hid_dll.HidP_GetButtonCaps(HIDP_INPUT, bc_arr, ctypes.byref(bc_len), pp_ptr) == HIDP_STATUS_SUCCESS:
                            for b_i in range(bc_len.value):
                                bc = bc_arr[b_i]
                                if bc.UsagePage != 0x09:
                                    continue
                                if bc.IsRange:
                                    num_buttons = max(num_buttons, int(bc.u.Range.UsageMax))
                                else:
                                    num_buttons = max(num_buttons, int(bc.u.NotRange.Usage))
                    num_buttons = max(num_buttons, max_usages)

                    if caps.NumberInputValueCaps > 0:
                        vc_len = wt.USHORT(caps.NumberInputValueCaps)
                        vc_arr = (HIDP_VALUE_CAPS * caps.NumberInputValueCaps)()
                        if hid_dll.HidP_GetValueCaps(HIDP_INPUT, vc_arr, ctypes.byref(vc_len), pp_ptr) == HIDP_STATUS_SUCCESS:
                            for v_i in range(vc_len.value):
                                vc = vc_arr[v_i]
                                if vc.UsagePage != 0x01:
                                    continue
                                usage_val = vc.u.Range.UsageMin if vc.IsRange else vc.u.NotRange.Usage
                                if usage_val == 0x39:
                                    hat_caps = (
                                        int(vc.ReportID),
                                        int(vc.LogicalMin),
                                        int(vc.LogicalMax),
                                        int(vc.LinkCollection),
                                    )
                                    break

        dev_id = _stable_device_id(vid, pid, dev_path)
        records[h_raw] = DeviceRecord(
            h_device=h_raw,
            device_id=dev_id,
            name=display_name,
            vendor_id=vid,
            product_id=pid,
            is_moza=is_moza,
            preparsed_buf=pp_buf,
            num_buttons=num_buttons,
            hat_caps=hat_caps,
        )

    return records


def decode_hat_directions(val: int, lmin: int, lmax: int) -> Set[str]:
    dirs: Set[str] = set()
    if val < lmin or val > lmax:
        return dirs
    span = lmax - lmin + 1
    step = val - lmin
    if span == 8:
        if step in (7, 0, 1):
            dirs.add("hat_up")
        if step in (1, 2, 3):
            dirs.add("hat_right")
        if step in (3, 4, 5):
            dirs.add("hat_down")
        if step in (5, 6, 7):
            dirs.add("hat_left")
    elif span == 4:
        if step == 0:
            dirs.add("hat_up")
        elif step == 1:
            dirs.add("hat_right")
        elif step == 2:
            dirs.add("hat_down")
        elif step == 3:
            dirs.add("hat_left")
    return dirs


class RawInputBridgeApp:
    def __init__(self) -> None:
        self.kb = KeyboardOutput()
        self.vjoy = VJoyOutput()
        self.cmd_queue: "queue.Queue[Dict[str, Any]]" = queue.Queue(maxsize=64)
        self.devices: Dict[int, DeviceRecord] = {}
        self.hwnd: Optional[int] = None
        self.msg_thread_id: int = 0
        self.stopped = False
        self._wndproc_ref: Any = None

    def _emit_device_list(self) -> None:
        list_out = [rec.to_public_dict() for rec in self.devices.values()]
        list_out.sort(key=lambda d: (not d["isMoza"], d["name"].lower()))
        emit({"type": "devices", "devices": list_out})

    def _refresh_devices(self) -> None:
        old_init = {rec.device_id: rec for rec in self.devices.values()}
        new_devs = enumerate_hid_game_devices()
        for rec in new_devs.values():
            prev = old_init.get(rec.device_id)
            if prev is not None and prev.initialized:
                rec.initialized = True
                rec.pressed_by_report = prev.pressed_by_report
                rec.all_pressed = prev.all_pressed
        self.devices = new_devs
        self._emit_device_list()

    def _process_hid_report(self, rec: DeviceRecord, report_bytes: bytes) -> None:
        if not rec.preparsed_ptr or not report_bytes:
            return
        rep_id = report_bytes[0]
        rep_len = len(report_bytes)

        max_len = max(16, rec.num_buttons, 128)
        usage_arr = (wt.USHORT * max_len)()
        usage_cnt = wt.ULONG(max_len)

        status = hid_dll.HidP_GetUsages(
            HIDP_INPUT,
            0x09,
            0,
            usage_arr,
            ctypes.byref(usage_cnt),
            rec.preparsed_ptr,
            report_bytes,
            rep_len,
        )

        # Ignore reports that belong to a non-button Report ID
        if status != HIDP_STATUS_SUCCESS:
            # 0xC011000A = HIDP_STATUS_INCOMPATIBLE_REPORT_ID; still check hat if same report id
            if status == 0xC011000A and (rec.hat_caps is None or rec.hat_caps[0] not in (0, rep_id)):
                return

        rep_pressed: Set[str] = set()
        if status == HIDP_STATUS_SUCCESS:
            for i in range(int(usage_cnt.value)):
                u = int(usage_arr[i])
                if 1 <= u <= 256:
                    rep_pressed.add(f"btn_{u}")

        if rec.hat_caps is not None:
            hat_rep_id, lmin, lmax, link_col = rec.hat_caps
            if hat_rep_id in (0, rep_id):
                hat_val = wt.ULONG(0)
                hst = hid_dll.HidP_GetUsageValue(
                    HIDP_INPUT,
                    0x01,
                    link_col,
                    0x39,
                    ctypes.byref(hat_val),
                    rec.preparsed_ptr,
                    report_bytes,
                    rep_len,
                )
                if hst == HIDP_STATUS_SUCCESS:
                    rep_pressed |= decode_hat_directions(int(hat_val.value), lmin, lmax)

        rec.pressed_by_report[rep_id] = rep_pressed
        merged: Set[str] = set()
        for s in rec.pressed_by_report.values():
            merged |= s

        if not rec.initialized:
            rec.initialized = True
            rec.all_pressed = merged
            emit(
                {
                    "type": "initial_state",
                    "deviceId": rec.device_id,
                    "deviceName": rec.name,
                    "pressed": sorted(merged),
                }
            )
            return

        added = merged - rec.all_pressed
        removed = rec.all_pressed - merged
        rec.all_pressed = merged
        ts_ms = int(time.time() * 1000)

        for key in sorted(removed):
            emit(
                {
                    "type": "input",
                    "deviceId": rec.device_id,
                    "deviceName": rec.name,
                    "inputKey": key,
                    "pressed": False,
                    "ts": ts_ms,
                }
            )
        for key in sorted(added):
            emit(
                {
                    "type": "input",
                    "deviceId": rec.device_id,
                    "deviceName": rec.name,
                    "inputKey": key,
                    "pressed": True,
                    "ts": ts_ms,
                }
            )

    def _on_wm_input(self, lparam: int) -> None:
        h_raw_input = wt.HANDLE(lparam)
        cb_size = wt.UINT(0)
        hdr_sz = ctypes.sizeof(RAWINPUTHEADER)
        if user32.GetRawInputData(h_raw_input, RID_INPUT, None, ctypes.byref(cb_size), hdr_sz) != 0:
            return
        if cb_size.value < hdr_sz + 8:
            return
        buf = ctypes.create_string_buffer(cb_size.value)
        got = user32.GetRawInputData(h_raw_input, RID_INPUT, buf, ctypes.byref(cb_size), hdr_sz)
        if got == 0xFFFFFFFF or got < hdr_sz + 8:
            return

        hdr = RAWINPUTHEADER.from_buffer_copy(buf.raw[:hdr_sz])
        if hdr.dwType != RIM_TYPEHID:
            return

        h_dev = int(ctypes.cast(hdr.hDevice, ctypes.c_void_p).value or 0)
        rec = self.devices.get(h_dev)
        if rec is None:
            self._refresh_devices()
            rec = self.devices.get(h_dev)
            if rec is None:
                return

        dw_size_hid, dw_count = struct.unpack_from("<2I", buf.raw, hdr_sz)
        data_start = hdr_sz + 8
        for i in range(dw_count):
            start = data_start + i * dw_size_hid
            end = start + dw_size_hid
            if end > len(buf.raw):
                break
            self._process_hid_report(rec, buf.raw[start:end])

    def _output_worker(self) -> None:
        while not self.stopped:
            try:
                msg = self.cmd_queue.get(timeout=0.25)
            except queue.Empty:
                continue
            cmd = str(msg.get("cmd", ""))
            if cmd == "quit":
                break
            elif cmd == "key_pulse":
                keys = [str(k) for k in (msg.get("keys") or [])]
                dur = int(msg.get("durationMs") or 45)
                rep = int(msg.get("repeat") or 1)
                ok = self.kb.pulse(keys, dur, rep)
                emit({"type": "output_ack", "cmd": cmd, "ok": ok, "detail": "+".join(keys)})
            elif cmd == "key_state":
                keys = [str(k) for k in (msg.get("keys") or [])]
                pressed = bool(msg.get("pressed", False))
                ok = self.kb.set_state(keys, pressed)
                emit({"type": "output_ack", "cmd": cmd, "ok": ok, "detail": "+".join(keys)})
            elif cmd == "vjoy_pulse":
                dev = int(msg.get("device") or 1)
                btn = int(msg.get("button") or 1)
                dur = int(msg.get("durationMs") or 45)
                ok = self.vjoy.pulse_button(dev, btn, dur)
                emit({"type": "output_ack", "cmd": cmd, "ok": ok, "detail": f"vJoy{dev}:B{btn}"})
            elif cmd == "vjoy_state":
                dev = int(msg.get("device") or 1)
                btn = int(msg.get("button") or 1)
                pressed = bool(msg.get("pressed", False))
                ok = self.vjoy.set_button(dev, btn, pressed)
                emit({"type": "output_ack", "cmd": cmd, "ok": ok, "detail": f"vJoy{dev}:B{btn}"})
            elif cmd == "release_all":
                self.kb.release_all()
                emit({"type": "output_ack", "cmd": cmd, "ok": True, "detail": "released"})

    def _stdin_worker(self) -> None:
        try:
            for raw_line in sys.stdin:
                line = raw_line.strip()
                if not line:
                    continue
                try:
                    msg = json.loads(line)
                except Exception:
                    continue
                if not isinstance(msg, dict):
                    continue
                cmd = str(msg.get("cmd", ""))
                if cmd == "quit":
                    self.stopped = True
                    break
                elif cmd == "ping":
                    emit({"type": "pong", "ts": int(time.time() * 1000)})
                elif cmd == "refresh_devices":
                    self._refresh_devices()
                else:
                    try:
                        self.cmd_queue.put_nowait(msg)
                    except queue.Full:
                        pass
        except Exception:
            pass
        finally:
            self.stopped = True
            try:
                self.cmd_queue.put_nowait({"cmd": "quit"})
            except Exception:
                pass
            if sys.platform == "win32" and self.msg_thread_id:
                user32.PostThreadMessageW(self.msg_thread_id, WM_QUIT, 0, 0)

    def run(self) -> None:
        if sys.platform != "win32":
            emit(
                {
                    "type": "ready",
                    "rawInputOk": False,
                    "vjoyAvailable": False,
                    "vjoyDevices": [],
                }
            )
            self._stdin_worker()
            return

        self.msg_thread_id = int(kernel32.GetCurrentThreadId())
        h_inst = kernel32.GetModuleHandleW(None)
        cls_name = f"ApexDeviceMapperMsgWin_{os.getpid()}"

        def wnd_proc(hwnd: int, msg: int, wparam: int, lparam: int) -> int:
            if msg == WM_INPUT:
                try:
                    self._on_wm_input(lparam)
                except Exception:
                    pass
                return 0
            if msg == WM_INPUT_DEVICE_CHANGE:
                try:
                    self._refresh_devices()
                except Exception:
                    pass
                return 0
            if msg == WM_DESTROY:
                return 0
            return user32.DefWindowProcW(hwnd, msg, wparam, lparam)

        self._wndproc_ref = WNDPROC(wnd_proc)
        wc = WNDCLASSEXW()
        wc.cbSize = ctypes.sizeof(WNDCLASSEXW)
        wc.lpfnWndProc = self._wndproc_ref
        wc.hInstance = h_inst
        wc.lpszClassName = cls_name
        user32.RegisterClassExW(ctypes.byref(wc))

        self.hwnd = user32.CreateWindowExW(
            0,
            cls_name,
            "ApexDeviceMapper",
            0,
            0,
            0,
            0,
            0,
            HWND_MESSAGE,
            None,
            h_inst,
            None,
        )

        raw_ok = False
        if self.hwnd:
            rids = (RAWINPUTDEVICE * 3)()
            for i, usage in enumerate((0x04, 0x05, 0x08)):
                rids[i].usUsagePage = 0x01
                rids[i].usUsage = usage
                rids[i].dwFlags = RIDEV_INPUTSINK | RIDEV_DEVNOTIFY
                rids[i].hwndTarget = self.hwnd
            raw_ok = bool(user32.RegisterRawInputDevices(rids, 3, ctypes.sizeof(RAWINPUTDEVICE)))

        self._refresh_devices()
        emit(
            {
                "type": "ready",
                "rawInputOk": raw_ok,
                "vjoyAvailable": self.vjoy.available,
                "vjoyDevices": self.vjoy.devices,
            }
        )

        out_thread = threading.Thread(target=self._output_worker, daemon=True)
        in_thread = threading.Thread(target=self._stdin_worker, daemon=True)
        out_thread.start()
        in_thread.start()

        msg_struct = wt.MSG()
        while not self.stopped:
            res = user32.GetMessageW(ctypes.byref(msg_struct), None, 0, 0)
            if res <= 0:
                break
            user32.TranslateMessage(ctypes.byref(msg_struct))
            user32.DispatchMessageW(ctypes.byref(msg_struct))

        self.stopped = True
        self.kb.release_all()
        self.vjoy.release_all()
        if self.hwnd:
            user32.DestroyWindow(self.hwnd)
            self.hwnd = None


def run_self_test() -> int:
    if sys.platform != "win32":
        print(json.dumps({"ok": False, "reason": "non-win32"}))
        return 1

    preset_keys = [
        "Control",
        "Alt",
        "Shift",
        "Numpad1",
        "Numpad2",
        "Numpad3",
        "Numpad4",
        "Numpad5",
        "Numpad6",
        "Numpad7",
        "Numpad8",
        "F1",
        "F2",
        "F3",
        "F5",
        "F6",
        "F7",
        "F8",
        "F9",
    ]
    missing_or_zero_scan = []
    for k in preset_keys:
        pair = KEY_MAP.get(k)
        if not pair:
            missing_or_zero_scan.append((k, "missing"))
            continue
        scan = int(user32.MapVirtualKeyW(pair[0], 0))
        if scan == 0:
            missing_or_zero_scan.append((k, "zero_scan"))

    devs = enumerate_hid_game_devices()
    vj = VJoyOutput()

    # Verify message window + RawInput registration without triggering any OS input
    h_inst = kernel32.GetModuleHandleW(None)
    cls_name = f"ApexSelfTestWin_{os.getpid()}"
    wnd_proc = WNDPROC(lambda hwnd, m, wp, lp: user32.DefWindowProcW(hwnd, m, wp, lp))
    wc = WNDCLASSEXW()
    wc.cbSize = ctypes.sizeof(WNDCLASSEXW)
    wc.lpfnWndProc = wnd_proc
    wc.hInstance = h_inst
    wc.lpszClassName = cls_name
    user32.RegisterClassExW(ctypes.byref(wc))
    hwnd = user32.CreateWindowExW(
        0, cls_name, "SelfTest", 0, 0, 0, 0, 0, HWND_MESSAGE, None, h_inst, None
    )
    raw_ok = False
    if hwnd:
        rids = (RAWINPUTDEVICE * 3)()
        for i, usage in enumerate((0x04, 0x05, 0x08)):
            rids[i].usUsagePage = 0x01
            rids[i].usUsage = usage
            rids[i].dwFlags = RIDEV_INPUTSINK | RIDEV_DEVNOTIFY
            rids[i].hwndTarget = hwnd
        raw_ok = bool(user32.RegisterRawInputDevices(rids, 3, ctypes.sizeof(RAWINPUTDEVICE)))
        user32.DestroyWindow(hwnd)

    summary = {
        "ok": len(missing_or_zero_scan) == 0 and raw_ok,
        "sizeofInput": ctypes.sizeof(INPUT),
        "sizeofHidpCaps": ctypes.sizeof(HIDP_CAPS),
        "sizeofHidpButtonCaps": ctypes.sizeof(HIDP_BUTTON_CAPS),
        "sizeofHidpValueCaps": ctypes.sizeof(HIDP_VALUE_CAPS),
        "sizeofRawInputHeader": ctypes.sizeof(RAWINPUTHEADER),
        "rawInputOk": raw_ok,
        "vjoyAvailable": vj.available,
        "vjoyDevices": vj.devices,
        "deviceCount": len(devs),
        "devices": [d.to_public_dict() for d in devs.values()],
        "badKeys": missing_or_zero_scan,
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0 if summary["ok"] else 1


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(run_self_test())
    try:
        RawInputBridgeApp().run()
    except KeyboardInterrupt:
        pass
