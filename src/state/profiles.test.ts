import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, String(v)),
    removeItem: (k) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i) => [...mem.keys()][i] ?? null,
    get length() { return mem.size; },
  } as Storage;
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });
});

describe('player profiles', () => {
  it('keeps each player’s progress separate', async () => {
    const { useStore } = await import('./store');
    const { addProfile, dataKey, deleteProfile, switchProfile, useProfiles, MAIN } = await import('./profiles');
    expect(dataKey(MAIN)).toBe('bridge-tutor-v1');

    useStore.getState().setConvention('gerber', 'on');
    expect(useStore.getState().convOnAt.gerber).toBeGreaterThan(0);

    const p = addProfile('  Sam ');
    expect(p.name).toBe('Sam');
    switchProfile(p.id);
    expect(useProfiles.getState().current).toBe(p.id);
    expect(useStore.getState().conventions.gerber).not.toBe('on');
    useStore.getState().setConvention('drury', 'on');
    expect(localStorage.getItem(dataKey(p.id))).toContain('drury');

    switchProfile(MAIN);
    await Promise.resolve();
    expect(useStore.getState().conventions.gerber).toBe('on');
    expect(useStore.getState().conventions.drury).not.toBe('on');

    deleteProfile(MAIN);
    deleteProfile(p.id);
    expect(useProfiles.getState().profiles.map((x) => x.id)).toEqual([MAIN]);
    expect(localStorage.getItem(dataKey(p.id))).toBeNull();
  });

  it('records a level check with before and after', async () => {
    const { useStore } = await import('./store');
    const st = useStore.getState();
    st.record({ id: 'x', skill: 'open-1nt', difficulty: 1000, correct: true, placement: true });
    useStore.getState().startLevelCheck();
    expect(useStore.getState().pendingBefore).not.toBeNull();
    useStore.getState().finishSession(true);
    const s = useStore.getState();
    expect(s.levelChecks).toHaveLength(1);
    expect(s.levelChecks[0].before).toBe(s.levelChecks[0].after);
    expect(s.pendingBefore).toBeNull();
    s.finishSession(false);
    expect(useStore.getState().levelChecks).toHaveLength(1);
  });
});
