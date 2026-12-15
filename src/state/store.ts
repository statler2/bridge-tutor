import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type SkillRating, updateRating } from '../adaptive/rating';
import { type SrsCard, scheduleHit, scheduleMiss } from '../adaptive/srs';
import type { ConvStatus, SelfRating } from '../content/conventions';

export interface Attempt {
  id: string;
  skill: string;
  correct: boolean;
  at: number;
  ratingAfter: number;
}

interface State {
  placed: boolean;
  ratings: Record<string, SkillRating>;
  srs: Record<string, SrsCard>;
  seen: Record<string, number>;
  history: Attempt[];
  streak: { day: string; count: number };
  sessionsDone: number;
  /** Convention statuses; missing = default (baseline on, optional off). */
  conventions: Record<string, ConvStatus>;
  /** The user's own yes / some / no answers from the convention check. */
  selfRatings: Record<string, SelfRating>;
  /** Has the convention check been completed (or skipped)? */
  convCheckDone: boolean;
  setConvention: (id: string, status: ConvStatus) => void;
  setConventions: (patch: Record<string, ConvStatus>) => void;
  setSelfRatings: (r: Record<string, SelfRating>) => void;
  finishConvCheck: () => void;
  record: (a: { id: string; skill: string; difficulty: number; correct: boolean; placement: boolean }) => void;
  finishSession: (placement: boolean) => void;
  reset: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

const initial = {
  placed: false,
  ratings: {},
  srs: {},
  seen: {},
  history: [],
  streak: { day: '', count: 0 },
  sessionsDone: 0,
  conventions: {} as Record<string, ConvStatus>,
  selfRatings: {} as Record<string, SelfRating>,
  convCheckDone: false,
};

export const useStore = create<State>()(
  persist(
    (set) => ({
      ...initial,
      setConvention: (id, status) => set((s) => ({ conventions: { ...s.conventions, [id]: status } })),
      setConventions: (patch) => set((s) => ({ conventions: { ...s.conventions, ...patch } })),
      setSelfRatings: (r) => set({ selfRatings: r }),
      finishConvCheck: () => set({ convCheckDone: true }),
      record: ({ id, skill, difficulty, correct, placement }) =>
        set((s) => {
          const r = updateRating(s.ratings[skill], difficulty, correct ? 1 : 0, placement);
          const srs = { ...s.srs };
          if (!correct) srs[id] = scheduleMiss(srs[id], id);
          else if (srs[id]) {
            const next = scheduleHit(srs[id]);
            if (next) srs[id] = next;
            else delete srs[id];
          }
          return {
            ratings: { ...s.ratings, [skill]: r },
            srs,
            seen: { ...s.seen, [id]: Date.now() },
            history: [...s.history, { id, skill, correct, at: Date.now(), ratingAfter: r.r }].slice(-2000),
          };
        }),
      finishSession: (placement) =>
        set((s) => {
          const d = today();
          let count = s.streak.count;
          if (s.streak.day !== d) count = s.streak.day === yesterday() ? count + 1 : 1;
          return { placed: s.placed || placement, sessionsDone: s.sessionsDone + 1, streak: { day: d, count } };
        }),
      reset: () => set(initial),
    }),
    { name: 'bridge-tutor-v1' },
  ),
);

/** Overall level = evidence-weighted mean of skill ratings. */
export function overallRating(ratings: Record<string, SkillRating>): number | null {
  const vals = Object.values(ratings);
  if (!vals.length) return null;
  const w = vals.reduce((t, r) => t + Math.min(r.n, 10), 0);
  return Math.round(vals.reduce((t, r) => t + r.r * Math.min(r.n, 10), 0) / w);
}
