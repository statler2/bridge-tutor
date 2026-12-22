import { describe, expect, it } from 'vitest';
import { REST_DAYS, composeSession, itemForSkill, probePlan } from './composer';
import { QUIZ } from '../content/quiz';

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe('repeat questions', () => {
  it('never asks the same question twice in a session', async () => {
    for (let s = 1; s <= 40; s++) {
      const placement = s % 2 === 0;
      const plan = composeSession({ ratings: {}, srs: {}, seen: {}, size: 20, placement, rng: rng(s) });
      const ids: string[] = [];
      for (const p of plan) {
        if (p.label) continue; // robot auctions and card play: slow to build, and dealt fresh
        const it = await p.build();
        if (it && it.kind === 'quiz') ids.push(it.id);
      }
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('rests recently answered questions while others are available', () => {
    const skill = 'two-over-one';
    const qs = QUIZ.filter((q) => q.skill === skill);
    const seen = Object.fromEntries(qs.slice(1).map((q) => [q.id, Date.now() - 86_400_000]));
    for (let s = 1; s <= 10; s++) {
      const it = itemForSkill(skill, 1100, { ...seen }, rng(s));
      if (it?.kind === 'quiz') expect(it.id).toBe(qs[0].id);
    }
  });

  it('falls back to the question answered longest ago', () => {
    const qs = QUIZ.filter((q) => q.skill === 'rkcb');
    const seen: Record<string, number> = Object.fromEntries(qs.map((q, i) => [q.id, Date.now() - (i + 1) * 86_400_000]));
    const it = itemForSkill('rkcb', 1100, seen, rng(3));
    expect(it?.id).toBe(qs[qs.length - 1].id);
    expect(REST_DAYS).toBeGreaterThan(qs.length);
  });

  it('the convention check rotates to questions not asked last time', async () => {
    const first = (await Promise.all(probePlan({ nmf: 'some' }).map((p) => p.build()))).map((x) => x!.id);
    const seen = Object.fromEntries(first.map((id) => [id, Date.now()]));
    const second = (await Promise.all(probePlan({ nmf: 'some' }, seen).map((p) => p.build()))).map((x) => x!.id);
    expect(second.some((id) => !first.includes(id))).toBe(true);
  });
});

describe('question pool', () => {
  it('has written questions for every core bidding skill and the top of the scale', () => {
    const core = ['openings', 'notrump-openings', 'weak-twos', 'preempts', 'strong-2c', 'responses-1m', 'responses-1M', 'major-raises', 'forcing-1nt', 'two-over-one', 'two-over-one-rebids', 'jacoby-2nt', 'splinters', 'notrump-responses', 'rkcb', 'overcalls', 'takeout-doubles', 'negative-doubles', 'competitive-responses'];
    for (const s of core) expect(QUIZ.filter((q) => q.skill === s).length, s).toBeGreaterThanOrEqual(3);
    expect(QUIZ.filter((q) => q.difficulty >= 1350).length).toBeGreaterThanOrEqual(10);
  });
});
