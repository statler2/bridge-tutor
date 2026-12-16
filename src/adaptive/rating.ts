// Per-skill Elo-style rating. The user's skill rating and an item's difficulty live on
// the same scale, so P(correct) = logistic((rating − difficulty)/400).

export interface SkillRating {
  r: number;
  n: number;
  /** recent results, newest last (1 = correct) */
  recent: number[];
}

export const START_RATING = 1100;
export const TARGET_SUCCESS = 0.75;

export function pCorrect(rating: number, difficulty: number): number {
  return 1 / (1 + Math.pow(10, (difficulty - rating) / 400));
}

/** Difficulty that gives the target success probability for this rating. */
export function targetDifficulty(rating: number, p = TARGET_SUCCESS): number {
  return rating - 400 * Math.log10(p / (1 - p));
}

/** K shrinks as evidence accumulates; placement uses a large K to converge fast. */
export function kFactor(n: number, placement = false): number {
  if (placement) return 120;
  return Math.max(24, 96 / Math.sqrt(n + 1));
}

export function updateRating(
  s: SkillRating | undefined,
  difficulty: number,
  score: number,
  placement = false,
): SkillRating {
  const cur = s ?? { r: START_RATING, n: 0, recent: [] };
  const p = pCorrect(cur.r, difficulty);
  const r = Math.round(cur.r + kFactor(cur.n, placement) * (score - p));
  return { r, n: cur.n + 1, recent: [...cur.recent, score >= 0.5 ? 1 : 0].slice(-20) };
}

/** Rating bands, lowest first, with what a typical player at that level can do. */
export const LEVELS: { min: number; name: string; blurb: string }[] = [
  { min: -Infinity, name: 'Developing', blurb: 'Learning the basics: counting points, opening bids and simple replies.' },
  { min: 900, name: 'Improver', blurb: 'Sound openings and raises; getting to grips with 1NT, Stayman and transfers.' },
  { min: 1050, name: 'Intermediate', blurb: 'Knows the core system; starting on 2/1 auctions, overcalls and doubles.' },
  { min: 1200, name: 'Strong intermediate', blurb: 'Handles game-forcing auctions, competitive bidding and standard card play.' },
  { min: 1350, name: 'Advanced', blurb: 'Slam bidding, close competitive decisions and harder play problems.' },
  { min: 1500, name: 'Expert', blurb: 'Solves the hardest problems in the app most of the time.' },
];

export function levelName(r: number): string {
  return LEVELS.findLast((l) => r >= l.min)!.name;
}
