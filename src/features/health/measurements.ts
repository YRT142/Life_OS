export type WaterAction = { type: 'UPDATE_WATER'; delta: 1 } | { type: 'RESET_WATER' };

export function waterLimit(goal: number, mode: 'preview' | 'app') {
  return goal + (mode === 'app' ? 6 : 0);
}

export function waterAfter(count: number, limit: number, action: WaterAction) {
  if (action.type === 'RESET_WATER') return 0;
  return count >= limit ? count : Math.min(limit, count + action.delta);
}

export const sleepStep = 0.25;
export const sleepMax = 12;

export function clampSleep(hours: number) {
  if (Number.isNaN(hours)) return 0;
  return Math.round(Math.min(sleepMax, Math.max(0, hours)) / sleepStep) * sleepStep;
}

export function formatSleep(hours: number | null) {
  if (hours === null || !Number.isFinite(hours)) return 'Unlogged';
  const minutes = Math.round(Math.max(0, hours) * 60);
  return Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm';
}

// Coordinates relative to the midpoint of the arc's baseline, with screen y increasing down.
export function arcHours(x: number, y: number) {
  const angle = Math.atan2(Math.max(0, -y), -x);
  return clampSleep(sleepMax * angle / Math.PI);
}
