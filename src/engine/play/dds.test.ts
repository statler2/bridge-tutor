import { describe, expect, it } from 'vitest';
import { type Card, type Deal, type Seat, type Strain, SEATS, fullDeck, parseDeal, sortHand } from '../cards';
import { seededRng, shuffle } from '../dealer';
import { Solver, ddContractTricks, legalCards, trickWinner } from './dds';

/** Plain minimax, for checking the solver on small endings. */
function brute(hands: Deal, trump: Strain, leader: Seat, trick: Card[]): number {
  const seat = SEATS[(SEATS.indexOf(leader) + trick.length) % 4];
  if (trick.length === 4) {
    const w = trickWinner(trick, leader, trump);
    const won = w === 'N' || w === 'S' ? 1 : 0;
    if (!hands.N.length) return won;
    return won + brute(hands, trump, w, []);
  }
  const ns = seat === 'N' || seat === 'S';
  let best = ns ? -1 : 99;
  for (const c of legalCards(hands[seat], trick)) {
    const next = { ...hands, [seat]: hands[seat].filter((x) => x !== c) };
    const v = brute(next, trump, leader, [...trick, c]);
    best = ns ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}

function randomEnding(seed: number, n: number): Deal {
  const rng = seededRng(seed);
  const d = shuffle(fullDeck(), rng);
  return { N: sortHand(d.slice(0, n)), E: sortHand(d.slice(n, 2 * n)), S: sortHand(d.slice(2 * n, 3 * n)), W: sortHand(d.slice(3 * n, 4 * n)) };
}

describe('double-dummy solver', () => {
  it('matches brute force on random 3- and 4-card endings', () => {
    const solver = new Solver();
    const strains: Strain[] = ['N', 'S', 'H', 'D', 'C'];
    for (let seed = 1; seed <= 1500; seed++) {
      const hands = randomEnding(seed, 3 + (seed % 2));
      const trump = strains[seed % 5];
      const leader = SEATS[seed % 4];
      expect(solver.solve({ hands, trump, leader, trick: [] }), `seed ${seed}`).toBe(brute(hands, trump, leader, []));
    }
  }, 60000);

  it('matches brute force mid-trick, and per-card analysis agrees', () => {
    const solver = new Solver();
    for (let seed = 200; seed < 400; seed++) {
      const hands = randomEnding(seed, 4);
      const trump: Strain = seed % 2 ? 'N' : 'H';
      const leader = SEATS[seed % 4];
      // leader plays a card first
      const c = hands[leader][seed % 4];
      const rest = { ...hands, [leader]: hands[leader].filter((x) => x !== c) };
      const pos = { hands: rest, trump, leader, trick: [c] };
      expect(solver.solve(pos)).toBe(brute(rest, trump, leader, [c]));
      const next = SEATS[(SEATS.indexOf(leader) + 1) % 4];
      for (const v of solver.analyse(pos)) {
        const after = { ...rest, [next]: rest[next].filter((x) => !(x.suit === v.card.suit && x.rank === v.card.rank)) };
        expect(v.ns).toBe(brute(after, trump, leader, [c, v.card]));
      }
    }
  });

  it('solves full deals quickly', () => {
    // a well-known layout: 3NT by South
    const deal = parseDeal('N:QJ6.K652.J85.T98 873.J97.AT764.Q4 K5.T83.KQ9.A7652 AT942.AQ4.32.KJ3');
    const s = new Solver();
    const t0 = Date.now();
    const ns = s.solve({ hands: deal, trump: 'N', leader: 'W', trick: [] });
    expect(ns).toBeGreaterThanOrEqual(0);
    expect(ns).toBeLessThanOrEqual(13);
    let total = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const d = randomEnding(seed * 31, 13);
      const t = Date.now();
      ddContractTricks(d, (['N', 'S', 'H', 'D', 'C'] as Strain[])[seed % 5], 'S');
      total += Date.now() - t;
    }
    console.log(`full-deal solves: first ${Date.now() - t0 - total}ms, 6 more in ${total}ms`);
    expect(total).toBeLessThan(30000);
  }, 60000);

  it('knows a simple finesse', () => {
    // N: AQ, S: 32, W: K4, E: 65 — notrump, South leads: two tricks with the king onside
    const hands: Deal = parseDeal('N:AQ... 65... 32... K4...');
    expect(new Solver().solve({ hands, trump: 'N', leader: 'S', trick: [] })).toBe(2);
    const off: Deal = parseDeal('N:AQ... K4... 32... 65...');
    expect(new Solver().solve({ hands: off, trump: 'N', leader: 'S', trick: [] })).toBe(1);
  });
});
