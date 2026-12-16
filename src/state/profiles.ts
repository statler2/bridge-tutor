// Player profiles: several people can use the app on one device, each with their own
// progress and convention card. The first player keeps the original storage key, so
// existing progress becomes "Player 1".
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EMPTY_PLAYER, useStore } from './store';

export interface Profile {
  id: string;
  name: string;
}

interface ProfilesState {
  profiles: Profile[];
  current: string;
}

export const MAIN = 'main';
export const dataKey = (id: string) => (id === MAIN ? 'bridge-tutor-v1' : `bridge-tutor-v1:${id}`);

export const useProfiles = create<ProfilesState>()(
  persist(() => ({ profiles: [{ id: MAIN, name: 'Player 1' }], current: MAIN }), { name: 'bridge-tutor-profiles' }),
);

/** Load a player's saved data into the app (a new player starts empty). */
export function switchProfile(id: string): void {
  useProfiles.setState({ current: id });
  const key = dataKey(id);
  if (useStore.persist.getOptions().name === key) return;
  useStore.persist.setOptions({ name: key });
  if (localStorage.getItem(key)) void useStore.persist.rehydrate();
  else useStore.setState({ ...EMPTY_PLAYER });
}

export function addProfile(name: string): Profile {
  const p = { id: `p${Date.now().toString(36)}`, name: name.trim() || 'New player' };
  useProfiles.setState((s) => ({ profiles: [...s.profiles, p] }));
  return p;
}

export function renameProfile(id: string, name: string): void {
  useProfiles.setState((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p)) }));
}

/** Delete another player and their saved progress (not the current one). */
export function deleteProfile(id: string): void {
  if (id === useProfiles.getState().current || id === MAIN) return;
  localStorage.removeItem(dataKey(id));
  useProfiles.setState((s) => ({ profiles: s.profiles.filter((p) => p.id !== id) }));
}
