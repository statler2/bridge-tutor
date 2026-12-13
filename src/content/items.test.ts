import { describe, expect, it } from 'vitest';
import { SCENARIOS, generateCallItem, generateEvalItem, itemFromId } from './items';
import { QUIZ } from './quiz';

describe('scenario generators', () => {
  for (const sc of SCENARIOS)
    for (const t of sc.targets)
      it(`${sc.id} can produce ${t}`, () => {
        expect(generateCallItem(sc, 1234, t)).not.toBeNull();
      });
  it('regenerates deterministically from id', () => {
    const it1 = generateCallItem(SCENARIOS[0], 77)!;
    const it2 = itemFromId(it1.id)!;
    expect(JSON.stringify(it2)).toBe(JSON.stringify(it1));
    expect(itemFromId(generateEvalItem(5).id)).toEqual(generateEvalItem(5));
  });
  it('quiz items are well-formed', () => {
    const ids = new Set<string>();
    for (const q of QUIZ) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.answer).toBeLessThan(q.options.length);
    }
  });
});
