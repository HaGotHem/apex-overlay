export function formatLapTime(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const whole = Math.floor(secs);
  const ms = Math.floor((secs - whole) * 1000);
  if (mins > 0) {
    return `${mins}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  }
  return `${whole}.${String(ms).padStart(3, '0')}`;
}

export function formatShortLapTime(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
}

export function formatClock(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '--:--:--';
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatGap(seconds: number | null | undefined, signed = false): string {
  if (seconds == null || !Number.isFinite(seconds)) return '--';
  if (Math.abs(seconds) < 0.005) return signed ? '+0.0' : '0.0';
  const prefix = signed ? (seconds > 0 ? '+' : '-') : '';
  const abs = Math.abs(seconds);
  if (abs >= 60) {
    const mins = Math.floor(abs / 60);
    const rem = abs % 60;
    return `${prefix}${mins}:${rem.toFixed(1).padStart(4, '0')}`;
  }
  return `${prefix}${abs.toFixed(1)}`;
}

export function formatDelta(seconds: number): string {
  if (!Number.isFinite(seconds)) return '+0.00';
  const sign = seconds >= 0 ? '+' : '-';
  return `${sign}${Math.abs(seconds).toFixed(2)}`;
}

export function formatSpeed(kmh: number, units: 'metric' | 'imperial'): { value: number; unit: string } {
  if (units === 'imperial') {
    return { value: Math.round(kmh * 0.621371), unit: 'MPH' };
  }
  return { value: Math.round(kmh), unit: 'KM/H' };
}

export function formatTemp(celsius: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    return `${Math.round(celsius * 1.8 + 32)}°F`;
  }
  return `${Math.round(celsius)}°C`;
}

export function formatVolume(liters: number, units: 'metric' | 'imperial', decimals = 2): string {
  if (units === 'imperial') {
    return `${(liters * 0.264172).toFixed(decimals)} gal`;
  }
  return `${liters.toFixed(decimals)} L`;
}

export function formatPressure(kpa: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    return `${(kpa * 0.145038).toFixed(1)} psi`;
  }
  return `${kpa.toFixed(0)} kPa`;
}

export function formatIRating(ir: number): string {
  if (!ir || ir <= 0) return '0.0k';
  return `${(ir / 1000).toFixed(1)}k`;
}

export function formatGear(gear: number): string {
  if (gear < 0) return 'R';
  if (gear === 0) return 'N';
  return String(gear);
}

export function getTempColor(tempC: number): string {
  if (tempC < 55) return '#38bdf8'; // cold blue
  if (tempC < 72) return '#22d3ee'; // warming
  if (tempC <= 96) return '#22c55e'; // optimal green
  if (tempC <= 108) return '#f59e0b'; // hot amber
  return '#ef4444'; // overheating red
}

export function getWearColor(wearPct: number): string {
  if (wearPct >= 70) return '#22c55e';
  if (wearPct >= 40) return '#f59e0b';
  return '#ef4444';
}

export function getLicenseColor(license: string): string {
  const letter = license.trim().charAt(0).toUpperCase();
  switch (letter) {
    case 'P':
      return '#111827';
    case 'A':
      return '#2563eb';
    case 'B':
      return '#16a34a';
    case 'C':
      return '#eab308';
    case 'D':
      return '#f97316';
    default:
      return '#ef4444';
  }
}

export function getCardinalDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function toLocalDayKey(date: Date | number): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
