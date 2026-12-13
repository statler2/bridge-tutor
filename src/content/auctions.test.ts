import { describe, expect, it } from 'vitest';
import { callKey } from '../engine/auction';
import { generateAuctionItem, generateExplainItem, generateSpotItem } from './auctions';
import { itemFromId } from './items';

describe('auction item generators', () => {
  it('builds whole-auction items of every kind', () => {
    for (const k of ['game', 'slam', 'competitive', 'partscore'] as const) {
      const it = generateAuctionItem(11, k);
      expect(it, k).not.toBeNull();
      expect(it!.system.length).toBeGreaterThan(4);
    }
  }, 120000);
  it('builds explain items with a valid answer', () => {
    let ok = 0;
    for (let s = 1; s <= 15; s++) {
      const it = generateExplainItem(s);
      if (!it) continue;
      ok++;
      expect(it.answer).toBeGreaterThanOrEqual(0);
      expect(new Set(it.options).size).toBe(it.options.length);
    }
    expect(ok).toBeGreaterThan(12);
  }, 120000);
  it('builds spot-the-error items where the error differs from the system call', () => {
    let ok = 0;
    for (let s = 1; s <= 15; s++) {
      const it = generateSpotItem(s);
      if (!it) continue;
      ok++;
      expect(callKey(it.auction.calls[it.errorIndex])).not.toBe(callKey(it.correct));
    }
    expect(ok).toBeGreaterThan(12);
  }, 120000);
  it('regenerates identically from id (for reviews)', () => {
    const a = generateExplainItem(42)!;
    expect(JSON.stringify(itemFromId(a.id))).toBe(JSON.stringify(a));
    const b = generateSpotItem(43)!;
    expect(JSON.stringify(itemFromId(b.id))).toBe(JSON.stringify(b));
    const c = generateAuctionItem(44)!;
    expect(JSON.stringify(itemFromId(c.id))).toBe(JSON.stringify(c));
  }, 120000);
});
