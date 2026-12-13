import {
  type Hand,
  type Suit,
  SUITS,
  hcp,
  isBalanced,
  isGoodSuit,
  lengths,
  ruleOf20,
  suitLength,
} from '../cards';
import { type Call, bid } from '../auction';
import type { RuleCtx } from './types';

export const fixed =
  (c: Call) =>
  (_h: Hand, _ctx: RuleCtx): Call =>
    c;
export const bidVar =
  (level: number, v: string) =>
  (_h: Hand, ctx: RuleCtx): Call =>
    bid(level, ctx.b[v]);

export const between = (h: Hand, lo: number, hi = 40) => {
  const p = hcp(h);
  return p >= lo && p <= hi;
};

export const len = suitLength;

export function hasFourCardMajor(h: Hand): boolean {
  return suitLength(h, 'H') >= 4 || suitLength(h, 'S') >= 4;
}

export function hasFiveCardMajor(h: Hand): boolean {
  return suitLength(h, 'H') >= 5 || suitLength(h, 'S') >= 5;
}

/** Standard American opening strength: 12+ HCP, or 11 + rule of 20. */
export function hasOpeningValues(h: Hand): boolean {
  return hcp(h) >= 12 || (hcp(h) >= 10 && ruleOf20(h));
}

/** Which one-level suit an SA opener chooses (assumes 1-suit opening is right). */
export function openingSuit(h: Hand): Suit {
  const L = lengths(h);
  // 5+ card major: longer major; with 5-5 or 6-6, spades.
  if (L.S >= 5 || L.H >= 5) {
    const longestMinor = Math.max(L.D, L.C);
    // a longer minor is opened first only when clearly longer (6m-5M with weak major is judgement; keep it simple)
    if (longestMinor > Math.max(L.S, L.H)) return L.D > L.C ? 'D' : L.C > L.D ? 'C' : 'D';
    return L.S >= L.H ? 'S' : 'H';
  }
  // no 5-card major: longer minor; 4-4 → 1D; 3-3 → 1C
  if (L.D > L.C) return 'D';
  if (L.C > L.D) return 'C';
  return L.D >= 4 ? 'D' : 'C';
}

/** Weak-two quality: 6-card suit, 5–10 HCP, good suit, no 4-card side major. */
export function weakTwoSuit(h: Hand): Suit | null {
  if (!between(h, 5, 10)) return null;
  for (const s of ['S', 'H', 'D'] as Suit[]) {
    if (suitLength(h, s) !== 6 || !isGoodSuit(h, s)) continue;
    const otherMajors = (['S', 'H'] as Suit[]).filter((m) => m !== s);
    if (otherMajors.some((m) => suitLength(h, m) >= 4)) continue;
    // no void/second 5+ suit
    if (SUITS.some((x) => x !== s && suitLength(h, x) >= 5)) continue;
    return s;
  }
  return null;
}

export function balancedOrFiveMajor(h: Hand): boolean {
  return isBalanced(h);
}

export function shortest(h: Hand, exclude: Suit[] = []): Suit {
  return SUITS.filter((s) => !exclude.includes(s)).reduce((a, b) =>
    suitLength(h, b) < suitLength(h, a) ? b : a,
  );
}

export function singletonOrVoid(h: Hand, exclude: Suit[] = []): Suit | null {
  const s = SUITS.filter((x) => !exclude.includes(x)).find((x) => suitLength(h, x) <= 1);
  return s ?? null;
}
