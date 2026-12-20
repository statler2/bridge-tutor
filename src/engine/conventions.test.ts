import { describe, expect, it } from 'vitest';
import { parseHand } from './cards';
import { type Auction, callKey, parseCalls } from './auction';
import { chooseCall, explainCall, isEnabled } from './bidder';
import { ALL_RULES, BASELINE_CONVENTIONS, OPTIONAL_CONVENTIONS } from './system';
import { SKILL_BY_ID } from '../content/skills';

const ALL_ON = new Set([...BASELINE_CONVENTIONS, ...OPTIONAL_CONVENTIONS]);
/** Tags that exist but are off by default ('sayc' is the base system's alternative to 2/1). */
const KNOWN = new Set([...ALL_ON, 'sayc']);
const BASE = new Set(BASELINE_CONVENTIONS);
const auc = (s: string, dealer: Auction['dealer']): Auction => ({ dealer, calls: s ? parseCalls(s) : [] });
const call = (h: string, calls: string, dealer: Auction['dealer'], on = true) =>
  callKey(chooseCall(auc(calls, dealer), parseHand(h), { conventions: on ? ALL_ON : BASE }).call);

describe('optional conventions', () => {
  it('every rule tag is a known convention and every skill exists', () => {
    for (const r of ALL_RULES) {
      if (r.convention !== 'core') expect(KNOWN.has(r.convention), r.id).toBe(true);
      if (r.off) expect(OPTIONAL_CONVENTIONS, r.id).toContain(r.off);
      expect(SKILL_BY_ID[r.skill], r.id).toBeTruthy();
    }
  });

  it('optional conventions are off by default and baseline rules are on', () => {
    for (const r of ALL_RULES) {
      if (OPTIONAL_CONVENTIONS.includes(r.convention) || r.convention === 'sayc') expect(isEnabled(r), r.id).toBe(false);
      else if (!r.off) expect(isEnabled(r), r.id).toBe(true);
    }
  });

  const cases: [string, string, string, Auction['dealer'], string][] = [
    ['inverted raise', 'K5.Q72.AQ854.J84', '1D P', 'N', '2D'],
    ['inverted preempt', '72.853.KJ952.Q84', '1D P', 'N', '3D'],
    ['Drury', 'Q84.K72.A9532.Q4', 'P P 1S P', 'S', '2C'],
    ['Drury reply, minimum', 'AQ854.K72.Q93.84', 'P P 1S P 2C P', 'N', '2S'],
    ['Drury reply, full opener', 'AKJ54.K72.A93.84', 'P P 1S P 2C P', 'N', '4S'],
    ['new minor forcing', 'AQ954.K72.84.K84', '1D P 1S P 1N P', 'N', '2C'],
    ['fourth suit forcing', 'K4.AQ972.843.AJ4', '1C P 1H P 1S P', 'N', '2D'],
    ['Michaels over a minor', 'KQ954.AJ852.4.84', '1D', 'E', '2D'],
    ['Unusual 2NT', '4.84.KQ954.AJ852', '1S', 'E', '2N'],
    ['Lebensohl relay', '84.Q2.J98642.K84', '1N 2S', 'N', '2N'],
    ['support double', 'A84.K72.Q93.KJ84', '1C P 1H 1S', 'S', 'X'],
    ['support raise', 'A8.K742.Q93.KJ84', '1C P 1H 1S', 'S', '2H'],
    ['Gerber', 'AQ4.KQ7.AJ93.K84', '1N P', 'N', '4C'],
    ['Gerber reply', 'AK4.KQ7.A93.Q984', '1N P 4C P', 'S', '4S'],
    ['cue-bid raise', 'Q4.KJ72.A93.9842', '1H 1S', 'N', '2S'],
  ];
  for (const [name, hand, calls, dealer, want] of cases)
    it(`${name}: ${calls} → ${want} only when on`, () => {
      expect(call(hand, calls, dealer, true)).toBe(want);
      if (!['Drury reply, minimum', 'support raise'].includes(name)) expect(call(hand, calls, dealer, false)).not.toBe(want);
    });

  it('opener completes the Lebensohl relay', () => {
    expect(call('AQ4.KQ7.AJ93.K84'.replace('AJ93', 'A93').replace('K84', 'K842'), '1N 2S 2N P', 'N')).toBe('3C');
  });

  it('explains Drury only for a passed hand', () => {
    const drury = (calls: string) =>
      explainCall(auc(calls, 'S'), parseCalls('2C')[0], { conventions: ALL_ON }).some((m) => m.rule.id === 'drury-2C');
    expect(drury('P P 1S P')).toBe(true);
    expect(drury('P 1S P')).toBe(false);
  });
});

describe('robots with every convention on', () => {
  it('bid 150 random deals to completion and use the new conventions', async () => {
    const { randomDeal, seededRng } = await import('./dealer');
    const { runAuction } = await import('./robot');
    const { isComplete } = await import('./auction');
    const rng = seededRng(11);
    const used = new Map<string, string>();
    for (let i = 0; i < 150; i++) {
      const deal = randomDeal(rng);
      const dealer = (['N', 'E', 'S', 'W'] as const)[i % 4];
      const { auction, steps } = runAuction(deal, { dealer, calls: [] }, { conventions: ALL_ON });
      expect(isComplete(auction)).toBe(true);
      for (const s of steps) {
        const c = s.decision.rule?.convention;
        if (c && OPTIONAL_CONVENTIONS.includes(c) && !used.has(c)) used.set(c, auction.calls.map(callKey).join(' '));
      }
    }
    console.log([...used.entries()].map(([c, a]) => `${c}: ${a}`).join('\n'));
    expect(used.size).toBeGreaterThanOrEqual(4);
  }, 120000);
});

describe('base system: SAYC', () => {
  const SAYC = new Set([...BASELINE_CONVENTIONS.filter((c) => c !== 'two-over-one' && c !== 'forcing-1nt'), 'sayc']);
  const sayc = (h: string, calls: string, dealer: Auction['dealer'] = 'N') =>
    callKey(chooseCall(auc(calls, dealer), parseHand(h), { conventions: SAYC }).call);
  it('responds 2♣ with 11 and clubs (2/1 would need 13)', () => {
    expect(sayc('K72.Q4.J83.AQ952', '1S P')).toBe('2C');
    expect(call('K72.Q4.J83.AQ952', '1S P', 'N', false)).toBe('1N');
  });
  it('1NT is 6–10 and opener passes it with a balanced minimum', () => {
    expect(sayc('K7.Q42.J832.Q952', '1S P')).toBe('1N');
    expect(sayc('AQ985.K72.K74.J4', '1S P 1N P', 'S')).toBe('P');
  });
  it('11–12 with four-card support is a limit raise, not a new suit', () => {
    expect(sayc('K72.QJ74.83.AQ95', '1H P')).toBe('3H');
  });
  it('opener jump-raises with 16–18 and support', () => {
    expect(sayc('AKJ85.K7.4.KQ74', '1S P 2C P', 'S')).toBe('4C');
  });
});
