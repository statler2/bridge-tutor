import { type Suit, hcp, isBalanced, isGoodSuit, suitLength } from '../cards';
import { PASS, bid } from '../auction';
import type { Rule } from './types';
import { between, fixed, hasOpeningValues, openingSuit, weakTwoSuit } from './helpers';

const OPEN = ['-'];

const oneSuit = (s: Suit, meaning: string): Rule => ({
  id: `open-1${s}`,
  convention: 'core',
  skill: 'openings',
  after: OPEN,
  hand: (h) => hasOpeningValues(h) && hcp(h) <= 21 && openingSuit(h) === s,
  call: fixed(bid(1, s)),
  meaning,
  forcing: 'NF',
  priority: 70,
});

const weakTwo = (s: Suit): Rule => ({
  id: `open-2${s}-weak`,
  convention: 'weak-twos',
  skill: 'weak-twos',
  after: OPEN,
  hand: (h) => weakTwoSuit(h) === s,
  call: fixed(bid(2, s)),
  meaning: `Weak two: 5–10 HCP, good 6-card suit`,
  forcing: 'NF',
  priority: 80,
});

const threeLevel = (s: Suit): Rule => ({
  id: `open-3${s}`,
  convention: 'core',
  skill: 'preempts',
  after: OPEN,
  hand: (h) =>
    between(h, 5, 10) &&
    suitLength(h, s) === 7 &&
    isGoodSuit(h, s) &&
    // highest such suit only
    (['S', 'H', 'D', 'C'] as Suit[]).find((x) => suitLength(h, x) === 7) === s,
  call: fixed(bid(3, s)),
  meaning: 'Preempt: 5–10 HCP, good 7-card suit',
  forcing: 'NF',
  priority: 75,
});

export const OPENINGS: Rule[] = [
  {
    id: 'open-2C',
    convention: 'strong-2c',
    skill: 'strong-2c',
    after: OPEN,
    hand: (h) => hcp(h) >= 22,
    call: fixed(bid(2, 'C')),
    meaning: 'Strong, artificial: 22+ HCP or game in hand',
    forcing: 'F1',
    priority: 100,
  },
  {
    id: 'open-2N',
    convention: 'core',
    skill: 'notrump-openings',
    after: OPEN,
    hand: (h) => between(h, 20, 21) && isBalanced(h),
    call: fixed(bid(2, 'N')),
    meaning: '20–21 HCP, balanced',
    forcing: 'NF',
    priority: 95,
  },
  {
    id: 'open-1N',
    convention: 'core',
    skill: 'notrump-openings',
    after: OPEN,
    hand: (h) => between(h, 15, 17) && isBalanced(h),
    call: fixed(bid(1, 'N')),
    meaning: '15–17 HCP, balanced (may contain a 5-card major)',
    forcing: 'NF',
    priority: 90,
  },
  oneSuit('S', '12–21 HCP, 5+ spades'),
  oneSuit('H', '12–21 HCP, 5+ hearts'),
  oneSuit('D', '12–21 HCP, 3+ diamonds (usually 4+), no 5-card major'),
  oneSuit('C', '12–21 HCP, 3+ clubs, no 5-card major'),
  weakTwo('S'),
  weakTwo('H'),
  weakTwo('D'),
  threeLevel('S'),
  threeLevel('H'),
  threeLevel('D'),
  threeLevel('C'),
  {
    id: 'open-pass',
    convention: 'core',
    skill: 'openings',
    after: OPEN,
    hand: () => true,
    call: fixed(PASS),
    meaning: 'No opening bid',
    priority: 0,
  },
];
