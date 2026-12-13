// Robot defenders.
//  * Opening lead: the textbook lead (leads.ts).
//  * Later: single-dummy Monte Carlo. The defender sees its own hand, dummy and the cards
//    played; it deals the unseen cards many ways consistent with the auction (the robot
//    bidder's picture of each hand) and with the suits each player has shown out of,
//    solves every layout double dummy and plays the card that does best on average.
//  * Puzzles use a double-dummy defender instead, which sees everything.
// Sampling is seeded from the deal and the cards played so far. A work budget (solver nodes)
// caps the number of layouts on slow positions; since node counts depend on the solver's
// cache, a replayed position can occasionally take a different (equally reasonable) card.
import { type Card, type Deal, type Hand, type Seat, SEATS, SUITS, hcp, sameSide, sortHand, suitLength } from '../cards';
import type { Auction, Contract } from '../auction';
import { seededRng, shuffle } from '../dealer';
import { picture } from '../robot';
import { type CardValue, ddAnalyse, ddNodes } from './dds';
import { type PlayState, dummyOf, legalFor, positionOf, remaining, toMove, voidsShown } from './game';
import { standardLead } from './leads';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
const key = (c: Card) => c.suit + c.rank;

/** Lowest card first: the "natural" choice among equally good cards. */
function natural(cards: Card[]): Card {
  return [...cards].sort((a, b) => a.rank - b.rank || SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit))[0];
}

/** Double-dummy defence: the card that holds declarer to the fewest tricks. */
export function ddDefend(st: PlayState): Card {
  const legal = legalFor(st);
  if (legal.length === 1) return legal[0];
  const vals = ddAnalyse(positionOf(st));
  const seat = toMove(st);
  const mine = (v: CardValue) => (sameSide(seat, 'N') ? v.ns : -v.ns);
  const best = Math.max(...vals.map(mine));
  return natural(vals.filter((v) => mine(v) === best).map((v) => v.card));
}

/** The double-dummy values of each legal card for the player on move (for hints and review). */
export function cardValues(st: PlayState): CardValue[] {
  return ddAnalyse(positionOf(st));
}

export interface DefendOptions {
  contract: Contract;
  auction: Auction | null;
  samples?: number;
  /** stop sampling once this many solver nodes have been spent (after at least 2 samples) */
  budget?: number;
}

/** Roughly a second of solving on a phone. */
export const DEFAULT_BUDGET = 1_500_000;

export function defend(st: PlayState, opts: DefendOptions): Card {
  const seat = toMove(st);
  const legal = legalFor(st);
  if (legal.length === 1) return legal[0];
  if (st.played.length === 0) return standardLead(st.deal[seat], opts.contract, opts.auction, seat).card;

  const rest = remaining(st);
  const dummy = dummyOf(st);
  const hidden: Seat[] = SEATS.filter((s) => s !== seat && s !== dummy);
  // following suit with only small, touching cards: no decision to make
  if (allEquivalent(legal, rest, st)) return natural(legal);

  const unseen: Card[] = [...rest[hidden[0]], ...rest[hidden[1]]];
  const counts = hidden.map((s) => rest[s].length);
  const voids = hidden.map((s) => voidsShown(st, s));
  const playedBy = (s: Seat) => st.played.filter((p) => p.seat === s).map((p) => p.card);
  const pics = opts.auction ? hidden.map((s) => picture(opts.auction!, s)) : null;
  const left = rest[seat].length + (st.played.length % 4 ? 1 : 0);
  const n = opts.samples ?? (left >= 11 ? 8 : left >= 8 ? 12 : 20);
  const rng = seededRng(hashString(st.played.map((p) => key(p.card)).join('') + '|' + SEATS.map((s) => st.deal[s].map(key).join('')).join('/')));

  const fits = (hands: Hand[], strict: boolean) => {
    for (let k = 0; k < 2; k++) {
      for (const v of voids[k]) if (hands[k].some((c) => c.suit === v)) return false;
      if (!strict || !pics) continue;
      const full = [...hands[k], ...playedBy(hidden[k])];
      const p = pics[k];
      const h = hcp(full);
      if (h < p.hcp[0] - 1 || h > p.hcp[1] + 1) return false;
      for (const s of SUITS) {
        const l = suitLength(full, s);
        if (l < p.len[s][0] || l > p.len[s][1]) return false;
      }
    }
    return true;
  };

  const totals = new Map<string, number>();
  let used = 0;
  const budget = opts.budget ?? DEFAULT_BUDGET;
  const startNodes = ddNodes();
  for (let i = 0; i < n; i++) {
    if (used >= 2 && ddNodes() - startNodes > budget) break;
    let hands: Hand[] | null = null;
    for (let t = 0; t < 3000 && !hands; t++) {
      const sh = shuffle(unseen, rng);
      const hs = [sortHand(sh.slice(0, counts[0])), sortHand(sh.slice(counts[0]))];
      if (fits(hs, t < 2000)) hands = hs;
    }
    if (!hands) continue;
    const deal = { ...rest } as Deal;
    hidden.forEach((s, k) => (deal[s] = hands![k]));
    const pos = { ...positionOf(st), hands: deal };
    const vals = ddAnalyse(pos);
    used++;
    for (const v of vals) {
      const def = sameSide(seat, 'N') ? v.ns : -v.ns;
      totals.set(key(v.card), (totals.get(key(v.card)) ?? 0) + def);
    }
  }
  if (!used) return natural(legal);
  let best = -Infinity;
  for (const c of legal) best = Math.max(best, totals.get(key(c)) ?? -Infinity);
  // within half a trick of the best on average counts as equal; then play naturally
  const good = legal.filter((c) => (totals.get(key(c)) ?? -Infinity) >= best - used * 0.01);
  return natural(good);
}

/** Every legal card is the same as any other: all in one suit, with nothing outstanding between them. */
function allEquivalent(legal: Card[], rest: Deal, st: PlayState): boolean {
  const suit = legal[0].suit;
  if (legal.some((c) => c.suit !== suit)) return false;
  const seat = toMove(st);
  const others = SEATS.filter((s) => s !== seat).flatMap((s) => rest[s].filter((c) => c.suit === suit));
  const lo = Math.min(...legal.map((c) => c.rank));
  const hi = Math.max(...legal.map((c) => c.rank));
  return !others.some((c) => c.rank > lo && c.rank < hi);
}

