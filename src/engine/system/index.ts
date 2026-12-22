import type { Rule } from './types';
import { OPENINGS } from './openings';
import { RESPONSES } from './responses';
import { NOTRUMP } from './notrump';
import { COMPETITIVE } from './competitive';
import { CONTINUATIONS } from './continuations';
import { CONVENTION_RULES } from './conventions';
import { SAYC } from './sayc';

export const ALL_RULES: Rule[] = [...OPENINGS, ...RESPONSES, ...NOTRUMP, ...COMPETITIVE, ...CONTINUATIONS, ...CONVENTION_RULES, ...SAYC];

/** Conventions in the user's baseline (always on unless toggled). */
export const BASELINE_CONVENTIONS = [
  // base system: on = 2/1 Game Force, off = Standard American Yellow Card (SAYC)
  'two-over-one',
  'stayman',
  'jacoby-transfers',
  'texas',
  'forcing-1nt',
  'jacoby-2nt',
  'splinters',
  'strong-2c',
  'weak-twos',
  'rkcb-1430',
  'negative-doubles',
  'dont',
];

/** Optional conventions (off until the user knows them or learns them). */
export const OPTIONAL_CONVENTIONS = [
  'nmf',
  'fourth-suit',
  'michaels',
  'unusual-2nt',
  'lebensohl',
  'support-doubles',
  'gerber',
  'inverted-minors',
  'drury',
  'cue-raise',
];
