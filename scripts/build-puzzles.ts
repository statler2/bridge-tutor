// Builds src/content/puzzles.ts from scripts/puzzle-specs.ts.
//
// A spec gives North and South in full and only the defenders' key cards. This script deals
// the rest of the defenders' cards (seeded, trying seeds in turn) until the double-dummy
// solver agrees with the spec:
//   * from the start position declarer's side can take exactly `need` tricks
//     (or at least `need` with `loose: true`);
//   * playing the `trap` cards for North-South (defenders replying double dummy) fails;
//   * playing the `key` cards keeps the contract makeable.
// The found deals are written out, so the app's puzzles are fixed data.
//
//   npm run puzzles
import { writeFileSync } from 'node:fs';
import { type Card, type Deal, type Seat, SEATS, SUITS, type Suit, fullDeck, handToString, parseHand, sameCard, sortHand } from '../src/engine/cards';
import { seededRng, shuffle } from '../src/engine/dealer';
import { ddAnalyse, ddSolve } from '../src/engine/play/dds';
import { type PlayState, isOver, legalFor, play, positionOf, score, toMove } from '../src/engine/play/game';
import { ddDefend } from '../src/engine/play/defender';
import { SPECS, type Spec } from './puzzle-specs';

const cardOf = (s: string): Card => {
  const suit = s[0] as Suit;
  const r = parseHand(['S', 'H', 'D', 'C'].map((x) => (x === suit ? s.slice(1) : '')).join('.'));
  return r[0];
};
const partial = (s: string | undefined): Card[] => (s ? parseHand(s) : []);

function fill(spec: Spec, seed: number): Deal | null {
  const N = parseHand(spec.N);
  const S = parseHand(spec.S);
  const n = N.length;
  const W = partial(spec.W);
  const E = partial(spec.E);
  const used = [...N, ...S, ...W, ...E];
  if (new Set(used.map((c) => c.suit + c.rank)).size !== used.length) throw new Error(`${spec.id}: duplicate card`);
  if (S.length !== n) throw new Error(`${spec.id}: N has ${n} cards, S ${S.length}`);
  // in an ending, the unspecified cards come from the ones nobody holds yet; `pool` limits them
  let pool = fullDeck().filter((c) => !used.some((u) => sameCard(u, c)));
  if (spec.pool) pool = parseHand(spec.pool).filter((c) => !used.some((u) => sameCard(u, c)));
  const rng = seededRng(seed * 7919 + 13);
  for (let t = 0; t < 2000; t++) {
    const p = shuffle(pool, rng);
    const w = sortHand([...W, ...p.slice(0, n - W.length)]);
    const e = sortHand([...E, ...p.slice(n - W.length, n - W.length + n - E.length)]);
    if (w.length !== n || e.length !== n) throw new Error(`${spec.id}: not enough cards to fill (${w.length}/${e.length} of ${n})`);
    const ok = (h: Card[], lim?: Partial<Record<Suit, [number, number]>>) =>
      !lim || SUITS.every((s) => !lim[s] || (h.filter((c) => c.suit === s).length >= lim[s]![0] && h.filter((c) => c.suit === s).length <= lim[s]![1]));
    if (ok(w, spec.wLen) && ok(e, spec.eLen)) return { N, E: e, S, W: w };
  }
  return null;
}

function startState(spec: Spec, deal: Deal): PlayState {
  const leader: Seat = spec.leader ?? 'W';
  let st: PlayState = { deal, trump: spec.trump, declarer: 'S', leader, played: [] };
  if (spec.lead) st = play(st, cardOf(spec.lead));
  return st;
}

/** Best card for North-South, double dummy (lowest of equals). */
function nsBest(st: PlayState): Card {
  const vals = ddAnalyse(positionOf(st));
  const best = Math.max(...vals.map((v) => v.ns));
  return vals.filter((v) => v.ns === best).map((v) => v.card).sort((a, b) => a.rank - b.rank)[0];
}

/**
 * Play a line for North-South; East-West reply double dummy. Line items:
 *   "CK"  this card now (must be legal)        "*"   the double-dummy best card
 *   "~CK" this card as soon as it is legal (double-dummy best until then)
 *   "^CK" lead this card as soon as its holder is on lead (double-dummy best until then)
 * Returns the tricks North-South end up with if they play double dummy after the line.
 */
function runLine(spec: Spec, st: PlayState, line: string[]): number {
  let k = 0;
  while (!isOver(st) && k < line.length) {
    const seat = toMove(st);
    if (seat === 'E' || seat === 'W') {
      st = play(st, ddDefend(st));
      continue;
    }
    const item = line[k];
    const legal = legalFor(st);
    if (item === '*') {
      st = play(st, nsBest(st));
      k++;
    } else if (item[0] === '~' || item[0] === '^') {
      const c = cardOf(item.slice(1));
      const ok = legal.some((x) => sameCard(x, c)) && (item[0] === '~' || st.played.length % 4 === 0);
      st = play(st, ok ? c : nsBest(st));
      if (ok) k++;
    } else {
      const c = cardOf(item);
      if (!legal.some((x) => sameCard(x, c))) throw new Error(`${spec.id}: ${item} is not legal for ${seat} (trick ${Math.floor(st.played.length / 4) + 1})`);
      st = play(st, c);
      k++;
    }
  }
  const sc = score(st);
  return sc.declarer + (isOver(st) ? 0 : ddSolve(positionOf(st)) - (st.played.length % 4 ? 0 : 0));
}

function check(spec: Spec, deal: Deal): string | null {
  const st = startState(spec, deal);
  const dd = ddSolve(positionOf(st));
  if (spec.loose ? dd < spec.need : dd !== spec.need) return `dd ${dd}`;
  if (spec.trap) {
    const v = runLine(spec, st, spec.trap);
    if (v >= spec.need) return `trap makes ${v}`;
  }
  if (spec.key) {
    const v = runLine(spec, st, spec.key);
    if (v < spec.need) return `key only ${v}`;
  }
  return null;
}

const only = process.argv[2];
const out: string[] = [];
let failed = 0;
for (const spec of SPECS) {
  if (only && spec.id !== only) continue;
  let found: Deal | null = null;
  let last = '';
  for (let seed = 1; seed <= (spec.tries ?? 60) && !found; seed++) {
    const deal = fill(spec, seed);
    if (!deal) continue;
    let why: string | null;
    try {
      why = check(spec, deal);
    } catch (e) {
      why = String(e);
      seed = 1e9; // a broken line: stop trying
    }
    if (!why) found = deal;
    else { last = why; if (process.env.DEBUG) console.log(spec.id, seed, why, "N:" + SEATS.map((s) => handToString(deal[s])).join(" ")); }
  }
  if (!found) {
    failed++;
    console.log(`✗ ${spec.id}: no deal found (last: ${last})`);
    continue;
  }
  console.log(`✓ ${spec.id}`);
  const dealStr = 'N:' + SEATS.map((s) => handToString(found![s])).join(' ');
  const { N: _n, S: _s, W: _w, E: _e, wLen: _wl, eLen: _el, trap: _t, key: _k, tries: _tr, pool: _p, loose: _l, ...rest } = spec;
  out.push(JSON.stringify({ ...rest, deal: dealStr }));
}
if (!only) {
  const file = `// GENERATED by scripts/build-puzzles.ts from scripts/puzzle-specs.ts — edit the specs, then run \`npm run puzzles\`.
import type { Seat, Strain } from '../engine/cards';

export interface Puzzle {
  id: string;
  title: string;
  theme: string;
  difficulty: number;
  contract: string;
  trump: Strain;
  /** PBN deal, North first */
  deal: string;
  leader?: Seat;
  /** the opening lead, e.g. "HK" */
  lead?: string;
  dealer?: Seat;
  auction?: string;
  /** tricks declarer's side must take from the start position */
  need: number;
  intro: string;
  hint: string;
  solution: string;
}

export const PUZZLES: Puzzle[] = [
${out.map((x) => '  ' + x + ',').join('\n')}
];
`;
  writeFileSync(process.cwd() + "/src/content/puzzles.ts", file);
  console.log(`${out.length} puzzles written, ${failed} failed`);
}
