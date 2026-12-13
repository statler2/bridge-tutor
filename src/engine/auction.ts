// Calls, auctions, legality and final-contract resolution.
import { type Seat, type Strain, SUIT_SYMBOL, nextSeat, partnerOf, sameSide } from './cards';

export type Call =
  | { type: 'bid'; level: number; strain: Strain }
  | { type: 'pass' }
  | { type: 'double' }
  | { type: 'redouble' };

export const STRAINS: readonly Strain[] = ['C', 'D', 'H', 'S', 'N'];

export const PASS: Call = { type: 'pass' };
export const DBL: Call = { type: 'double' };
export const RDBL: Call = { type: 'redouble' };
export function bid(level: number, strain: Strain): Call {
  return { type: 'bid', level, strain };
}

/** Parse "1S", "2NT", "3N", "P", "Pass", "X", "XX", "1♠" */
export function parseCall(s: string): Call {
  const t = s.trim().toUpperCase().replace('♠', 'S').replace('♥', 'H').replace('♦', 'D').replace('♣', 'C');
  if (t === 'P' || t === 'PASS') return PASS;
  if (t === 'X' || t === 'DBL') return DBL;
  if (t === 'XX' || t === 'RDBL') return RDBL;
  const m = /^([1-7])(NT|N|S|H|D|C)$/.exec(t);
  if (!m) throw new Error(`bad call ${s}`);
  return bid(Number(m[1]), (m[2] === 'NT' ? 'N' : m[2]) as Strain);
}

export function parseCalls(s: string): Call[] {
  return s
    .split(/[\s,–-]+/)
    .filter(Boolean)
    .map(parseCall);
}

export function callKey(c: Call): string {
  switch (c.type) {
    case 'bid':
      return `${c.level}${c.strain}`;
    case 'pass':
      return 'P';
    case 'double':
      return 'X';
    case 'redouble':
      return 'XX';
  }
}

export function callLabel(c: Call): string {
  switch (c.type) {
    case 'bid':
      return `${c.level}${SUIT_SYMBOL[c.strain]}`;
    case 'pass':
      return 'Pass';
    case 'double':
      return 'Dbl';
    case 'redouble':
      return 'Rdbl';
  }
}

export function sameCall(a: Call, b: Call): boolean {
  return callKey(a) === callKey(b);
}

/** Numeric order of a bid: 1C=0 … 7NT=34 */
export function bidIndex(level: number, strain: Strain): number {
  return (level - 1) * 5 + STRAINS.indexOf(strain);
}

export interface Auction {
  dealer: Seat;
  calls: Call[];
}

export function seatOfCall(a: Auction, i: number): Seat {
  return nextSeat(a.dealer, i);
}

export function nextToCall(a: Auction): Seat {
  return nextSeat(a.dealer, a.calls.length);
}

export function lastBid(a: Auction): { call: Extract<Call, { type: 'bid' }>; seat: Seat; index: number } | null {
  for (let i = a.calls.length - 1; i >= 0; i--) {
    const c = a.calls[i];
    if (c.type === 'bid') return { call: c, seat: seatOfCall(a, i), index: i };
  }
  return null;
}

export function isComplete(a: Auction): boolean {
  const n = a.calls.length;
  if (n === 4 && a.calls.every((c) => c.type === 'pass')) return true;
  if (n < 4) return false;
  return lastBid(a) !== null && a.calls.slice(-3).every((c) => c.type === 'pass');
}

/** Is the current state doubled/redoubled? Returns last non-pass call after the last bid. */
function doubleState(a: Auction): { doubled: boolean; redoubled: boolean; byIndex: number } {
  let doubled = false;
  let redoubled = false;
  let byIndex = -1;
  for (let i = a.calls.length - 1; i >= 0; i--) {
    const c = a.calls[i];
    if (c.type === 'bid') break;
    if (c.type === 'redouble' && !redoubled && !doubled) {
      redoubled = true;
      byIndex = i;
    }
    if (c.type === 'double') {
      doubled = true;
      if (byIndex < 0) byIndex = i;
      break;
    }
  }
  return { doubled, redoubled, byIndex };
}

export function isLegal(a: Auction, call: Call): boolean {
  if (isComplete(a)) return false;
  const me = nextToCall(a);
  const lb = lastBid(a);
  switch (call.type) {
    case 'pass':
      return true;
    case 'bid':
      if (call.level < 1 || call.level > 7) return false;
      return !lb || bidIndex(call.level, call.strain) > bidIndex(lb.call.level, lb.call.strain);
    case 'double': {
      if (!lb || sameSide(lb.seat, me)) return false;
      const ds = doubleState(a);
      return !ds.doubled && !ds.redoubled;
    }
    case 'redouble': {
      if (!lb || !sameSide(lb.seat, me)) return false;
      const ds = doubleState(a);
      return ds.doubled && !ds.redoubled;
    }
  }
}

export function legalCalls(a: Auction): Call[] {
  const out: Call[] = [PASS, DBL, RDBL];
  for (let l = 1; l <= 7; l++) for (const s of STRAINS) out.push(bid(l, s));
  return out.filter((c) => isLegal(a, c));
}

export interface Contract {
  level: number;
  strain: Strain;
  declarer: Seat;
  doubled: 0 | 1 | 2;
}

export function finalContract(a: Auction): Contract | null {
  const lb = lastBid(a);
  if (!lb) return null;
  const { level, strain } = lb.call;
  // declarer: first player of the declaring side to name the strain
  let declarer = lb.seat;
  for (let i = 0; i < a.calls.length; i++) {
    const c = a.calls[i];
    const s = seatOfCall(a, i);
    if (c.type === 'bid' && c.strain === strain && sameSide(s, lb.seat)) {
      declarer = s;
      break;
    }
  }
  let doubled: 0 | 1 | 2 = 0;
  for (let i = lb.index + 1; i < a.calls.length; i++) {
    if (a.calls[i].type === 'double') doubled = 1;
    if (a.calls[i].type === 'redouble') doubled = 2;
  }
  return { level, strain, declarer, doubled };
}

export function contractLabel(c: Contract | null): string {
  if (!c) return 'Passed out';
  return `${c.level}${SUIT_SYMBOL[c.strain]}${c.doubled === 1 ? 'X' : c.doubled === 2 ? 'XX' : ''} by ${c.declarer}`;
}

/** Seat that opened the bidding, or null. */
export function opener(a: Auction): Seat | null {
  const i = a.calls.findIndex((c) => c.type === 'bid');
  return i < 0 ? null : seatOfCall(a, i);
}

/** Calls made by one seat, in order. */
export function callsBy(a: Auction, seat: Seat): Call[] {
  return a.calls.filter((_, i) => seatOfCall(a, i) === seat);
}

export { partnerOf };

// ---------- Scoring ----------

export function isVulnerable(seat: Seat, vul: 'None' | 'NS' | 'EW' | 'All'): boolean {
  if (vul === 'All') return true;
  if (vul === 'None') return false;
  return vul.includes(seat);
}

/** Duplicate score for declarer's side. */
export function scoreContract(c: Contract, tricks: number, vul: boolean): number {
  const need = c.level + 6;
  const mult = c.doubled === 2 ? 4 : c.doubled === 1 ? 2 : 1;
  if (tricks >= need) {
    const per = c.strain === 'C' || c.strain === 'D' ? 20 : 30;
    let trickScore = per * c.level + (c.strain === 'N' ? 10 : 0);
    trickScore *= mult;
    let score = trickScore;
    score += trickScore >= 100 ? (vul ? 500 : 300) : 50;
    if (c.level === 6) score += vul ? 750 : 500;
    if (c.level === 7) score += vul ? 1500 : 1000;
    if (c.doubled) score += 50 * c.doubled;
    const over = tricks - need;
    if (c.doubled === 0) score += over * per;
    else score += over * (vul ? 200 : 100) * c.doubled;
    return score;
  }
  const down = need - tricks;
  if (c.doubled === 0) return -down * (vul ? 100 : 50);
  let pen = 0;
  for (let i = 1; i <= down; i++) {
    if (vul) pen += i === 1 ? 200 : 300;
    else pen += i === 1 ? 100 : i <= 3 ? 200 : 300;
  }
  return -pen * (c.doubled === 2 ? 2 : 1);
}
