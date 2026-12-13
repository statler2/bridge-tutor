// Core card model: suits, ranks, hands, deals and hand-evaluation helpers.

export type Suit = 'S' | 'H' | 'D' | 'C';
export type Strain = Suit | 'N';
export type Seat = 'N' | 'E' | 'S' | 'W';

export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];
export const SEATS: readonly Seat[] = ['N', 'E', 'S', 'W'];
export const RANKS = 'AKQJT98765432';

/** rank 14 = Ace … 2 = deuce */
export interface Card {
  suit: Suit;
  rank: number;
}

export type Hand = Card[];
export type Deal = Record<Seat, Hand>;

export const SUIT_SYMBOL: Record<Strain, string> = { S: '♠', H: '♥', D: '♦', C: '♣', N: 'NT' };
export const SUIT_NAME: Record<Strain, string> = {
  S: 'spades',
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
  N: 'notrump',
};
export const SEAT_NAME: Record<Seat, string> = { N: 'North', E: 'East', S: 'South', W: 'West' };

export function rankChar(rank: number): string {
  return RANKS[14 - rank];
}
export function rankFromChar(ch: string): number {
  const i = RANKS.indexOf(ch.toUpperCase() === '1' ? 'T' : ch.toUpperCase());
  if (i < 0) throw new Error(`bad rank ${ch}`);
  return 14 - i;
}
export function cardLabel(c: Card): string {
  return SUIT_SYMBOL[c.suit] + (c.rank === 10 ? '10' : rankChar(c.rank));
}
export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

export function nextSeat(s: Seat, n = 1): Seat {
  return SEATS[(SEATS.indexOf(s) + n) % 4];
}
export function partnerOf(s: Seat): Seat {
  return nextSeat(s, 2);
}
export function sameSide(a: Seat, b: Seat): boolean {
  return a === b || partnerOf(a) === b;
}

export function fullDeck(): Card[] {
  const d: Card[] = [];
  for (const suit of SUITS) for (let r = 14; r >= 2; r--) d.push({ suit, rank: r });
  return d;
}

/** Sort: spades, hearts, diamonds, clubs; high to low. */
export function sortHand(h: Hand): Hand {
  return [...h].sort((a, b) =>
    a.suit === b.suit ? b.rank - a.rank : SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit),
  );
}

export function suitCards(h: Hand, s: Suit): Card[] {
  return sortHand(h.filter((c) => c.suit === s));
}

/**
 * Parse compact hand notation "AKJ5.Q72.T93.K84" (S.H.D.C) — '-' or '' for void.
 */
export function parseHand(str: string): Hand {
  const parts = str.trim().split('.');
  if (parts.length !== 4) throw new Error(`hand needs 4 suits: ${str}`);
  const h: Hand = [];
  parts.forEach((p, i) => {
    const clean = p.replace(/-/g, '').replace(/10/g, 'T');
    for (const ch of clean) h.push({ suit: SUITS[i], rank: rankFromChar(ch) });
  });
  return sortHand(h);
}

export function handToString(h: Hand): string {
  return SUITS.map((s) =>
    suitCards(h, s)
      .map((c) => rankChar(c.rank))
      .join(''),
  ).join('.');
}

/** Parse a PBN-style deal "N:hand hand hand hand" (clockwise from the first seat). */
export function parseDeal(str: string): Deal {
  const [first, rest] = str.split(':');
  const hands = rest.trim().split(/\s+/);
  const deal = {} as Deal;
  let seat = first as Seat;
  for (const h of hands) {
    deal[seat] = parseHand(h);
    seat = nextSeat(seat);
  }
  return deal;
}

export function dealToString(d: Deal): string {
  return 'N:' + SEATS.map((s) => handToString(d[s])).join(' ');
}

// ---------- Evaluation ----------

const HCP_VALUE: Record<number, number> = { 14: 4, 13: 3, 12: 2, 11: 1 };

export function hcp(h: Hand): number {
  return h.reduce((t, c) => t + (HCP_VALUE[c.rank] ?? 0), 0);
}

export function suitLength(h: Hand, s: Suit): number {
  return h.filter((c) => c.suit === s).length;
}

export function lengths(h: Hand): Record<Suit, number> {
  return { S: suitLength(h, 'S'), H: suitLength(h, 'H'), D: suitLength(h, 'D'), C: suitLength(h, 'C') };
}

/** Pattern sorted descending, e.g. [5,3,3,2] */
export function pattern(h: Hand): number[] {
  return SUITS.map((s) => suitLength(h, s)).sort((a, b) => b - a);
}

export function isBalanced(h: Hand): boolean {
  const p = pattern(h).join('');
  return p === '4333' || p === '4432' || p === '5332';
}

/** Semi-balanced additionally allows 5422 and 6322. */
export function isSemiBalanced(h: Hand): boolean {
  const p = pattern(h).join('');
  return isBalanced(h) || p === '5422' || p === '6322';
}

export function hasCard(h: Hand, suit: Suit, rank: number): boolean {
  return h.some((c) => c.suit === suit && c.rank === rank);
}

/** Honours among top three (A, K, Q) in a suit. */
export function topHonours(h: Hand, s: Suit, top = 3): number {
  return h.filter((c) => c.suit === s && c.rank > 14 - top).length;
}

/** "Good" suit: 2 of top 3 honours, or 3 of top 5. */
export function isGoodSuit(h: Hand, s: Suit): boolean {
  return topHonours(h, s, 3) >= 2 || topHonours(h, s, 5) >= 3;
}

export function hasStopper(h: Hand, s: Suit): boolean {
  const len = suitLength(h, s);
  return (
    hasCard(h, s, 14) ||
    (hasCard(h, s, 13) && len >= 2) ||
    (hasCard(h, s, 12) && len >= 3) ||
    (hasCard(h, s, 11) && len >= 4)
  );
}

/** Losing trick count (classic: max 3 per suit, count missing A/K/Q among top cards). */
export function losingTricks(h: Hand): number {
  let total = 0;
  for (const s of SUITS) {
    const cards = suitCards(h, s);
    const n = Math.min(cards.length, 3);
    // A is a winner in any length, K needs length >= 2, Q needs length >= 3
    let losers = n;
    if (n >= 1 && cards.some((c) => c.rank === 14)) losers--;
    if (n >= 2 && cards.some((c) => c.rank === 13)) losers--;
    if (n >= 3 && cards.some((c) => c.rank === 12)) losers--;
    total += losers;
  }
  return total;
}

/** Length points: +1 for each card over four in any suit. */
export function lengthPoints(h: Hand): number {
  return SUITS.reduce((t, s) => t + Math.max(0, suitLength(h, s) - 4), 0);
}

/** Dummy (support) points when raising partner's suit: void 5 (3 with 3-card support), singleton 3, doubleton 1. */
export function supportPoints(h: Hand, trump: Suit): number {
  const support = suitLength(h, trump);
  let pts = hcp(h);
  for (const s of SUITS) {
    if (s === trump) continue;
    const len = suitLength(h, s);
    if (len === 0) pts += support >= 4 ? 5 : 3;
    else if (len === 1) pts += support >= 4 ? 3 : 2;
    else if (len === 2) pts += 1;
  }
  return pts;
}

/** Rule of 20: HCP + length of two longest suits >= 20 */
export function ruleOf20(h: Hand): boolean {
  const p = pattern(h);
  return hcp(h) + p[0] + p[1] >= 20;
}

export function longestSuit(h: Hand, among: readonly Suit[] = SUITS): Suit {
  let best = among[0];
  for (const s of among) {
    const d = suitLength(h, s) - suitLength(h, best);
    // ties: higher-ranking for 5-5/6-6; caller handles 4-4 minors etc.
    if (d > 0) best = s;
  }
  return best;
}

/** Quick tricks: AK=2, AQ=1.5, A=1, KQ=1, Kx=0.5 */
export function quickTricks(h: Hand): number {
  let qt = 0;
  for (const s of SUITS) {
    const a = hasCard(h, s, 14);
    const k = hasCard(h, s, 13);
    const q = hasCard(h, s, 12);
    const len = suitLength(h, s);
    if (a && k) qt += 2;
    else if (a && q) qt += 1.5;
    else if (a) qt += 1;
    else if (k && q) qt += 1;
    else if (k && len >= 2) qt += 0.5;
  }
  return qt;
}
