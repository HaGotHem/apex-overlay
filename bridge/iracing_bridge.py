#!/usr/bin/env python3
"""
ApexOverlay — Official iRacing Telemetry Shared Memory Bridge
Reads iRacing's public IRSDK shared memory (Local\\IRSDKMemMapFileName) at 60 Hz
and streams normalized TelemetryState JSON lines to stdout.

Zero third-party dependencies required (uses Python stdlib mmap/struct/ctypes/re;
uses PyYAML automatically if installed, otherwise uses built-in YAML subset parser).
"""

import ctypes
import json
import math
import mmap
import re
import struct
import sys
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

try:
    import yaml  # type: ignore
except Exception:
    yaml = None

MEMMAP_FILENAME = "Local\\IRSDKMemMapFileName"
MEMMAP_SIZE = 1164 * 1024  # Standard iRacing shared memory size (~1.16 MB)

# IRSDK var types
IRSDK_CHAR = 0
IRSDK_BOOL = 1
IRSDK_INT = 2
IRSDK_BITFIELD = 3
IRSDK_FLOAT = 4
IRSDK_DOUBLE = 5

VAR_TYPE_FMT = {
    IRSDK_CHAR: ("c", 1),
    IRSDK_BOOL: ("?", 1),
    IRSDK_INT: ("i", 4),
    IRSDK_BITFIELD: ("I", 4),
    IRSDK_FLOAT: ("f", 4),
    IRSDK_DOUBLE: ("d", 8),
}

# IRSDK SessionFlags bitmask
FLAG_BITS = [
    (0x00000001, "checkered"),
    (0x00000002, "white"),
    (0x00000004, "green"),
    (0x00000008, "yellow"),
    (0x00000010, "red"),
    (0x00000020, "blue"),
    (0x00000040, "debris"),
    (0x00000100, "yellowWaving"),
    (0x00004000, "caution"),
    (0x00008000, "caution"),
    (0x00010000, "black"),
    (0x00040000, "repair"),
    (0x00080000, "furled"),
]

CAR_LEFT_RIGHT_MAP = {
    0: "off",
    1: "clear",
    2: "carLeft",
    3: "carRight",
    4: "carLeftRight",
    5: "twoCarsLeft",
    6: "twoCarsRight",
}

WETNESS_MAP = {
    0: "Unknown",
    1: "Dry",
    2: "Mostly Dry",
    3: "Very Lightly Wet",
    4: "Lightly Wet",
    5: "Moderately Wet",
    6: "Very Wet",
    7: "Extremely Wet",
}

SKIES_MAP = {
    0: "Clear",
    1: "Partly Cloudy",
    2: "Mostly Cloudy",
    3: "Overcast",
}

CLASS_PALETTE = [
    "#ef4444",
    "#3b82f6",
    "#22c55e",
    "#f59e0b",
    "#a855f7",
    "#06b6d4",
    "#ec4899",
]


def _parse_scalar(val: str) -> Any:
    val = val.strip()
    if not val:
        return ""
    if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
        return val[1:-1]
    if val.lower() == "true":
        return True
    if val.lower() == "false":
        return False
    if val.startswith("0x"):
        return val
    try:
        return int(val)
    except ValueError:
        pass
    try:
        return float(val)
    except ValueError:
        pass
    return val


def parse_session_yaml_minimal(text: str) -> Dict[str, Any]:
    """
    Lightweight fallback parser for iRacing SessionInfo YAML when PyYAML isn't installed.
    Extracts WeekendInfo, DriverInfo.Drivers, SessionInfo.Sessions, and DriverInfo scalars.
    """
    result: Dict[str, Any] = {
        "WeekendInfo": {"WeekendOptions": {}},
        "DriverInfo": {"Drivers": []},
        "SessionInfo": {"Sessions": []},
    }
    section = ""
    in_weekend_options = False
    in_drivers = False
    in_sessions = False
    current_driver: Optional[Dict[str, Any]] = None
    current_session: Optional[Dict[str, Any]] = None

    for raw_line in text.splitlines():
        if not raw_line.strip() or raw_line.strip().startswith("#"):
            continue
        indent = len(raw_line) - len(raw_line.lstrip(" "))
        line = raw_line.strip()

        if indent == 0 and line.endswith(":"):
            section = line[:-1]
            in_weekend_options = False
            in_drivers = False
            in_sessions = False
            continue

        if section == "WeekendInfo":
            if indent in (1, 2):
                if line == "WeekendOptions:":
                    in_weekend_options = True
                    continue
                in_weekend_options = False
                if ":" in line and not line.startswith("-"):
                    k, v = line.split(":", 1)
                    result["WeekendInfo"][k.strip()] = _parse_scalar(v)
            elif in_weekend_options and indent >= 3 and ":" in line and not line.startswith("-"):
                k, v = line.split(":", 1)
                result["WeekendInfo"]["WeekendOptions"][k.strip()] = _parse_scalar(v)

        elif section == "DriverInfo":
            if line == "Drivers:":
                in_drivers = True
                continue
            if not in_drivers and ":" in line:
                k, v = line.split(":", 1)
                result["DriverInfo"][k.strip()] = _parse_scalar(v)
            elif in_drivers:
                if line.startswith("- "):
                    current_driver = {}
                    result["DriverInfo"]["Drivers"].append(current_driver)
                    rest = line[2:]
                    if ":" in rest:
                        k, v = rest.split(":", 1)
                        current_driver[k.strip()] = _parse_scalar(v)
                elif current_driver is not None and ":" in line:
                    k, v = line.split(":", 1)
                    current_driver[k.strip()] = _parse_scalar(v)

        elif section == "SessionInfo":
            if line == "Sessions:":
                in_sessions = True
                continue
            if in_sessions:
                if line.startswith("- SessionNum:") or (indent <= 2 and line.startswith("- ")):
                    current_session = {}
                    result["SessionInfo"]["Sessions"].append(current_session)
                    rest = line[2:]
                    if ":" in rest:
                        k, v = rest.split(":", 1)
                        current_session[k.strip()] = _parse_scalar(v)
                elif current_session is not None and indent <= 4 and ":" in line and not line.startswith("-"):
                    k, v = line.split(":", 1)
                    current_session[k.strip()] = _parse_scalar(v)

    return result


def parse_session_yaml(raw_bytes: bytes) -> Dict[str, Any]:
    text = raw_bytes.split(b"\x00", 1)[0].decode("latin-1", errors="ignore")
    if yaml is not None:
        try:
            # Clean occasional unquoted control characters in driver names
            sanitized = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", text)
            data = yaml.safe_load(sanitized)
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return parse_session_yaml_minimal(text)


def hex_color_from_iracing(raw: Any, fallback_idx: int) -> str:
    if isinstance(raw, int):
        if raw == 0 or raw == 0xFFFFFF:
            return CLASS_PALETTE[fallback_idx % len(CLASS_PALETTE)]
        return f"#{raw:06x}"
    if isinstance(raw, str):
        s = raw.strip().lower()
        if s.startswith("0x"):
            s = s[2:]
        if s.startswith("#"):
            s = s[1:]
        if len(s) == 6 and all(c in "0123456789abcdef" for c in s):
            if s in ("000000", "ffffff"):
                return CLASS_PALETTE[fallback_idx % len(CLASS_PALETTE)]
            return f"#{s}"
    return CLASS_PALETTE[fallback_idx % len(CLASS_PALETTE)]


def parse_km_from_length(val: Any) -> float:
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, str):
        m = re.search(r"([0-9]+(?:\.[0-9]+)?)", val)
        if m:
            num = float(m.group(1))
            if "mi" in val.lower():
                return num * 1.60934
            return num
    return 5.0


def parse_int_safe(val: Any, default: int = 0) -> int:
    if isinstance(val, bool):
        return int(val)
    if isinstance(val, (int, float)):
        return int(val)
    if isinstance(val, str):
        s = val.strip().lower()
        if s in ("", "unlimited", "none", "n/a"):
            return default
        try:
            return int(float(s))
        except ValueError:
            return default
    return default


def normalize_iracing_category(raw_cat: Any, car_name: str = "", class_name: str = "") -> str:
    s = str(raw_cat or "").strip().lower().replace("_", "").replace(" ", "")
    if s in ("sportscar", "sportscars"):
        return "sports_car"
    if s in ("formulacar", "formulacars", "openwheel"):
        return "formula_car"
    if s == "oval":
        return "oval"
    if s == "dirtoval":
        return "dirt_oval"
    if s == "dirtroad":
        return "dirt_road"
    # Legacy "Road" category: split Sports Car vs Formula Car
    haystack = f"{car_name} {class_name}".lower()
    formula_kw = (
        "formula", "f1", "f3", "f4", "super formula", "indy",
        "dallara ir", "vee", "ray ff", "skip barber", "usf",
        "lotus", "w12", "w13", "mp4-30", "fr3.5", "pro 2000",
    )
    if any(k in haystack for k in formula_kw):
        return "formula_car"
    return "sports_car"


def parse_license_details(lic_str: str, lic_sublevel: Any = None) -> Tuple[str, float]:
    letter = "R"
    sr = 2.50
    m = re.match(r"^\s*([A-Za-z]+)\s*([0-9]+(?:\.[0-9]+)?)?", str(lic_str or "R 2.50"))
    if m:
        raw_let = m.group(1).upper()
        if raw_let.startswith("PRO"):
            letter = "P"
        elif raw_let[0] in ("R", "D", "C", "B", "A", "P"):
            letter = raw_let[0]
        if m.group(2):
            try:
                sr = float(m.group(2))
            except ValueError:
                pass
    sub = parse_int_safe(lic_sublevel, 0)
    if sub > 0:
        sr = round(sub / 100.0, 2)
    return letter, sr


def compute_elo_deltas(class_drivers: List[Dict[str, Any]], is_official: bool) -> Dict[int, int]:
    if not is_official:
        return {}
    ranked = [
        d for d in class_drivers
        if d.get("iRating", 0) > 0 and d.get("classPosition", 0) > 0
    ]
    n = len(ranked)
    if n < 2:
        return {}
    c = 1600.0 / math.log(2.0)
    deltas: Dict[int, int] = {}
    for d in ranked:
        ir_i = float(d["iRating"])
        pos_i = float(d["classPosition"])
        expected = 0.0
        for opp in ranked:
            if opp["carIdx"] == d["carIdx"]:
                continue
            ir_j = float(opp["iRating"])
            expected += 1.0 / (1.0 + math.exp((ir_j - ir_i) / c))
        actual = n - pos_i
        deltas[d["carIdx"]] = int(round(((actual - expected) * 200.0) / n))
    return deltas


class IRacingSharedMem:
    def __init__(self) -> None:
        self.mm: Optional[mmap.mmap] = None
        self.var_headers: Dict[str, Tuple[int, int, int]] = {}  # name -> (type, offset, count)
        self.last_session_update: int = -1
        self.session_info: Dict[str, Any] = {}
        self.lap_history: List[Dict[str, Any]] = []
        self.last_completed_lap: int = -1
        self.fuel_at_lap_start: Optional[float] = None
        self.fuel_samples: List[float] = []
        self.pit_stop_counts: Dict[int, int] = {}
        self.prev_on_pit: Dict[int, bool] = {}
        # Bottoming detection session trackers (reset on entering garage)
        self.was_in_garage: bool = False
        self.max_shock_front_mm: float = 0.0
        self.max_shock_rear_mm: float = 0.0
        self.bottoming_onset_kmh: Optional[float] = None
        self.bottoming_front_onset_kmh: Optional[float] = None
        self.bottoming_rear_onset_kmh: Optional[float] = None
        self.bottoming_last_kmh: Optional[float] = None
        self.max_speed_kmh: float = 0.0
        self.bottoming_event_count: int = 0
        self.prev_bottoming: bool = False
        self.bottoming_events: List[Dict[str, Any]] = []

    def connect(self) -> bool:
        if self.mm is not None:
            return True
        if sys.platform != "win32":
            return False
        # Check whether shared memory mapping actually exists via OpenFileMappingW
        FILE_MAP_READ = 0x0004
        kernel32 = ctypes.windll.kernel32
        handle = kernel32.OpenFileMappingW(FILE_MAP_READ, False, MEMMAP_FILENAME)
        if not handle:
            return False
        kernel32.CloseHandle(handle)
        try:
            self.mm = mmap.mmap(-1, MEMMAP_SIZE, tagname=MEMMAP_FILENAME, access=mmap.ACCESS_READ)
            self._read_var_headers()
            return True
        except Exception:
            self.mm = None
            return False

    def disconnect(self) -> None:
        if self.mm is not None:
            try:
                self.mm.close()
            except Exception:
                pass
        self.mm = None
        self.var_headers = {}
        self.last_session_update = -1

    def _read_header(self) -> Optional[Dict[str, Any]]:
        if self.mm is None:
            return None
        try:
            self.mm.seek(0)
            hdr = struct.unpack("<10i", self.mm.read(40))
            # varBuf[4] starts at offset 48 (40 + 2*4 padding): each is (tickCount, bufOffset, pad1, pad2)
            self.mm.seek(48)
            bufs = []
            for _ in range(4):
                tick, buf_offset, _, _ = struct.unpack("<4i", self.mm.read(16))
                bufs.append((tick, buf_offset))
            return {
                "ver": hdr[0],
                "status": hdr[1],
                "tickRate": hdr[2],
                "sessionInfoUpdate": hdr[3],
                "sessionInfoLen": hdr[4],
                "sessionInfoOffset": hdr[5],
                "numVars": hdr[6],
                "varHeaderOffset": hdr[7],
                "numBuf": hdr[8],
                "bufLen": hdr[9],
                "varBuf": bufs,
            }
        except Exception:
            return None

    def _read_var_headers(self) -> None:
        hdr = self._read_header()
        if not hdr or self.mm is None:
            return
        self.var_headers = {}
        offset = hdr["varHeaderOffset"]
        for i in range(hdr["numVars"]):
            base = offset + i * 144
            self.mm.seek(base)
            vtype, voffset, vcount, _ = struct.unpack("<4i", self.mm.read(16))
            raw_name = self.mm.read(32)
            name = raw_name.split(b"\x00", 1)[0].decode("ascii", errors="ignore")
            if name:
                self.var_headers[name] = (vtype, voffset, vcount)

    def _get_var(self, buf: bytes, name: str, default: Any = 0) -> Any:
        info = self.var_headers.get(name)
        if not info:
            return default
        vtype, voffset, vcount = info
        fmt_char, size = VAR_TYPE_FMT.get(vtype, ("f", 4))
        end = voffset + size * vcount
        if end > len(buf):
            return default
        if vcount == 1:
            return struct.unpack_from(f"<{fmt_char}", buf, voffset)[0]
        return list(struct.unpack_from(f"<{vcount}{fmt_char}", buf, voffset))

    def read_frame(self) -> Optional[Dict[str, Any]]:
        if not self.connect() or self.mm is None:
            return None
        hdr = self._read_header()
        if not hdr or (hdr["status"] & 1) == 0:
            self.disconnect()
            return None

        if not self.var_headers and hdr["numVars"] > 0:
            self._read_var_headers()

        # Refresh session YAML only when sessionInfoUpdate increments
        if hdr["sessionInfoUpdate"] != self.last_session_update and hdr["sessionInfoLen"] > 0:
            self.mm.seek(hdr["sessionInfoOffset"])
            raw_yaml = self.mm.read(hdr["sessionInfoLen"])
            self.session_info = parse_session_yaml(raw_yaml)
            self.last_session_update = hdr["sessionInfoUpdate"]

        # Pick newest varBuf
        num_buf = max(1, min(4, hdr["numBuf"]))
        best_tick = -1
        best_offset = 0
        for tick, boff in hdr["varBuf"][:num_buf]:
            if tick > best_tick and boff > 0:
                best_tick = tick
                best_offset = boff
        if best_offset <= 0 or hdr["bufLen"] <= 0:
            return None

        self.mm.seek(best_offset)
        buf = self.mm.read(hdr["bufLen"])
        return self._build_telemetry_state(buf)

    def _build_telemetry_state(self, buf: bytes) -> Dict[str, Any]:
        g = lambda name, default=0: self._get_var(buf, name, default)

        weekend = self.session_info.get("WeekendInfo", {}) or {}
        driver_info = self.session_info.get("DriverInfo", {}) or {}
        sessions = (self.session_info.get("SessionInfo", {}) or {}).get("Sessions", []) or []

        session_num = int(g("SessionNum", 0))
        cur_session = sessions[session_num] if 0 <= session_num < len(sessions) else (sessions[0] if sessions else {})
        raw_drivers = driver_info.get("Drivers", []) or []

        player_idx = int(driver_info.get("DriverCarIdx", g("PlayerCarIdx", 0)))
        track_length_km = parse_km_from_length(weekend.get("TrackLength", "5.0 km"))

        # Arrays per CarIdx
        arr_pos = g("CarIdxPosition", []) or []
        arr_cpos = g("CarIdxClassPosition", []) or []
        arr_lap = g("CarIdxLap", []) or []
        arr_pct = g("CarIdxLapDistPct", []) or []
        arr_last = g("CarIdxLastLapTime", []) or []
        arr_best = g("CarIdxBestLapTime", []) or []
        arr_f2 = g("CarIdxF2Time", []) or []
        arr_est = g("CarIdxEstTime", []) or []
        arr_pit = g("CarIdxOnPitRoad", []) or []
        arr_surf = g("CarIdxTrackSurface", []) or []

        player_pct = arr_pct[player_idx] if player_idx < len(arr_pct) else float(g("LapDistPct", 0.0))
        player_lap = arr_lap[player_idx] if player_idx < len(arr_lap) else int(g("Lap", 1))
        player_est = arr_est[player_idx] if player_idx < len(arr_est) else 0.0

        # Estimate reference lap time for relative gap calculation
        ref_lap_time = float(g("LapBestLapTime", 0.0))
        if ref_lap_time <= 10:
            ref_lap_time = float(driver_info.get("DriverCarEstLapTime", 100.0) or 100.0)

        drivers: List[Dict[str, Any]] = []
        ir_sum = 0
        ir_count = 0
        player_class_id = 0
        player_class_est = ref_lap_time

        for idx_i, d in enumerate(raw_drivers):
            if not isinstance(d, dict):
                continue
            cidx = int(d.get("CarIdx", idx_i))
            if int(d.get("CarIsPaceCar", 0)) == 1 or int(d.get("IsSpectator", 0)) == 1:
                continue
            ir = int(d.get("IRating", 0) or 0)
            if ir > 0:
                ir_sum += ir
                ir_count += 1

            cid = int(d.get("CarClassID", 0) or 0)
            c_est = float(d.get("CarClassEstLapTime", ref_lap_time) or ref_lap_time)
            if cidx == player_idx:
                player_class_id = cid
                player_class_est = c_est

            on_pit = bool(arr_pit[cidx]) if cidx < len(arr_pit) else False
            if on_pit and not self.prev_on_pit.get(cidx, False):
                self.pit_stop_counts[cidx] = self.pit_stop_counts.get(cidx, 0) + 1
            self.prev_on_pit[cidx] = on_pit

            pct = float(arr_pct[cidx]) if cidx < len(arr_pct) else -1.0
            lap_num = int(arr_lap[cidx]) if cidx < len(arr_lap) else 0
            surf = int(arr_surf[cidx]) if cidx < len(arr_surf) else -1

            # Relative gap in seconds (+ ahead, - behind)
            rel_gap = 0.0
            if pct >= 0 and player_pct >= 0:
                dpct = pct - player_pct
                if dpct > 0.5:
                    dpct -= 1.0
                elif dpct < -0.5:
                    dpct += 1.0
                rel_gap = dpct * ref_lap_time

            uname = str(d.get("UserName", f"Driver {cidx}"))
            parts = uname.split()
            short_name = f"{parts[0][0]}. {parts[-1]}" if len(parts) >= 2 else uname[:14]

            lic_str = str(d.get("LicString", "R 2.50"))
            lic_color = hex_color_from_iracing(d.get("LicColor", "0x2563eb"), 1)
            class_color = hex_color_from_iracing(d.get("CarClassColor", 0), cid)

            pos = int(arr_pos[cidx]) if cidx < len(arr_pos) else 0
            cpos = int(arr_cpos[cidx]) if cidx < len(arr_cpos) else 0
            f2 = float(arr_f2[cidx]) if cidx < len(arr_f2) else 0.0
            best_t = float(arr_best[cidx]) if cidx < len(arr_best) else 0.0
            last_t = float(arr_last[cidx]) if cidx < len(arr_last) else 0.0

            drivers.append(
                {
                    "carIdx": cidx,
                    "userName": uname,
                    "shortName": short_name,
                    "carNumber": str(d.get("CarNumber", cidx)),
                    "carName": str(d.get("CarScreenNameShort", d.get("CarScreenName", "Car"))),
                    "classId": cid,
                    "className": str(d.get("CarClassShortName", "GT")),
                    "classColor": class_color,
                    "position": pos,
                    "classPosition": cpos,
                    "iRating": ir,
                    "iRatingDelta": 0,
                    "licenseLevel": lic_str,
                    "licenseColor": lic_color,
                    "lap": max(0, lap_num),
                    "lapDistPct": max(0.0, pct),
                    "gapToLeader": max(0.0, f2),
                    "interval": 0.0,
                    "relativeGap": round(rel_gap, 3),
                    "lapDeltaToPlayer": lap_num - player_lap,
                    "lastLapTime": last_t if last_t > 0 else 0.0,
                    "bestLapTime": best_t if best_t > 0 else 0.0,
                    "onPitRoad": on_pit,
                    "isInGarage": surf == 1,
                    "isPlayer": cidx == player_idx,
                    "isPaceCar": False,
                    "pitStops": self.pit_stop_counts.get(cidx, 0),
                    "tyreCompound": "D",
                    "incidents": parse_int_safe(d.get("CurDriverIncidentCount", 0), 0),
                    "speedKmh": 0.0,
                    "estTime": float(arr_est[cidx]) if cidx < len(arr_est) else 0.0,
                    "offTrack": surf == 0,
                    "_classEst": c_est,
                    "_userId": parse_int_safe(d.get("UserID", 0), 0),
                    "_licSub": d.get("LicSubLevel"),
                }
            )

        # Sort standings by position (0 = unranked at end)
        drivers.sort(key=lambda x: (x["position"] == 0, x["position"], -x["lap"], -x["lapDistPct"]))
        # Compute intervals
        prev_gap_by_class: Dict[int, float] = {}
        for d in drivers:
            cid = d["classId"]
            prev_g = prev_gap_by_class.get(cid)
            d["interval"] = round(max(0.0, d["gapToLeader"] - prev_g), 3) if prev_g is not None else 0.0
            prev_gap_by_class[cid] = d["gapToLeader"]

        sof = int(ir_sum / ir_count) if ir_count > 0 else 0

        # Relative sorted descending (+ ahead on top, - behind on bottom)
        on_track_drivers = [d for d in drivers if d["lapDistPct"] >= 0 and not d["isInGarage"]]
        relative = sorted(on_track_drivers, key=lambda x: -x["relativeGap"])

        # Radar cars within 35 meters longitudinal
        track_len_m = track_length_km * 1000.0
        radar_cars: List[Dict[str, Any]] = []
        clr_code = int(g("CarLeftRight", 0))
        clr_state = CAR_LEFT_RIGHT_MAP.get(clr_code, "off")
        for d in on_track_drivers:
            if d["isPlayer"]:
                continue
            dpct = d["lapDistPct"] - player_pct
            if dpct > 0.5:
                dpct -= 1.0
            elif dpct < -0.5:
                dpct += 1.0
            dist_m = dpct * track_len_m
            if abs(dist_m) <= 35.0:
                # Approximate lateral offset using CarLeftRight when alongside
                lat_x = 0.0
                if abs(dist_m) < 6.5:
                    if clr_state in ("carLeft", "twoCarsLeft"):
                        lat_x = -2.4
                    elif clr_state in ("carRight", "twoCarsRight"):
                        lat_x = 2.4
                    elif clr_state == "carLeftRight":
                        lat_x = -2.4 if (d["carIdx"] % 2 == 0) else 2.4
                radar_cars.append(
                    {
                        "carIdx": d["carIdx"],
                        "carNumber": d["carNumber"],
                        "classColor": d["classColor"],
                        "x": lat_x,
                        "y": round(dist_m, 2),
                        "relSpeed": 0.0,
                        "distanceMeters": round(math.hypot(lat_x, dist_m), 2),
                        "isFasterClass": d["_classEst"] < player_class_est - 2.0,
                    }
                )

        # Clean internal helper key and save player userId/licSub before popping
        player_driver = next((d for d in drivers if d["isPlayer"]), None)
        player_user_id = player_driver.get("_userId", 0) if player_driver else parse_int_safe(driver_info.get("DriverUserID", 0), 0)
        player_lic_sub = player_driver.get("_licSub") if player_driver else None

        for d in drivers:
            d.pop("_classEst", None)
            d.pop("_userId", None)
            d.pop("_licSub", None)

        # Player telemetry
        speed_ms = float(g("Speed", 0.0))
        speed_kmh = speed_ms * 3.6
        rpm = float(g("RPM", 0.0))
        shift_rpm = float(driver_info.get("DriverCarSLShiftRPM", 7200.0) or 7200.0)
        redline_rpm = float(driver_info.get("DriverCarRedLine", 7800.0) or 7800.0)
        max_rpm = max(redline_rpm * 1.08, 8000.0)

        # Fuel & Lap tracking
        fuel_l = float(g("FuelLevel", 0.0))
        fuel_pct = float(g("FuelLevelPct", 0.0)) * 100.0
        fuel_max = (fuel_l / (fuel_pct / 100.0)) if fuel_pct > 1.0 else float(driver_info.get("DriverCarFuelMaxLtr", 100.0) or 100.0)
        completed_laps = int(g("LapCompleted", 0))
        last_lap_time = float(g("LapLastLapTime", 0.0))
        best_lap_time = float(g("LapBestLapTime", 0.0))

        if completed_laps > self.last_completed_lap and completed_laps > 0:
            used = 0.0
            if self.fuel_at_lap_start is not None and self.fuel_at_lap_start > fuel_l:
                used = self.fuel_at_lap_start - fuel_l
                if 0.2 < used < 15.0:
                    self.fuel_samples.append(used)
                    if len(self.fuel_samples) > 10:
                        self.fuel_samples.pop(0)
            if last_lap_time > 10.0:
                best_ref = best_lap_time if best_lap_time > 0 else last_lap_time
                self.lap_history.append(
                    {
                        "lap": completed_laps,
                        "time": round(last_lap_time, 3),
                        "sectors": [
                            round(last_lap_time * 0.31, 3),
                            round(last_lap_time * 0.37, 3),
                            round(last_lap_time * 0.32, 3),
                        ],
                        "fuelUsed": round(used, 3),
                        "valid": True,
                        "isBest": abs(last_lap_time - best_ref) < 0.005,
                        "deltaToBest": round(last_lap_time - best_ref, 3),
                    }
                )
                if len(self.lap_history) > 30:
                    self.lap_history.pop(0)
            self.fuel_at_lap_start = fuel_l
            self.last_completed_lap = completed_laps
        elif self.fuel_at_lap_start is None and fuel_l > 0:
            self.fuel_at_lap_start = fuel_l

        fuel_per_lap = (
            sum(self.fuel_samples) / len(self.fuel_samples)
            if self.fuel_samples
            else max(1.5, float(g("FuelUsePerHour", 120.0)) / 3600.0 * ref_lap_time)
        )
        fuel_last_lap = self.fuel_samples[-1] if self.fuel_samples else fuel_per_lap
        fuel_avg5 = (
            sum(self.fuel_samples[-5:]) / len(self.fuel_samples[-5:])
            if self.fuel_samples
            else fuel_per_lap
        )

        sess_time_remain = float(g("SessionTimeRemain", 0.0))
        sess_laps_remain = int(g("SessionLapsRemainEx", g("SessionLapsRemain", -1)))
        est_laps_left = (
            sess_laps_remain
            if 0 < sess_laps_remain < 10000
            else (math.ceil(sess_time_remain / max(30.0, ref_lap_time)) if sess_time_remain > 0 else 10)
        )
        fuel_laps_remain = fuel_l / fuel_per_lap if fuel_per_lap > 0.01 else 0.0
        fuel_to_finish = est_laps_left * fuel_per_lap
        fuel_to_add = max(0.0, fuel_to_finish - fuel_l)

        # Flags
        flag_mask = int(g("SessionFlags", 0))
        active_flags: List[str] = []
        for bit, fname in FLAG_BITS:
            if flag_mask & bit:
                if fname not in active_flags:
                    active_flags.append(fname)
        primary_flag = active_flags[0] if active_flags else "green"

        # Tyres helper
        def tyre(prefix: str) -> Dict[str, Any]:
            tl = float(g(f"{prefix}tempCL", g(f"{prefix}tempL", 75.0)))
            tm = float(g(f"{prefix}tempCM", g(f"{prefix}tempM", 78.0)))
            tr = float(g(f"{prefix}tempCR", g(f"{prefix}tempR", 75.0)))
            wl = float(g(f"{prefix}wearL", 1.0))
            wm = float(g(f"{prefix}wearM", 1.0))
            wr = float(g(f"{prefix}wearR", 1.0))
            wear = max(0.0, min(100.0, ((wl + wm + wr) / 3.0) * 100.0))
            press = float(g(f"{prefix}pressure", 165.0))
            cold_press = float(g(f"{prefix}coldPressure", 150.0))
            return {
                "tempL": round(tl, 1),
                "tempM": round(tm, 1),
                "tempR": round(tr, 1),
                "wear": round(wear, 1),
                "pressureKpa": round(press, 1),
                "coldPressureKpa": round(cold_press, 1),
            }

        # Pit stall
        pit_pct = float(g("PlayerCarPitSvPct", 0.0))
        pit_dpct = pit_pct - player_pct
        if pit_dpct > 0.5:
            pit_dpct -= 1.0
        elif pit_dpct < -0.5:
            pit_dpct += 1.0
        pit_dist_m = pit_dpct * track_len_m

        engine_warn = int(g("EngineWarnings", 0))
        pit_limiter = bool(engine_warn & 0x10)
        pit_speed_limit_kmh = parse_km_from_length(weekend.get("TrackPitSpeedLimit", "80.0 kph"))
        if "mph" in str(weekend.get("TrackPitSpeedLimit", "")).lower():
            pit_speed_limit_kmh *= 1.60934

        # Hybrid / ERS / DRS / P2P
        bat_pct = float(g("EnergyERSBatteryPct", 0.0)) * 100.0
        drs_raw = int(g("DRS_Status", 0))
        drs_status = "active" if drs_raw == 3 else ("available" if drs_raw in (1, 2) else "inactive")
        p2p_count = int(g("P2P_Count", 0))
        p2p_active = bool(g("P2P_Status", 0))

        # Raw custom channels
        oil_temp = float(g("OilTemp", 95.0))
        water_temp = float(g("WaterTemp", 88.0))
        fuel_press = float(g("FuelPress", 3.5))
        brake_bias = float(g("dcBrakeBias", 54.0))
        tc_level = int(g("dcTractionControl", 3))
        abs_level = int(g("dcABS", 3))
        eng_map = int(g("dcFuelMixture", 1))
        brake_migration = (
            round(float(g("dcBrakeMigration", 0.0)), 2)
            if "dcBrakeMigration" in self.var_headers
            else (
                round(float(g("dcPeakBrakeBias", 0.0)), 2)
                if "dcPeakBrakeBias" in self.var_headers
                else None
            )
        )
        diff_preload = (
            round(float(g("dcDiffPreload", 0.0)), 1)
            if "dcDiffPreload" in self.var_headers
            else (
                round(float(g("dcDiffEntry", 0.0)), 1)
                if "dcDiffEntry" in self.var_headers
                else None
            )
        )
        arb_front = (
            int(g("dcAntiRollFront", 0))
            if "dcAntiRollFront" in self.var_headers
            else None
        )
        arb_rear = (
            int(g("dcAntiRollRear", 0))
            if "dcAntiRollRear" in self.var_headers
            else None
        )

        # Nearest ahead / behind
        ahead = [d["relativeGap"] for d in relative if d["relativeGap"] > 0]
        behind = [abs(d["relativeGap"]) for d in relative if d["relativeGap"] < 0]

        class_drivers = [d for d in drivers if d["classId"] == player_class_id]

        # Official status, category, session best lap & live Elo iRating gain
        wk_opts = weekend.get("WeekendOptions", {}) if isinstance(weekend.get("WeekendOptions"), dict) else {}
        raw_official = weekend.get("Official", wk_opts.get("Official", 1))
        is_official = parse_int_safe(raw_official, 1) != 0 if not isinstance(raw_official, bool) else raw_official
        session_type_str = str(cur_session.get("SessionType", "Practice"))
        is_race_session = "race" in session_type_str.lower()

        if is_race_session and is_official:
            class_groups: Dict[int, List[Dict[str, Any]]] = {}
            for drv in drivers:
                class_groups.setdefault(drv["classId"], []).append(drv)
            for grp in class_groups.values():
                elo_map = compute_elo_deltas(grp, True)
                for drv in grp:
                    if drv["carIdx"] in elo_map:
                        drv["iRatingDelta"] = elo_map[drv["carIdx"]]

        class_best_laps = [d["bestLapTime"] for d in class_drivers if d["bestLapTime"] > 5.0]
        all_best_laps = [d["bestLapTime"] for d in drivers if d["bestLapTime"] > 5.0]
        session_best_lap_time = (
            min(class_best_laps) if class_best_laps else (min(all_best_laps) if all_best_laps else 0.0)
        )
        if best_lap_time > 5.0 and (session_best_lap_time <= 0 or best_lap_time < session_best_lap_time):
            session_best_lap_time = best_lap_time

        raw_cat = weekend.get("Category", weekend.get("TrackType", ""))
        norm_category = normalize_iracing_category(
            raw_cat,
            player_driver["carName"] if player_driver else "",
            player_driver["className"] if player_driver else "",
        )
        lic_letter, lic_sr = parse_license_details(
            player_driver["licenseLevel"] if player_driver else "R 2.50",
            player_lic_sub,
        )
        incident_limit_val = parse_int_safe(wk_opts.get("IncidentLimit", 17), 0)
        if str(wk_opts.get("IncidentLimit", "")).strip().lower() == "unlimited":
            incident_limit_val = 0

        # Bottoming / Ride Height & Suspension Telemetry
        is_in_garage = bool(g("IsInGarage", False))
        if is_in_garage and not self.was_in_garage:
            self.bottoming_onset_kmh = None
            self.bottoming_front_onset_kmh = None
            self.bottoming_rear_onset_kmh = None
            self.bottoming_last_kmh = None
            self.max_speed_kmh = 0.0
            self.bottoming_event_count = 0
            self.prev_bottoming = False
            self.bottoming_events = []
            self.max_shock_front_mm = 0.0
            self.max_shock_rear_mm = 0.0
        self.was_in_garage = is_in_garage

        lf_rh = float(g("LFrideHeight", 0.0)) * 1000.0
        rf_rh = float(g("RFrideHeight", 0.0)) * 1000.0
        lr_rh = float(g("LRrideHeight", 0.0)) * 1000.0
        rr_rh = float(g("RRrideHeight", 0.0)) * 1000.0
        has_cfsr = "CFSRrideHeight" in self.var_headers
        cfsr_rh = float(g("CFSRrideHeight", 0.0)) * 1000.0 if has_cfsr else 0.0

        lf_sd = max(0.0, float(g("LFshockDefl", 0.0)) * 1000.0)
        rf_sd = max(0.0, float(g("RFshockDefl", 0.0)) * 1000.0)
        lr_sd = max(0.0, float(g("LRshockDefl", 0.0)) * 1000.0)
        rr_sd = max(0.0, float(g("RRshockDefl", 0.0)) * 1000.0)
        vert_g = float(g("VertAccel", 9.81)) / 9.80665

        has_rh = any(
            name in self.var_headers for name in ("LFrideHeight", "RFrideHeight", "CFSRrideHeight")
        ) and (max(abs(lf_rh), abs(rf_rh), abs(lr_rh), abs(rr_rh), abs(cfsr_rh)) > 0.01)

        if not is_in_garage and speed_kmh > self.max_speed_kmh:
            self.max_speed_kmh = speed_kmh

        if has_rh:
            bot_source = "rideHeight"
            front_candidates = [v for v in (lf_rh, rf_rh) if v > -50.0]
            if has_cfsr and abs(cfsr_rh) > 0.01:
                front_candidates.append(cfsr_rh)
            front_rh = min(front_candidates) if front_candidates else 0.0
            rear_rh = min(lr_rh, rr_rh)
            front_bot = speed_kmh >= 80.0 and front_rh <= 2.5
            rear_bot = speed_kmh >= 80.0 and rear_rh <= 2.5
            corners_mm = {
                "fl": round(lf_rh, 1),
                "fr": round(rf_rh, 1),
                "rl": round(lr_rh, 1),
                "rr": round(rr_rh, 1),
            }
            splitter_rh = round(cfsr_rh, 1) if (has_cfsr and abs(cfsr_rh) > 0.01) else None
        else:
            bot_source = "suspension"
            front_shock = max(lf_sd, rf_sd)
            rear_shock = max(lr_sd, rr_sd)
            if not is_in_garage and speed_kmh > 60.0:
                if front_shock > self.max_shock_front_mm:
                    self.max_shock_front_mm = front_shock
                if rear_shock > self.max_shock_rear_mm:
                    self.max_shock_rear_mm = rear_shock

            f_ratio = min(1.0, front_shock / self.max_shock_front_mm) if self.max_shock_front_mm > 1.0 else 0.0
            r_ratio = min(1.0, rear_shock / self.max_shock_rear_mm) if self.max_shock_rear_mm > 1.0 else 0.0
            front_rh = max(0.0, (1.0 - f_ratio) * 45.0)
            rear_rh = max(0.0, (1.0 - r_ratio) * 55.0)
            front_bot = (
                speed_kmh >= 120.0
                and self.max_shock_front_mm > 15.0
                and front_shock >= self.max_shock_front_mm * 0.96
                and vert_g > 1.35
            )
            rear_bot = (
                speed_kmh >= 120.0
                and self.max_shock_rear_mm > 15.0
                and rear_shock >= self.max_shock_rear_mm * 0.96
                and vert_g > 1.35
            )
            corners_mm = {
                "fl": round(front_rh, 1),
                "fr": round(front_rh, 1),
                "rl": round(rear_rh, 1),
                "rr": round(rear_rh, 1),
            }
            splitter_rh = None

        is_bot = front_bot or rear_bot
        if is_bot and not is_in_garage:
            self.bottoming_last_kmh = round(speed_kmh, 1)
            if speed_kmh >= 120.0:
                if self.bottoming_onset_kmh is None or speed_kmh < self.bottoming_onset_kmh:
                    self.bottoming_onset_kmh = round(speed_kmh, 1)
                if front_bot and (self.bottoming_front_onset_kmh is None or speed_kmh < self.bottoming_front_onset_kmh):
                    self.bottoming_front_onset_kmh = round(speed_kmh, 1)
                if rear_bot and (self.bottoming_rear_onset_kmh is None or speed_kmh < self.bottoming_rear_onset_kmh):
                    self.bottoming_rear_onset_kmh = round(speed_kmh, 1)

            if not self.prev_bottoming:
                self.bottoming_event_count += 1
                zone = "both" if (front_bot and rear_bot) else ("front" if front_bot else "rear")
                self.bottoming_events.append(
                    {
                        "speedKmh": round(speed_kmh, 1),
                        "zone": zone,
                        "minHeightMm": round(min(front_rh, rear_rh), 1),
                        "lap": max(1, player_lap),
                        "lapDistPct": round(max(0.0, player_pct), 4),
                    }
                )
                if len(self.bottoming_events) > 8:
                    self.bottoming_events.pop(0)
        self.prev_bottoming = is_bot

        min_rh = min(front_rh, rear_rh)
        severity_pct = 100.0 if min_rh <= 0.5 else (max(0.0, min(100.0, (12.0 - min_rh) / 11.5 * 100.0)) if is_bot or min_rh < 12.0 else 0.0)

        # Handling balance (Understeer / Oversteer), Rake & Shock Velocities
        steer_rad = float(g("SteeringWheelAngle", 0.0))
        yaw_rate = float(g("YawRate", 0.0))
        rake_mm = round(rear_rh - front_rh, 1)

        if speed_ms > 10.0 and abs(steer_rad) > 0.06:
            if steer_rad * yaw_rate < -0.002:
                # Counter-steering -> strong oversteer
                understeer_deg = -min(16.0, abs(steer_rad) * (180.0 / math.pi) * 0.25)
            else:
                expected_steer_abs = abs(yaw_rate) * 2.65 * 14.0 / max(10.0, speed_ms)
                raw_us_deg = (abs(steer_rad) - expected_steer_abs) * (180.0 / math.pi) * 0.25
                understeer_deg = max(-16.0, min(16.0, raw_us_deg))
        else:
            understeer_deg = 0.0

        lf_sv = float(g("LFshockVel", 0.0)) * 1000.0
        rf_sv = float(g("RFshockVel", 0.0)) * 1000.0
        lr_sv = float(g("LRshockVel", 0.0)) * 1000.0
        rr_sv = float(g("RRshockVel", 0.0)) * 1000.0

        return {
            "timestamp": int(time.time() * 1000),
            "source": "iracing",
            "connected": True,
            "session": {
                "trackName": str(weekend.get("TrackDisplayName", "iRacing Circuit")),
                "trackConfig": str(weekend.get("TrackConfigName", "")),
                "trackLengthKm": round(track_length_km, 3),
                "trackId": parse_int_safe(weekend.get("TrackID", 0), 0),
                "subSessionId": parse_int_safe(weekend.get("SubSessionID", 0), 0),
                "seriesId": parse_int_safe(weekend.get("SeriesID", 0), 0),
                "category": norm_category,
                "isOfficial": is_official,
                "sessionBestLapTime": round(session_best_lap_time, 3),
                "sessionType": session_type_str,
                "sessionState": str(int(g("SessionState", 4))),
                "sessionTime": round(float(g("SessionTime", 0.0)), 2),
                "sessionTimeRemain": round(sess_time_remain, 2),
                "sessionTimeTotal": round(float(g("SessionTimeTotal", sess_time_remain)), 2),
                "sessionLapsRemain": sess_laps_remain if sess_laps_remain < 10000 else -1,
                "sessionLapsTotal": int(cur_session.get("SessionLaps", 0) or 0) if str(cur_session.get("SessionLaps", "")).isdigit() else 0,
                "sof": sof,
                "splits": 1,
                "timeOfDaySec": round(float(g("SessionTimeOfDay", 50400.0)), 0),
                "isInGarage": bool(g("IsInGarage", False)),
                "isOnTrack": bool(g("IsOnTrack", False)),
                "isReplay": bool(g("IsReplayPlaying", False)),
                "flags": active_flags,
                "activeFlag": primary_flag,
            },
            "weather": {
                "trackTempC": round(float(g("TrackTempCrew", g("TrackTemp", 28.0))), 1),
                "airTempC": round(float(g("AirTemp", 22.0)), 1),
                "humidityPct": round(float(g("RelativeHumidity", 0.5)) * 100.0, 0),
                "windSpeedMs": round(float(g("WindVel", 0.0)), 2),
                "windDirRad": round(float(g("WindDir", 0.0)), 3),
                "carYawRad": round(float(g("YawNorth", g("Yaw", 0.0))), 3),
                "skies": SKIES_MAP.get(int(g("Skies", 1)), "Partly Cloudy"),
                "trackWetness": WETNESS_MAP.get(int(g("TrackWetness", 1)), "Dry"),
                "precipitationPct": round(float(g("Precipitation", 0.0)) * 100.0, 0),
                "trackUsagePct": 45,
                "fogLevelPct": round(float(g("FogLevel", 0.0)) * 100.0, 0),
            },
            "player": {
                "carIdx": player_idx,
                "userId": player_user_id,
                "userName": player_driver["userName"] if player_driver else "Driver",
                "carName": player_driver["carName"] if player_driver else "iRacing Car",
                "carNumber": player_driver["carNumber"] if player_driver else "1",
                "className": player_driver["className"] if player_driver else "GT",
                "classColor": player_driver["classColor"] if player_driver else "#00d4ff",
                "position": player_driver["position"] if player_driver else 1,
                "classPosition": player_driver["classPosition"] if player_driver else 1,
                "totalCars": len(drivers),
                "totalClassCars": len(class_drivers),
                "lap": max(1, player_lap),
                "lapDistPct": round(max(0.0, player_pct), 5),
                "lapCurrentTime": round(float(g("LapCurrentLapTime", 0.0)), 3),
                "lapBestTime": round(best_lap_time, 3),
                "lapLastTime": round(last_lap_time, 3),
                "lapDeltaBest": round(float(g("LapDeltaToBestLap", 0.0)), 3),
                "lapDeltaOptimal": round(float(g("LapDeltaToOptimalLap", 0.0)), 3),
                "lapDeltaSessionBest": round(float(g("LapDeltaToSessionBestLap", 0.0)), 3),
                "incidents": parse_int_safe(g("PlayerCarMyIncidentCount", 0), 0),
                "incidentLimit": incident_limit_val,
                "iRating": player_driver["iRating"] if player_driver else 2000,
                "iRatingGain": player_driver["iRatingDelta"] if player_driver else 0,
                "licenseLevel": player_driver["licenseLevel"] if player_driver else "A 3.50",
                "licenseClass": lic_letter,
                "safetyRating": lic_sr,
                "licenseColor": player_driver["licenseColor"] if player_driver else "#2563eb",
                "speedKmh": round(speed_kmh, 1),
                "rpm": round(rpm, 0),
                "shiftRpm": round(shift_rpm, 0),
                "redlineRpm": round(redline_rpm, 0),
                "maxRpm": round(max_rpm, 0),
                "gear": int(g("Gear", 0)),
                "throttle": round(float(g("Throttle", 0.0)), 4),
                "brake": round(float(g("Brake", 0.0)), 4),
                "clutch": round(1.0 - float(g("Clutch", 1.0)), 4),
                "steeringRad": round(float(g("SteeringWheelAngle", 0.0)), 4),
                "steeringMaxRad": round(max(0.5, float(g("SteeringWheelAngleMax", 6.28)) / 2.0), 3),
                "absActive": bool(g("BrakeABSactive", False)),
                "tcActive": False,
                "brakeBias": round(brake_bias, 2),
                "tcLevel": tc_level,
                "tc2Level": int(g("dcTractionControl2", 0)),
                "absLevel": abs_level,
                "engineMap": eng_map,
                "brakeMigration": brake_migration,
                "diffPreload": diff_preload,
                "arbFront": arb_front,
                "arbRear": arb_rear,
                "latG": round(float(g("LatAccel", 0.0)) / 9.80665, 3),
                "longG": round(float(g("LongAccel", 0.0)) / 9.80665, 3),
                "vertG": round(float(g("VertAccel", 9.81)) / 9.80665, 3),
                "hasHybrid": bat_pct > 0 or p2p_count > 0 or drs_status != "inactive",
                "batteryPct": round(bat_pct, 1),
                "ersDeployMode": str(int(g("dcMGUKDeployMode", 0))),
                "ersDeployPct": round(float(g("EnergyMGU_KLapDeployPct", 0.0)) * 100.0, 1),
                "p2pCount": p2p_count,
                "p2pActive": p2p_active,
                "drsStatus": drs_status,
                "fuelLevelL": round(fuel_l, 2),
                "fuelMaxL": round(fuel_max, 1),
                "fuelPct": round(fuel_pct, 1),
                "fuelUsePerLapL": round(fuel_per_lap, 3),
                "fuelUseLastLapL": round(fuel_last_lap, 3),
                "fuelUseAvg5L": round(fuel_avg5, 3),
                "fuelLapsRemain": round(fuel_laps_remain, 2),
                "fuelToFinishL": round(fuel_to_finish, 2),
                "fuelToAddL": round(fuel_to_add, 2),
                "fuelDeltaL": round(fuel_l - fuel_to_finish, 2),
                "pitWindowOpenLap": max(1, player_lap + max(1, int(fuel_laps_remain) - 4)),
                "pitWindowCloseLap": max(1, player_lap + max(1, int(fuel_laps_remain))),
                "pitStopsRemaining": math.ceil(fuel_to_add / max(1.0, fuel_max)) if fuel_to_add > 0.5 else 0,
                "onPitRoad": bool(g("OnPitRoad", False)),
                "pitLimiterOn": pit_limiter,
                "pitSpeedLimitKmh": round(pit_speed_limit_kmh, 0),
                "pitStallDistPct": round(pit_pct, 5),
                "pitStallDistMeters": round(pit_dist_m, 1),
                "pitServiceActive": bool(g("PitstopActive", False)),
                "pitFuelFillL": round(float(g("PitSvFuel", 0.0)), 1),
                "pitChangeTyres": {
                    "fl": bool(int(g("PitSvFlags", 0)) & 0x01),
                    "fr": bool(int(g("PitSvFlags", 0)) & 0x02),
                    "rl": bool(int(g("PitSvFlags", 0)) & 0x04),
                    "rr": bool(int(g("PitSvFlags", 0)) & 0x08),
                },
                "pitOptRepairSec": round(float(g("PitOptRepairLeft", 0.0)), 1),
                "pitReqRepairSec": round(float(g("PitRepairLeft", 0.0)), 1),
                "damage": {
                    "front": min(1.0, float(g("PitRepairLeft", 0.0)) / 120.0),
                    "rear": min(1.0, float(g("PitOptRepairLeft", 0.0)) / 180.0),
                    "left": 0.0,
                    "right": 0.0,
                    "engine": 0.5 if (engine_warn & 0x01) else 0.0,
                    "aero": min(1.0, float(g("PitOptRepairLeft", 0.0)) / 150.0),
                },
                "tyres": {
                    "fl": tyre("LF"),
                    "fr": tyre("RF"),
                    "rl": tyre("LR"),
                    "rr": tyre("RR"),
                    "compound": "D",
                    "stintLaps": max(1, player_lap),
                },
                "carLeftRight": clr_state,
                "nearestAheadSec": round(min(ahead), 2) if ahead else None,
                "nearestBehindSec": round(min(behind), 2) if behind else None,
                "bottoming": {
                    "isBottoming": is_bot,
                    "frontBottoming": front_bot,
                    "rearBottoming": rear_bot,
                    "source": bot_source,
                    "frontRideHeightMm": round(front_rh, 1),
                    "rearRideHeightMm": round(rear_rh, 1),
                    "splitterRideHeightMm": splitter_rh,
                    "cornersMm": corners_mm,
                    "shockDeflMm": {
                        "fl": round(lf_sd, 1),
                        "fr": round(rf_sd, 1),
                        "rl": round(lr_sd, 1),
                        "rr": round(rr_sd, 1),
                    },
                    "onsetSpeedKmh": self.bottoming_onset_kmh,
                    "frontOnsetSpeedKmh": self.bottoming_front_onset_kmh,
                    "rearOnsetSpeedKmh": self.bottoming_rear_onset_kmh,
                    "lastBottomingSpeedKmh": self.bottoming_last_kmh,
                    "maxSpeedObservedKmh": round(self.max_speed_kmh, 1),
                    "eventCount": self.bottoming_event_count,
                    "severityPct": round(severity_pct, 0),
                    "recentEvents": list(self.bottoming_events),
                },
                "yawRateRad": round(yaw_rate, 4),
                "rakeMm": rake_mm,
                "understeerDeg": round(understeer_deg, 2),
                "shockVelMmS": {
                    "fl": round(lf_sv, 1),
                    "fr": round(rf_sv, 1),
                    "rl": round(lr_sv, 1),
                    "rr": round(rr_sv, 1),
                },
            },
            "drivers": drivers,
            "relative": relative,
            "radarCars": radar_cars,
            "lapHistory": self.lap_history,
            "rawValues": {
                "brakeBias": {"label": "Brake Bias", "value": round(brake_bias, 1), "unit": "%"},
                "tcLevel": {"label": "TC", "value": tc_level, "unit": ""},
                "absLevel": {"label": "ABS", "value": abs_level, "unit": ""},
                **(
                    {"brakeMigration": {"label": "Brake Mig", "value": brake_migration, "unit": ""}}
                    if brake_migration is not None
                    else {}
                ),
                **(
                    {"diffPreload": {"label": "Diff Preload", "value": diff_preload, "unit": ""}}
                    if diff_preload is not None
                    else {}
                ),
                **(
                    {"arbFront": {"label": "ARB Front", "value": arb_front, "unit": ""}}
                    if arb_front is not None
                    else {}
                ),
                **(
                    {"arbRear": {"label": "ARB Rear", "value": arb_rear, "unit": ""}}
                    if arb_rear is not None
                    else {}
                ),
                "oilTemp": {"label": "Oil Temp", "value": round(oil_temp, 1), "unit": "°C"},
                "waterTemp": {"label": "Water Temp", "value": round(water_temp, 1), "unit": "°C"},
                "fuelPress": {"label": "Fuel Press", "value": round(fuel_press, 2), "unit": "bar"},
                "engineMap": {"label": "Eng Map", "value": eng_map, "unit": ""},
                "rpm": {"label": "RPM", "value": int(rpm), "unit": ""},
                "voltage": {"label": "Battery", "value": round(float(g("Voltage", 13.8)), 1), "unit": "V"},
            },
        }


IRSDK_BROADCAST_PIT_COMMAND = 9
PIT_CMD_CLEAR = 0
PIT_CMD_WS = 1
PIT_CMD_FUEL = 2
PIT_CMD_LF = 3
PIT_CMD_RF = 4
PIT_CMD_LR = 5
PIT_CMD_RR = 6
PIT_CMD_CLEAR_TIRES = 7
PIT_CMD_FR = 8
PIT_CMD_CLEAR_WS = 9
PIT_CMD_CLEAR_FR = 10
PIT_CMD_CLEAR_FUEL = 11


class IRacingPitBroadcaster:
    """Dispatches official IRSDK_BROADCASTMSG pit commands to iRacing on Windows."""

    def __init__(self) -> None:
        self._msg_id = 0
        self._user32 = None
        if sys.platform == "win32":
            try:
                self._user32 = ctypes.windll.user32
                self._msg_id = int(self._user32.RegisterWindowMessageW("IRSDK_BROADCASTMSG"))
            except Exception:
                self._msg_id = 0

    def send_raw(self, pit_mode: int, var2: int = 0) -> bool:
        if not self._user32 or not self._msg_id:
            return False
        try:
            wparam = ((int(pit_mode) & 0xFFFF) << 16) | (IRSDK_BROADCAST_PIT_COMMAND & 0xFFFF)
            lparam = int(var2) & 0xFFFFFFFF
            # HWND_BROADCAST = 0xFFFF
            self._user32.SendNotifyMessageW(0xFFFF, self._msg_id, wparam, lparam)
            return True
        except Exception:
            return False

    def handle_command(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        action = str(payload.get("action", ""))
        ok = False
        if action == "clear":
            ok = self.send_raw(PIT_CMD_CLEAR, 0)
        elif action == "clear_fuel":
            ok = self.send_raw(PIT_CMD_CLEAR_FUEL, 0)
        elif action == "clear_tyres":
            ok = self.send_raw(PIT_CMD_CLEAR_TIRES, 0)
        elif action == "windshield":
            ok = self.send_raw(PIT_CMD_WS, 0)
        elif action == "fast_repair":
            ok = self.send_raw(PIT_CMD_FR, 0)
        elif action == "tyres_all":
            ok = (
                self.send_raw(PIT_CMD_LF, 0)
                and self.send_raw(PIT_CMD_RF, 0)
                and self.send_raw(PIT_CMD_LR, 0)
                and self.send_raw(PIT_CMD_RR, 0)
            )
        elif action == "fuel":
            liters = max(0, int(round(float(payload.get("liters", 0)))))
            if liters <= 0:
                ok = self.send_raw(PIT_CMD_CLEAR_FUEL, 0)
            else:
                ok = self.send_raw(PIT_CMD_FUEL, liters)
        elif action == "auto_fuel_bundle":
            liters = max(0, int(round(float(payload.get("liters", 0)))))
            tyre_policy = str(payload.get("tyrePolicy", "keep"))
            windshield = bool(payload.get("windshieldTearoff", True))
            fast_repair = bool(payload.get("fastRepair", False))
            if liters > 0:
                ok = self.send_raw(PIT_CMD_FUEL, liters)
            else:
                ok = self.send_raw(PIT_CMD_CLEAR_FUEL, 0)
            if tyre_policy == "none":
                self.send_raw(PIT_CMD_CLEAR_TIRES, 0)
            elif tyre_policy == "all":
                self.send_raw(PIT_CMD_LF, 0)
                self.send_raw(PIT_CMD_RF, 0)
                self.send_raw(PIT_CMD_LR, 0)
                self.send_raw(PIT_CMD_RR, 0)
            if windshield:
                self.send_raw(PIT_CMD_WS, 0)
            else:
                self.send_raw(PIT_CMD_CLEAR_WS, 0)
            if fast_repair:
                self.send_raw(PIT_CMD_FR, 0)
            else:
                self.send_raw(PIT_CMD_CLEAR_FR, 0)
        return {"type": "pit_ack", "action": action, "ok": ok}


def _stdin_command_loop(broadcaster: IRacingPitBroadcaster) -> None:
    try:
        for raw_line in sys.stdin:
            line = raw_line.strip()
            if not line:
                continue
            try:
                msg = json.loads(line)
                if isinstance(msg, dict) and msg.get("cmd") == "pit":
                    ack = broadcaster.handle_command(msg)
                    sys.stdout.write(json.dumps(ack) + "\n")
                    sys.stdout.flush()
            except Exception:
                continue
    except Exception:
        pass


def main() -> None:
    reader = IRacingSharedMem()
    broadcaster = IRacingPitBroadcaster()
    cmd_thread = threading.Thread(target=_stdin_command_loop, args=(broadcaster,), daemon=True)
    cmd_thread.start()

    was_connected = False
    last_status_emit = 0.0

    while True:
        frame = reader.read_frame()
        now = time.time()
        if frame is not None:
            was_connected = True
            sys.stdout.write(json.dumps({"type": "telemetry", "data": frame}) + "\n")
            sys.stdout.flush()
            time.sleep(1.0 / 60.0)
        else:
            if was_connected or (now - last_status_emit) > 2.0:
                was_connected = False
                last_status_emit = now
                sys.stdout.write(json.dumps({"type": "status", "connected": False}) + "\n")
                sys.stdout.flush()
            time.sleep(0.5)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
