import { describe, expect, it } from 'vitest';
import { parseHand } from '../engine/cards';
import { callKey, parseCalls } from '../engine/auction';
import { contextOptions } from '../engine/bidder';
import { SCENARIOS, generateCallItem, meaningOf } from './items';
import { noteFor } from './notes';
import { SKILLS } from './skills';

describe('answer explainers', () => {
  const a = { dealer: 'N' as const, calls: parseCalls('1H P') };
  const hand = parseHand('Q85.6.K72.AQ9875'); // 11 HCP, six clubs

  it('lists each option in the spot and whether the hand qualifies', () => {
    const opts = contextOptions(a, hand);
    const by = (k: string) => opts.find((o) => o.call && callKey(o.call) === k);
    expect(by('1N')?.fits).toBe(true);
    expect(by('2C')?.fits).toBe(false);
    expect(by('2C')?.meaning).toMatch(/game force/);
  });

  it('names the suit the user would bid for suit-choosing rules', () => {
    const b = { dealer: 'E' as const, calls: parseCalls('1H') };
    const opts = contextOptions(b, parseHand('K5.874.QJ986.K42'));
    expect(opts.some((o) => o.call && callKey(o.call) === '2D' && /Simple overcall/.test(o.meaning))).toBe(true);
  });

  it('explains a hand-dependent call the user made', () => {
    expect(meaningOf(a, parseCalls('2C')[0])).toMatch(/game force/i);
  });

  it('has a "read more" note for every skill except whole hands and puzzles', () => {
    for (const s of SKILLS) if (!['declarer-technique', 'declarer-play'].includes(s.id)) expect(noteFor(s.id), s.id).not.toBeNull();
  });
});

describe('read more: the catch for this bid', () => {
  it('3NT after a 2/1 explains why fast arrival does not apply', () => {
    const sc = SCENARIOS.find((s) => s.id === 'o21-H')!;
    const item = generateCallItem(sc, 1, '3N');
    expect(item?.kind).toBe('call');
    if (item?.kind !== 'call') return;
    expect(item.nuance).toMatch(/not “fast arrival”/);
    expect(item.nuance).toMatch(/18–19/);
  });
  it('rebuilds the same nuance from the item id', () => {
    const sc = SCENARIOS.find((s) => s.id === 'o21-H')!;
    const a = generateCallItem(sc, 7);
    const b = generateCallItem(sc, 7);
    expect(a && b && a.kind === 'call' && b.kind === 'call' && a.nuance === b.nuance).toBe(true);
  });
  it('the 2/1 rebid note spells out the balanced-hand exception', () => {
    expect(noteFor('two-over-one-rebids')!.points.join(' ')).toMatch(/Except with balanced hands/);
  });
});

describe('strong 2♣ is not a weak two', () => {
  it('no weak-two rule answers or defends against a 2♣ opening', () => {
    const hand = parseHand('AQ73.KJ98.J95.T9');
    for (const [dealer, calls] of [['N', '2C P'], ['E', '2C']] as const) {
      const ids = contextOptions({ dealer, calls: parseCalls(calls) }, hand).map((o) => o.rule.id);
      expect(ids.filter((id) => /^(rW2|w2d|pre-)/.test(id)), calls).toEqual([]);
    }
    // a 3♣ preempt is still defended against
    const three = contextOptions({ dealer: 'E', calls: parseCalls('3C') }, hand).map((o) => o.rule.id);
    expect(three).toContain('w2d-X-3');
  });
  it('the Why? options after 2♣ have one 3♣ meaning', () => {
    const a = { dealer: 'N' as const, calls: parseCalls('2C P') };
    const opts = contextOptions(a, parseHand('AT73.JT98.J95.T9'));
    expect(opts.filter((o) => o.call && callKey(o.call) === '3C').length).toBe(1);
    expect(opts.some((o) => /No fit, no game/.test(o.meaning))).toBe(false);
  });
});

describe('patterns that catch the wrong sequence', () => {
  const ids = (dealer: 'N' | 'E' | 'S' | 'W', calls: string, hand = 'AQ73.KJ98.J95.T9') =>
    contextOptions({ dealer, calls: parseCalls(calls) }, parseHand(hand)).map((o) => o.rule.id);
  it('1♥ – 2♠ is a jump shift, not a 2/1 response', () => {
    expect(ids('S', '1H P 2S P').filter((id) => id.startsWith('o21-'))).toEqual([]);
    expect(ids('S', '1S P 2H P').some((id) => id.startsWith('o21-'))).toBe(true);
  });
  it('advancing a weak jump overcall is not a cue-bid raise or a simple raise', () => {
    // LHO opens 1♣, partner jumps to 2♥ (weak)
    const after = ids('W', '1C 2H P', 'K73.Q98.J952.T93');
    expect(after).not.toContain('advo-cue');
    expect(after).not.toContain('advo-raise');
    expect(after).toContain('advo-wjo-raise');
    // a simple two-level overcall still gets them
    expect(ids('W', '1S 2H P', 'K73.Q98.J952.T93')).toContain('advo-raise');
  });
});
