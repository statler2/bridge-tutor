import { describe, expect, test } from 'vitest';
import { SEATS, sameCard } from '../engine/cards';
import { ddSolve } from '../engine/play/dds';
import { defend } from '../engine/play/defender';
import { type PlayState, isOver, legalFor, play, positionOf, score, toMove } from '../engine/play/game';
import { buildPlayItem } from '../engine/play/tasks';
import { itemFromId } from './items';
import { generateHandItem, generateLeadItem, puzzleItem } from './play';
import { PUZZLES } from './puzzles';

describe('declarer puzzles', () => {
  test('ids are unique', () => {
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
  });

  test.each(PUZZLES.map((p) => [p.id]))('%s: declarer can take the tricks needed', (id) => {
    const item = puzzleItem(id)!;
    const n = item.deal.N.length;
    for (const s of SEATS) expect(item.deal[s].length).toBe(n);
    const st = { deal: item.deal, trump: item.trump, declarer: item.declarer, leader: item.leader, played: item.start };
    // exact for most; a few ('loose' specs) have overtricks available once the key play is found
    expect(ddSolve(positionOf(st))).toBeGreaterThanOrEqual(item.target);
    expect(itemFromId(item.id)).toEqual(item);
  });
});

describe('opening-lead items', () => {
  test('rebuild from id; the textbook lead is double-dummy best', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const a = generateLeadItem(seed);
      if (!a) continue;
      expect(JSON.stringify(buildPlayItem(a.id))).toBe(JSON.stringify(a));
      const best = Math.max(...a.results.map((r) => r.defence));
      expect(a.results.find((r) => sameCard(r.card, a.standard.card))!.defence).toBe(best);
      expect(a.contract.declarer).toBe('E');
      expect(a.results.length).toBe(13);
    }
  }, 60000);
});

describe('whole hands', () => {
  test('rebuild from id; South declares a makeable contract', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const h = generateHandItem(seed);
      if (!h) continue;
      expect(JSON.stringify(buildPlayItem(h.id))).toBe(JSON.stringify(h));
      expect(h.declarer).toBe('S');
      expect(h.ddTricks).toBeGreaterThanOrEqual(h.target);
    }
  }, 60000);

  test('robot defenders play legal cards to the end', () => {
    const h = generateHandItem(2)!;
    let st: PlayState = { deal: h.deal, trump: h.trump, declarer: h.declarer, leader: h.leader, played: h.start };
    while (!isOver(st)) {
      const seat = toMove(st);
      const legal = legalFor(st);
      const card = seat === 'E' || seat === 'W' ? defend(st, { contract: h.contract!, auction: h.auction, budget: 300_000 }) : legal[0];
      expect(legal.some((c) => sameCard(c, card))).toBe(true);
      st = play(st, card);
    }
    const sc = score(st);
    expect(sc.declarer + sc.defence).toBe(13);
  }, 60000);
});
