// When to suggest a level re-check or a convention refresher.
import type { ConvStatus } from '../content/conventions';
import { OPTIONAL_INFO } from '../content/conventions';

const DAY = 86_400_000;
export const RECHECK_DAYS = 30;
export const RECHECK_MIN_PROBLEMS = 40;
export const REFRESH_DAYS = 21;

interface Slice {
  placed: boolean;
  history: { at: number }[];
  levelChecks: { at: number }[];
  conventions: Record<string, ConvStatus>;
  convOnAt: Record<string, number>;
  refreshed: Record<string, number>;
}

/** When the level was last measured (the last check, else the first problem answered). */
export function lastLevelCheck(s: Slice): number | null {
  return s.levelChecks.at(-1)?.at ?? s.history[0]?.at ?? null;
}

/** A re-check is due a month after the last one, once enough practice has happened since. */
export function levelCheckDue(s: Slice, now = Date.now()): boolean {
  const last = lastLevelCheck(s);
  if (!s.placed || last === null) return false;
  const since = s.history.filter((h) => h.at > last).length;
  return now - last >= RECHECK_DAYS * DAY && since >= RECHECK_MIN_PROBLEMS;
}

/** The first convention switched on at least three weeks ago that hasn't had its refresher. */
export function refresherDue(s: Slice, now = Date.now()): string | null {
  for (const c of OPTIONAL_INFO) {
    const on = s.convOnAt[c.id];
    if (s.conventions[c.id] !== 'on' || !on) continue;
    if ((s.refreshed[c.id] ?? 0) > on) continue;
    if (now - on >= REFRESH_DAYS * DAY) return c.id;
  }
  return null;
}
