import { describe, expect, it } from 'vitest';
import { parseHand } from '../engine/cards';
import { callKey, parseCalls } from '../engine/auction';
import { contextOptions } from '../engine/bidder';
import { meaningOf } from './items';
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
