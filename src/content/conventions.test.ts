import { describe, expect, it } from 'vitest';
import { CATALOGUE_OK, OPTIONAL_INFO, PROBE_SIZE, activeList, systemPatch, systemSubtitle } from './conventions';
import { QUIZ } from './quiz';
import { SKILL_BY_ID } from './skills';
import { liveSkills, placementEstimate, probeOutcome, probePlan } from '../adaptive/composer';
import { setActiveConventions } from '../engine/bidder';
import { BASELINE_CONVENTIONS } from '../engine/system';

describe('convention catalogue', () => {
  it('matches the engine', () => expect(CATALOGUE_OK).toBe(true));

  it('every optional convention has a skill, a lesson and at least 4 questions', () => {
    for (const c of OPTIONAL_INFO) {
      expect(SKILL_BY_ID[c.skill!]?.convention, c.id).toBe(c.id);
      expect(c.lesson?.points.length, c.id).toBeGreaterThanOrEqual(3);
      expect(QUIZ.filter((q) => q.skill === c.skill).length, c.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('baseline is on and extras are off by default', () => {
    expect(activeList({})).toEqual(BASELINE_CONVENTIONS);
    expect(activeList({ stayman: 'off', michaels: 'on', nmf: 'learn' })).toEqual([
      ...BASELINE_CONVENTIONS.filter((c) => c !== 'stayman'),
      'michaels',
    ]);
  });
});

describe('convention check', () => {
  const self = { nmf: 'yes', michaels: 'some', gerber: 'no' } as const;

  it('asks 2 questions for yes, 3 for some, none for no', () => {
    const plan = probePlan(self);
    expect(plan.length).toBe(PROBE_SIZE.yes + PROBE_SIZE.some);
    const skills = plan.map((p) => (p.build() as { skill: string }).skill);
    expect(skills.filter((s) => s === 'nmf').length).toBe(2);
    expect(skills.filter((s) => s === 'michaels').length).toBe(3);
    expect(skills).not.toContain('gerber');
  });

  it('switches on what was answered right and queues lessons for the rest', () => {
    const out = probeOutcome(self, [
      { skill: 'nmf', correct: true },
      { skill: 'nmf', correct: true },
      { skill: 'michaels', correct: true },
      { skill: 'michaels', correct: false },
      { skill: 'michaels', correct: true },
    ]);
    expect(out.nmf).toBe('on');
    expect(out.michaels).toBe('learn');
    expect(out.gerber).toBe('learn');
    expect(out.drury).toBe('learn'); // unanswered counts as "no"
  });

  it('switches off what the user did not choose to play', () => {
    const out = probeOutcome({ nmf: 'yes' }, [
      { skill: 'nmf', correct: true },
      { skill: 'nmf', correct: true },
    ], ['nmf', 'gerber']);
    expect(out.nmf).toBe('on');
    expect(out.gerber).toBe('learn');
    expect(out.michaels).toBe('off');
  });

  it('only practises convention skills that are switched on', () => {
    expect(liveSkills().some((s) => s.id === 'michaels')).toBe(false);
    setActiveConventions([...BASELINE_CONVENTIONS, 'michaels']);
    try {
      expect(liveSkills().some((s) => s.id === 'michaels')).toBe(true);
    } finally {
      setActiveConventions(BASELINE_CONVENTIONS);
    }
  });
});

describe('adaptive placement', () => {
  it('moves up after right answers and down after wrong ones, in shrinking steps', () => {
    const e = placementEstimate(1100);
    e.record(true);
    const up = e.difficulty;
    expect(up).toBeGreaterThan(1100);
    e.record(false);
    expect(e.difficulty).toBeLessThan(up);
    expect(up - e.difficulty).toBeLessThan(up - 1100);
  });
});

describe('home subtitle', () => {
  it('shows the base system plus the extras the user chose', () => {
    expect(systemSubtitle({})).toBe('2/1 Game Force');
    expect(systemSubtitle({ ...systemPatch('sayc'), nmf: 'on' })).toBe('Standard American (SAYC) · New minor forcing');
    expect(systemSubtitle({ nmf: 'on', michaels: 'learn', lebensohl: 'off' })).toBe(
      ['2/1 Game Force', 'New minor forcing', ...OPTIONAL_INFO.filter((c) => c.id === 'michaels').map((c) => c.name)].join(' · '),
    );
  });
});

describe('base system', () => {
  it('SAYC swaps the 2/1 rules for SAYC ones and drops the forcing 1NT', () => {
    const sayc = activeList(systemPatch('sayc'));
    expect(sayc).toContain('sayc');
    expect(sayc).not.toContain('two-over-one');
    expect(sayc).not.toContain('forcing-1nt');
    const std = activeList({});
    expect(std).toContain('two-over-one');
    expect(std).toContain('forcing-1nt');
    expect(std).not.toContain('sayc');
  });
});
