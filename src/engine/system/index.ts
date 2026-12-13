import type { Rule } from './types';
import { OPENINGS } from './openings';
import { RESPONSES } from './responses';
import { NOTRUMP } from './notrump';
import { COMPETITIVE } from './competitive';
import { CONTINUATIONS } from './continuations';

export const ALL_RULES: Rule[] = [...OPENINGS, ...RESPONSES, ...NOTRUMP, ...COMPETITIVE, ...CONTINUATIONS];

/** Conventions in the user's baseline (always on unless toggled). */
export const BASELINE_CONVENTIONS = [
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
