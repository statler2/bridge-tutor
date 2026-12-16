import { describe, expect, it } from 'vitest';
import { lastLevelCheck, levelCheckDue, refresherDue } from './reminders';

const DAY = 86_400_000;
const now = 100 * DAY;
const base = { placed: true, history: [] as { at: number }[], levelChecks: [] as { at: number }[], conventions: {}, convOnAt: {}, refreshed: {} };
const answers = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ at: from + i }));

describe('level re-check reminder', () => {
  it('uses the last check, else the first answer', () => {
    expect(lastLevelCheck(base)).toBeNull();
    expect(lastLevelCheck({ ...base, history: answers(5, 3) })).toBe(5);
    expect(lastLevelCheck({ ...base, history: answers(5, 3), levelChecks: [{ at: 7 }, { at: 9 }] })).toBe(9);
  });

  it('is due after a month and enough practice', () => {
    const last = now - 31 * DAY;
    const s = { ...base, levelChecks: [{ at: last }], history: answers(last + 1, 40) };
    expect(levelCheckDue(s, now)).toBe(true);
    expect(levelCheckDue({ ...s, history: answers(last + 1, 39) }, now)).toBe(false);
    expect(levelCheckDue(s, last + 29 * DAY)).toBe(false);
    expect(levelCheckDue({ ...s, placed: false }, now)).toBe(false);
  });
});

describe('convention refresher', () => {
  it('suggests a convention three weeks after it was switched on, once', () => {
    const on = now - 22 * DAY;
    const s = { ...base, conventions: { gerber: 'on' as const }, convOnAt: { gerber: on } };
    expect(refresherDue(s, now)).toBe('gerber');
    expect(refresherDue(s, on + 20 * DAY)).toBeNull();
    expect(refresherDue({ ...s, refreshed: { gerber: on + DAY } }, now)).toBeNull();
    expect(refresherDue({ ...s, conventions: { gerber: 'learn' as const } }, now)).toBeNull();
  });
});
