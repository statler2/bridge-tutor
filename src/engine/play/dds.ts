// Double-dummy solver.
//
// Boolean alpha-beta ("can North-South take at least n of the remaining tricks?"), wrapped
// in a binary search for the exact value. What makes it fast enough for a phone:
//  * equivalent cards (touching once played cards are removed) are searched once;
//  * quick-trick and top-trump bounds cut off obvious positions;
//  * a transposition table at trick starts, using *partition search*: every result
//    records which top cards of each suit actually decided a trick. The stored result
//    then also holds for any position with the same suit lengths per hand and the same
//    owners of those top cards, whatever the small cards are;
//  * the best lead found is remembered and tried first next time.
// Pure and deterministic; the UI runs it in a Web Worker (worker.ts / client.ts).
import { type Card, type Deal, type Seat, type Strain, type Suit, SEATS, SUITS } from '../cards';

/** Seats 0..3 = N E S W (clockwise); suits 0..3 = S H D C; trump 4 = notrump; ranks are bits 0..12. */
const seatIdx = (s: Seat) => SEATS.indexOf(s);
const suitIdx = (s: Suit) => SUITS.indexOf(s);
const isNS = (seat: number) => (seat & 1) === 0;

const bit = (rank: number) => 1 << (rank - 2);
const highBit = (m: number) => 31 - Math.clz32(m);
const popcount = (m: number) => {
  m = m - ((m >>> 1) & 0x55555555);
  m = (m & 0x33333333) + ((m >>> 2) & 0x33333333);
  return (Math.imul((m + (m >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) as number;
};
/** No requirement on a suit (threshold above every rank). */
const NONE = 13;

export interface PlayPosition {
  /** remaining cards in each hand */
  hands: Deal;
  trump: Strain;
  /** who led (or is to lead) the current trick */
  leader: Seat;
  /** cards already played to the current trick, in order from the leader */
  trick: Card[];
}

export interface CardValue {
  card: Card;
  /** North-South tricks from this position (current trick included) if this card is played */
  ns: number;
}

const HEAD_BITS = 18;
const POOL = 1 << 19;
const ES = 12;

export class Solver {
  private h = new Int32Array(16); // seat*4 + suit → rank mask
  private trump = 4;
  // the current trick of each depth, indexed by tricksLeft*4 + position in trick
  private tSuit = new Int8Array(14 * 4);
  private tRank = new Int8Array(14 * 4);
  // move buffers per node slot
  private mv = new Int16Array(80 * 16);
  private ms = new Int16Array(80 * 16);
  // requirement per node slot: for each suit, the lowest rank bit whose owner mattered
  private R = new Int8Array(80 * 4);
  private qT = new Int8Array(4);
  private qT2 = new Int8Array(4);

  // partition-search transposition table: buckets by (leader, lengths), chained entries
  private heads = new Int32Array(1 << HEAD_BITS).fill(-1);
  // entries, one record of ES ints each: next, sigMask, sigValue, lenA, lenB, leader, k,
  // seq×4 (owners of the specified top cards, 2 bits each with a sentinel), lb | ub<<8 | move<<16
  private E = new Int32Array(POOL * ES);
  private topsAt = new Int32Array(80);
  private used = 0;
  private ttTrump = -1;
  // scratch for the current trick start
  // per slot: owner codes and cards remaining per suit at that trick start
  private codeAt = new Int32Array(80 * 4);
  private lenAt = new Int8Array(80 * 4);
  private cut = -1;
  nodes = 0;

  /** NS tricks (out of those remaining, current trick included). */
  solve(pos: PlayPosition): number {
    const { leader, i, left } = this.load(pos);
    return this.value(leader, i, left, 0, left);
  }

  /** Every card the player on move may legally play, with the resulting NS tricks. */
  analyse(pos: PlayPosition): CardValue[] {
    const { leader, i, left } = this.load(pos);
    const seat = (leader + i) & 3;
    const slot = 79;
    const n = this.genMoves(seat, leader, i, left, slot, false);
    const reps: number[] = [];
    for (let k = 0; k < n; k++) reps.push(this.mv[slot * 16 + k]);
    const best = this.value(leader, i, left, 0, left);
    const maxSide = isNS(seat);
    const out: CardValue[] = [];
    const base = left * 4 + i;
    for (const m of reps) {
      const s = m >> 4;
      const r = m & 15;
      const eq = this.equivalents(seat, s, r, i, left);
      this.h[seat * 4 + s] &= ~(1 << r);
      this.tSuit[base] = s;
      this.tRank[base] = r;
      let v: number;
      if (maxSide) v = this.after(leader, i, left, best) ? best : this.afterValue(leader, i, left, 0, best - 1);
      else v = !this.after(leader, i, left, best + 1) ? best : this.afterValue(leader, i, left, best + 1, left);
      this.h[seat * 4 + s] |= 1 << r;
      for (const c of eq) out.push({ card: { suit: SUITS[s], rank: c + 2 }, ns: v });
    }
    return out;
  }

  // ---------- setup ----------

  private load(pos: PlayPosition): { leader: number; i: number; left: number } {
    this.h.fill(0);
    let cards = 0;
    for (const seat of SEATS)
      for (const c of pos.hands[seat]) {
        this.h[seatIdx(seat) * 4 + suitIdx(c.suit)] |= bit(c.rank);
        cards++;
      }
    const trump = pos.trump === 'N' ? 4 : suitIdx(pos.trump);
    if (trump !== this.ttTrump || this.used > POOL - 1000) this.clearTT();
    this.ttTrump = trump;
    this.trump = trump;
    const i = pos.trick.length;
    const left = Math.ceil((cards + i) / 4);
    for (let k = 0; k < i; k++) {
      this.tSuit[left * 4 + k] = suitIdx(pos.trick[k].suit);
      this.tRank[left * 4 + k] = pos.trick[k].rank - 2;
    }
    return { leader: seatIdx(pos.leader), i, left };
  }

  private clearTT() {
    this.heads.fill(-1);
    this.used = 0;
  }

  private value(leader: number, i: number, left: number, lo: number, hi: number): number {
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (i === 0 ? this.trickStart(leader, mid, left) : this.move(leader, i, mid, left)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  private afterValue(leader: number, i: number, left: number, lo: number, hi: number): number {
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.after(leader, i, left, mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  // ---------- search ----------

  private slotStart(left: number) {
    return (13 - left) * 5;
  }

  /** Search once a card has been placed at position i; the result's requirement lands in slot(i)+1. */
  private after(leader: number, i: number, left: number, need: number): boolean {
    if (i < 3) return this.move(leader, i + 1, need, left);
    // trick complete
    const b = left * 4;
    let ws = this.tSuit[b];
    let wr = this.tRank[b];
    let w = 0;
    for (let k = 1; k < 4; k++) {
      const s = this.tSuit[b + k];
      const r = this.tRank[b + k];
      if (s === ws) {
        if (r > wr) {
          wr = r;
          w = k;
        }
      } else if (s === this.trump) {
        ws = s;
        wr = r;
        w = k;
      }
    }
    const winner = (leader + w) & 3;
    const res = this.trickStart(winner, need - (isNS(winner) ? 1 : 0), left - 1);
    // the winning card's rank mattered if it beat another card of its suit
    let contested = false;
    for (let k = 0; k < 4; k++) if (k !== w && this.tSuit[b + k] === ws) contested = true;
    if (contested) {
      const o = this.slotStart(left - 1) * 4 + ws;
      if (this.R[o] > wr) this.R[o] = wr;
    }
    return res;
  }

  private setReq(slot: number, src: Int8Array | null) {
    const o = slot * 4;
    for (let s = 0; s < 4; s++) this.R[o + s] = src ? src[s] : NONE;
  }

  private trickStart(leader: number, need: number, left: number): boolean {
    const slot = this.slotStart(left);
    if (need <= 0 || need > left) {
      this.setReq(slot, null);
      return need <= 0;
    }
    this.nodes++;
    const h = this.h;
    // owner codes and lengths per suit, lengths per hand
    let lenA = 0;
    let lenB = 0;
    for (let s = 0; s < 4; s++) {
      const u = h[s] | h[4 + s] | h[8 + s] | h[12 + s];
      let code = 1;
      let m = u;
      while (m) {
        const b = highBit(m);
        m ^= 1 << b;
        const bb = 1 << b;
        code = (code << 2) | (h[s] & bb ? 0 : h[4 + s] & bb ? 1 : h[8 + s] & bb ? 2 : 3);
      }
      this.codeAt[slot * 4 + s] = code;
      this.lenAt[slot * 4 + s] = popcount(u);
      for (let p = 0; p < 4; p++) {
        const l = popcount(h[p * 4 + s]);
        if (s < 2) lenA |= l << (s * 16 + p * 4);
        else lenB |= l << ((s - 2) * 16 + p * 4);
      }
    }
    // owner of the top card of each suit: a quick filter for entries
    let tops = 0;
    for (let s = 0; s < 4; s++) {
      const l = this.lenAt[slot * 4 + s];
      if (l) tops |= ((this.codeAt[slot * 4 + s] >>> (2 * (l - 1))) & 3) << (s * 2);
    }
    this.topsAt[slot] = tops;
    let hash = Math.imul(lenA ^ 0x9e3779b9, 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 15) ^ lenB, 0xc2b2ae35);
    hash = Math.imul(hash ^ (hash >>> 13) ^ leader, 0x27d4eb2f);
    hash = (hash ^ (hash >>> 16)) & ((1 << HEAD_BITS) - 1);

    // lookup
    let hint = -1;
    const E = this.E;
    let prev = -1;
    for (let e = this.heads[hash]; e >= 0; prev = e, e = E[e * ES]) {
      const o = e * ES;
      if ((tops & E[o + 1]) !== E[o + 2] || E[o + 3] !== lenA || E[o + 4] !== lenB || E[o + 5] !== leader) continue;
      if (!this.matches(o, slot)) continue;
      const bd = E[o + 11];
      const lb = bd & 255;
      const ub = (bd >> 8) & 255;
      if (lb >= need || ub < need) {
        this.reqFromEntry(slot, o);
        if (prev >= 0) {
          // move to the front of the chain
          E[prev * ES] = E[o];
          E[o] = this.heads[hash];
          this.heads[hash] = e;
        }
        return lb >= need;
      }
      if (hint < 0) hint = (bd >> 16) - 1;
    }

    let res: boolean;
    let move = -1;
    const qt = this.quickTricks(leader, left); // fills qT
    const sure = this.sureForOpponents(leader); // fills qT2
    if (isNS(leader) ? qt >= need : left - qt < need) {
      res = isNS(leader);
      this.setReq(slot, this.qT);
    } else if (isNS(leader) ? left - sure < need : sure >= need) {
      res = !isNS(leader);
      this.setReq(slot, this.qT2);
    } else if (left === 1) {
      res = this.lastTrick(leader, need, slot);
    } else {
      this.cut = -1;
      res = this.move(leader, 0, need, left, hint);
      move = this.cut;
      const o = slot * 4;
      for (let s = 0; s < 4; s++) this.R[o + s] = this.R[o + 4 + s];
    }
    this.store(hash, lenA, lenB, leader, slot, need, res, left, move);
    return res;
  }

  private lastTrick(leader: number, need: number, slot: number): boolean {
    const h = this.h;
    const b = 4;
    for (let k = 0; k < 4; k++) {
      const seat = (leader + k) & 3;
      for (let s = 0; s < 4; s++)
        if (h[seat * 4 + s]) {
          this.tSuit[b + k] = s;
          this.tRank[b + k] = highBit(h[seat * 4 + s]);
        }
    }
    let ws = this.tSuit[b];
    let wr = this.tRank[b];
    let w = 0;
    for (let k = 1; k < 4; k++) {
      const s = this.tSuit[b + k];
      const r = this.tRank[b + k];
      if (s === ws ? r > wr : s === this.trump) {
        ws = s;
        wr = r;
        w = k;
      }
    }
    this.setReq(slot, null);
    let contested = false;
    for (let k = 0; k < 4; k++) if (k !== w && this.tSuit[b + k] === ws) contested = true;
    if (contested) this.R[slot * 4 + ws] = wr;
    return isNS((leader + w) & 3) ? need <= 1 : need <= 0;
  }

  /** Does entry e's pattern (top cards per suit) match the current position? */
  private matches(o: number, slot: number): boolean {
    const k = this.E[o + 6];
    for (let s = 0; s < 4; s++) {
      const ks = (k >>> (s * 4)) & 15;
      if (!ks) continue;
      const top = this.codeAt[slot * 4 + s] >>> (2 * (this.lenAt[slot * 4 + s] - ks));
      if (top !== this.E[o + 7 + s]) return false;
    }
    return true;
  }

  /** Convert an entry's "top k cards" into rank thresholds in the current position. */
  private reqFromEntry(slot: number, eo: number) {
    const k = this.E[eo + 6];
    const o = slot * 4;
    for (let s = 0; s < 4; s++) {
      const ks = (k >>> (s * 4)) & 15;
      if (!ks) {
        this.R[o + s] = NONE;
        continue;
      }
      let u = this.h[s] | this.h[4 + s] | this.h[8 + s] | this.h[12 + s];
      for (let j = 1; j < ks; j++) u ^= 1 << highBit(u);
      this.R[o + s] = highBit(u);
    }
  }

  private store(hash: number, lenA: number, lenB: number, leader: number, slot: number, need: number, res: boolean, left: number, move: number) {
    // pattern: number of remaining cards at or above each suit's threshold
    let k = 0;
    const o = slot * 4;
    const seqs = [0, 0, 0, 0];
    let sigM = 0;
    for (let s = 0; s < 4; s++) {
      const t = this.R[o + s];
      const u = this.h[s] | this.h[4 + s] | this.h[8 + s] | this.h[12 + s];
      if (!u) continue;
      if (t >= NONE) continue;
      const ks = popcount(u >>> t);
      if (!ks) continue;
      k |= ks << (s * 4);
      sigM |= 3 << (s * 2);
      seqs[s] = this.codeAt[o + s] >>> (2 * (this.lenAt[o + s] - ks));
    }
    const E = this.E;
    const sigV = this.topsAt[slot] & sigM;
    for (let e = this.heads[hash]; e >= 0; e = E[e * ES]) {
      const q = e * ES;
      if (E[q + 6] !== k || E[q + 1] !== sigM || E[q + 2] !== sigV || E[q + 3] !== lenA || E[q + 4] !== lenB || E[q + 5] !== leader) continue;
      if (E[q + 7] !== seqs[0] || E[q + 8] !== seqs[1] || E[q + 9] !== seqs[2] || E[q + 10] !== seqs[3]) continue;
      const bd = E[q + 11];
      let lb = bd & 255;
      let ub = (bd >> 8) & 255;
      let mv = (bd >> 16) - 1;
      if (res) lb = Math.max(lb, need);
      else ub = Math.min(ub, need - 1);
      if (move >= 0) mv = move;
      E[q + 11] = lb | (ub << 8) | ((mv + 1) << 16);
      return;
    }
    if (this.used >= POOL) {
      // full: start again (entries are only a cache)
      this.clearTT();
    }
    const e = this.used++;
    const q = e * ES;
    E[q + 1] = sigM;
    E[q + 2] = sigV;
    E[q + 3] = lenA;
    E[q + 4] = lenB;
    E[q + 5] = leader;
    E[q + 6] = k;
    for (let s = 0; s < 4; s++) E[q + 7 + s] = seqs[s];
    E[q + 11] = (res ? need : 0) | ((res ? left : need - 1) << 8) | ((move + 1) << 16);
    E[q] = this.heads[hash];
    this.heads[hash] = e;
  }

  /** card i of the current trick (led by `leader`) is to be played */
  private move(leader: number, i: number, need: number, left: number, hint = -1): boolean {
    const seat = (leader + i) & 3;
    const slot = this.slotStart(left) + i + 1;
    const n = this.genMoves(seat, leader, i, left, slot, true);
    if (hint >= 0) this.promote(seat, slot, n, hint);
    const max = isNS(seat);
    const base = left * 4 + i;
    const o = slot * 4;
    const child = o + 4;
    for (let s = 0; s < 4; s++) this.R[o + s] = NONE;
    for (let k = 0; k < n; k++) {
      const m = this.mv[slot * 16 + k];
      const s = m >> 4;
      const r = m & 15;
      this.h[seat * 4 + s] ^= 1 << r;
      this.tSuit[base] = s;
      this.tRank[base] = r;
      const v = this.after(leader, i, left, need);
      this.h[seat * 4 + s] ^= 1 << r;
      if (v === max) {
        for (let q = 0; q < 4; q++) this.R[o + q] = this.R[child + q];
        if (i === 0) this.cut = this.relative(s, r);
        return v;
      }
      for (let q = 0; q < 4; q++) if (this.R[child + q] < this.R[o + q]) this.R[o + q] = this.R[child + q];
    }
    return !max;
  }

  /** a lead encoded as suit*16 + number of remaining cards above it in the suit */
  private relative(s: number, r: number): number {
    const u = this.h[s] | this.h[4 + s] | this.h[8 + s] | this.h[12 + s];
    return s * 16 + popcount(u >>> (r + 1));
  }

  /** move the hinted lead (or the representative of its run) to the front */
  private promote(seat: number, slot: number, n: number, hint: number) {
    const s = hint >> 4;
    const m = this.h[seat * 4 + s];
    if (!m) return;
    const u = this.h[s] | this.h[4 + s] | this.h[8 + s] | this.h[12 + s];
    let x = u;
    for (let k = 0; k < (hint & 15) && x; k++) x ^= 1 << highBit(x);
    if (!x) return;
    let b = highBit(x);
    if (!(m & (1 << b))) return;
    for (let q = b - 1; q >= 0; q--) {
      if (!(u & (1 << q))) continue;
      if (!(m & (1 << q))) break;
      b = q;
    }
    const want = (s << 4) | b;
    const off = slot * 16;
    for (let k = 0; k < n; k++) {
      if (this.mv[off + k] !== want) continue;
      for (let j = k; j > 0; j--) {
        this.mv[off + j] = this.mv[off + j - 1];
        this.ms[off + j] = this.ms[off + j - 1];
      }
      this.mv[off] = want;
      return;
    }
  }

  /** mask of cards of suit s already played to the current trick */
  private trickMask(s: number, i: number, left: number): number {
    let m = 0;
    for (let k = 0; k < i; k++) if (this.tSuit[left * 4 + k] === s) m |= 1 << this.tRank[left * 4 + k];
    return m;
  }

  /** Representative cards (lowest of each run of equivalent cards), scored and sorted. */
  private genMoves(seat: number, leader: number, i: number, left: number, slot: number, order: boolean): number {
    const h = this.h;
    const off = slot * 16;
    let n = 0;
    const leadSuit = i > 0 ? this.tSuit[left * 4] : -1;
    const follow = i > 0 && h[seat * 4 + leadSuit] !== 0;
    let ws = -1;
    let wr = -1;
    let wk = -1;
    if (i > 0) {
      ws = this.tSuit[left * 4];
      wr = this.tRank[left * 4];
      wk = 0;
      for (let k = 1; k < i; k++) {
        const s = this.tSuit[left * 4 + k];
        const r = this.tRank[left * 4 + k];
        if (s === ws ? r > wr : s === this.trump) {
          ws = s;
          wr = r;
          wk = k;
        }
      }
    }
    const partnerWinning = i > 0 && ((leader + wk) & 3) === ((seat + 2) & 3);
    for (let s = 0; s < 4; s++) {
      if (follow && s !== leadSuit) continue;
      const m = h[seat * 4 + s];
      if (!m) continue;
      const u = h[s] | h[4 + s] | h[8 + s] | h[12 + s] | (i ? this.trickMask(s, i, left) : 0);
      const len = popcount(m);
      let x = u;
      let inRun = false;
      let rep = 0;
      let topRun = true;
      let isTop = false;
      for (;;) {
        const b = x ? highBit(x) : -1;
        if (b >= 0 && m & (1 << b)) {
          if (!inRun) isTop = topRun;
          inRun = true;
          rep = b;
        } else {
          if (inRun) {
            this.mv[off + n] = (s << 4) | rep;
            this.ms[off + n] = order ? this.score(seat, s, rep, isTop, len, i, leadSuit, ws, wr, partnerWinning, i === 3, follow) : 0;
            n++;
            inRun = false;
          }
          topRun = false;
          if (b < 0) break;
        }
        x ^= 1 << b;
      }
    }
    if (order) {
      for (let a = 1; a < n; a++) {
        const v = this.mv[off + a];
        const sc = this.ms[off + a];
        let b = a - 1;
        while (b >= 0 && this.ms[off + b] < sc) {
          this.mv[off + b + 1] = this.mv[off + b];
          this.ms[off + b + 1] = this.ms[off + b];
          b--;
        }
        this.mv[off + b + 1] = v;
        this.ms[off + b + 1] = sc;
      }
    }
    return n;
  }

  private score(
    seat: number,
    s: number,
    r: number,
    isTop: boolean,
    len: number,
    i: number,
    leadSuit: number,
    ws: number,
    wr: number,
    partnerWinning: boolean,
    lastToPlay: boolean,
    follow: boolean,
  ): number {
    const h = this.h;
    const pd = (seat + 2) & 3;
    const trump = this.trump;
    if (i === 0) {
      const lho = (seat + 1) & 3;
      const rho = (seat + 3) & 3;
      let sc: number;
      if (isTop) sc = 100 + r;
      else {
        const u = h[s] | h[4 + s] | h[8 + s] | h[12 + s];
        if (h[pd * 4 + s] & (1 << highBit(u))) sc = 85 - r;
        else sc = 50 - r + len;
      }
      if (trump < 4 && s !== trump) {
        const lhoRuff = !h[lho * 4 + s] && h[lho * 4 + trump];
        const rhoRuff = !h[rho * 4 + s] && h[rho * 4 + trump];
        if (lhoRuff || rhoRuff) sc -= 60;
        if (!h[pd * 4 + s] && h[pd * 4 + trump] && !isTop) sc += 30;
      }
      return sc;
    }
    if (follow) {
      const beats = ws === leadSuit && r > wr;
      if (partnerWinning) return 50 - r;
      if (i === 1) return beats && isTop ? 75 - r : 50 - r; // second hand low, unless it holds the top card
      if (beats) return lastToPlay ? 100 - r : 80 - r;
      return 40 - r;
    }
    if (s === trump) {
      if (partnerWinning) return 10 - r;
      if (ws === trump && r < wr) return 5 - r;
      return 90 - r;
    }
    return 30 - r + popcount(h[seat * 4 + s]);
  }

  /** Tricks the leader's side can surely cash from the top (thresholds go to qT). */
  private quickTricks(leader: number, left: number): number {
    const own = this.cashFrom(leader, left, this.qT);
    if (own >= left) return own;
    const h = this.h;
    const pd = (leader + 2) & 3;
    const o1 = (leader + 1) & 3;
    const o2 = (leader + 3) & 3;
    const t = this.trump;
    for (let s = 0; s < 4; s++) {
      if (!h[leader * 4 + s] || !h[pd * 4 + s]) continue;
      const u = h[s] | h[4 + s] | h[8 + s] | h[12 + s];
      const top = highBit(u);
      if (!(h[pd * 4 + s] & (1 << top))) continue;
      if (t < 4 && s !== t && ((!h[o1 * 4 + s] && h[o1 * 4 + t]) || (!h[o2 * 4 + s] && h[o2 * 4 + t]))) continue;
      const via = this.cashFrom(pd, left, this.qT2);
      if (via > own) {
        if (this.qT2[s] > top) this.qT2[s] = top;
        this.qT.set(this.qT2);
        return via;
      }
      return own;
    }
    return own;
  }

  /** Top tricks `hand` can cash itself, keeping the lead. Writes rank thresholds to `req`. */
  private cashFrom(hand: number, left: number, req: Int8Array): number {
    const h = this.h;
    const pd = (hand + 2) & 3;
    const o1 = (hand + 1) & 3;
    const o2 = (hand + 3) & 3;
    const trump = this.trump;
    let total = 0;
    for (let s = 0; s < 4; s++) req[s] = NONE;
    for (let s = 0; s < 4; s++) {
      const m = h[hand * 4 + s];
      if (!m) continue;
      const u = h[s] | h[4 + s] | h[8 + s] | h[12 + s];
      let k = 0;
      let x = u;
      let lowestTop = 0;
      while (x) {
        const b = highBit(x);
        if (!(m & (1 << b))) break;
        k++;
        lowestTop = b;
        x ^= 1 << b;
      }
      if (!k) continue;
      const l1 = popcount(h[o1 * 4 + s]);
      const l2 = popcount(h[o2 * 4 + s]);
      const len = popcount(m);
      const pdM = h[pd * 4 + s];
      const allWin = k >= Math.max(l1, l2) && (!pdM || highBit(pdM) < highBit(m & -m));
      let tricks: number;
      if (trump === 4 || s === trump) tricks = allWin ? len : k;
      else {
        let limit = 99;
        if (h[o1 * 4 + trump]) limit = Math.min(limit, l1);
        if (h[o2 * 4 + trump]) limit = Math.min(limit, l2);
        tricks = limit === 99 ? (allWin ? len : k) : Math.min(k, limit);
      }
      if (!tricks) continue;
      total += tricks;
      // which cards mattered: the top run (and, when every card cashes, the whole suit)
      req[s] = tricks > k ? 0 : lowestTop;
    }
    // in a trump contract the opponents' trump holding mattered (lengths are in the key)
    return Math.min(total, left);
  }

  /** The side NOT on lead holds the top trump: one sure trick (threshold to qT2). */
  private sureForOpponents(leader: number): number {
    for (let s = 0; s < 4; s++) this.qT2[s] = NONE;
    const t = this.trump;
    if (t === 4) return 0;
    const u = this.h[t] | this.h[4 + t] | this.h[8 + t] | this.h[12 + t];
    if (!u) return 0;
    const b = highBit(u);
    const o1 = (leader + 1) & 3;
    const o2 = (leader + 3) & 3;
    if (this.h[o1 * 4 + t] & (1 << b) || this.h[o2 * 4 + t] & (1 << b)) {
      this.qT2[t] = b;
      return 1;
    }
    return 0;
  }

  /** all cards equivalent to (s, r) in seat's hand, as bit indices */
  private equivalents(seat: number, s: number, r: number, i: number, left: number): number[] {
    const m = this.h[seat * 4 + s];
    const u = this.h[s] | this.h[4 + s] | this.h[8 + s] | this.h[12 + s] | this.trickMask(s, i, left);
    const out = [r];
    for (let b = r + 1; b < 13; b++) {
      if (!(u & (1 << b))) continue;
      if (!(m & (1 << b))) break;
      out.push(b);
    }
    return out;
  }
}

// ---------- convenience ----------

let shared: Solver | null = null;
const solver = () => (shared ??= new Solver());

/** NS tricks from a position. */
export function ddSolve(pos: PlayPosition): number {
  return solver().solve(pos);
}

/** Per-card values for the player on move. */
export function ddAnalyse(pos: PlayPosition): CardValue[] {
  return solver().analyse(pos);
}

/** Search nodes visited so far by the shared solver (a measure of work done). */
export function ddNodes(): number {
  return solver().nodes;
}

/** Tricks for declarer's side, the opening leader being declarer's LHO. */
export function ddContractTricks(deal: Deal, trump: Strain, declarer: Seat): number {
  const leader = SEATS[(seatIdx(declarer) + 1) % 4];
  const ns = ddSolve({ hands: deal, trump, leader, trick: [] });
  const total = deal.N.length;
  return declarer === 'N' || declarer === 'S' ? ns : total - ns;
}

/** Legal cards for a hand given the current trick. */
export function legalCards(hand: Card[], trick: Card[]): Card[] {
  if (!trick.length) return hand;
  const led = trick[0].suit;
  const f = hand.filter((c) => c.suit === led);
  return f.length ? f : hand;
}

/** Winner seat of a complete trick. */
export function trickWinner(trick: Card[], leader: Seat, trump: Strain): Seat {
  let w = 0;
  for (let k = 1; k < trick.length; k++) {
    const c = trick[k];
    const b = trick[w];
    if (c.suit === b.suit ? c.rank > b.rank : c.suit === trump) w = k;
  }
  return SEATS[(seatIdx(leader) + w) % 4];
}
