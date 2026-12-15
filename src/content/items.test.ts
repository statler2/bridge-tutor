import { describe, expect, it } from 'vitest';
import { SCENARIOS, generateCallItem, generateEvalItem, itemFromId } from './items';
import { QUIZ } from './quiz';
import { setActiveConventions } from '../engine/bidder';
import { BASELINE_CONVENTIONS, OPTIONAL_CONVENTIONS } from '../engine/system';

/** Run with every optional convention switched on, then restore the default card. */
function withAllConventions<T>(f: () => T): T {
  setActiveConventions([...BASELINE_CONVENTIONS, ...OPTIONAL_CONVENTIONS]);
  try {
    return f();
  } finally {
    setActiveConventions(BASELINE_CONVENTIONS);
  }
}

describe('scenario generators', () => {
  for (const sc of SCENARIOS)
    for (const t of sc.targets)
      it(`${sc.id} can produce ${t}`, () => {
        const make = () => generateCallItem(sc, 1234, t);
        expect(sc.convention ? withAllConventions(make) : make()).not.toBeNull();
      });
  it('convention scenarios need their convention and rebuild from id', () => {
    for (const sc of SCENARIOS.filter((x) => x.convention)) {
      const item = withAllConventions(() => generateCallItem(sc, 99))!;
      expect(item, sc.id).not.toBeNull();
      expect(JSON.stringify(withAllConventions(() => itemFromId(item.id))), sc.id).toBe(JSON.stringify(item));
    }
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
