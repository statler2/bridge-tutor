// Standard American Yellow Card (SAYC): the rules that differ from 2/1 Game Force.
// They are on when the base system is SAYC (the 'two-over-one' tag is off, 'sayc' is on).
// SAYC differences covered here:
//  - a new suit at the two level over 1♥/1♠ shows 11+ and is forcing for one round, not to game;
//  - 1NT over 1♥/1♠ is natural, 6–10 and not forcing;
//  - opener's rebids after those two responses.
import { type Suit, hcp, isBalanced, isGoodSuit, suitLength } from '../cards';
import { PASS, bid } from '../auction';
import type { Rule, RuleCtx } from './types';
import { between, bidVar, fixed } from './helpers';
import { newSuitAfter21, twoOverOneSuit } from './responses';

const L = suitLength;
const R_MAJOR = ['W:1M P'];
const AFTER_2 = ['W:1M P 2Y P'];
const AFTER_1N = ['W:1M P 1N P'];

/** 1♥ – 2♠ is a jump shift, not a two-level response. */
const twoLevel = (c: RuleCtx) => !(c.b.M === 'H' && c.b.Y === 'S') && c.b.Y !== 'S';
/** Support for responder's two-level suit: three hearts (responder has five), else four. */
const fits = (h: Parameters<Rule['hand']>[0], y: Suit) => L(h, y) >= (y === 'H' ? 3 : 4);

export const SAYC: Rule[] = [
  // ---------- Responder ----------
  {
    id: 's-r1M-2level',
    convention: 'sayc',
    skill: 'sayc-two-level',
    after: R_MAJOR,
    // 11–12 with four-card support makes a limit raise instead
    hand: (h, c) => hcp(h) >= 11 && !(L(h, c.b.M) >= 4 && hcp(h) <= 12) && twoOverOneSuit(h, c.b.M) !== null,
    call: (h, c) => bid(2, twoOverOneSuit(h, c.b.M)!),
    meaning: 'Two-level new suit: 11+ HCP, 4+ cards (2♥ over 1♠ shows 5+); forcing one round, not to game',
    forcing: 'F1',
    priority: 75,
  },
  {
    id: 's-r1M-1NT',
    convention: 'sayc',
    skill: 'sayc-two-level',
    after: R_MAJOR,
    hand: (h) => between(h, 6, 10),
    call: fixed(bid(1, 'N')),
    meaning: '1NT: 6–10 HCP, no raise and too weak for a two-level response; not forcing',
    forcing: 'NF',
    priority: 50,
  },

  // ---------- Opener after a two-level response (1M – 2Y) ----------
  {
    id: 's21-jump-raise',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h, c) => fits(h, c.b.Y) && L(h, c.b.M) < 6 && between(h, 16, 18),
    call: bidVar(4, 'Y'),
    meaning: 'Jump raise: support for {Y}, 16–18 (game forcing; over 2♥ it is game)',
    forcing: 'GF',
    priority: 74,
  },
  {
    id: 's21-raise',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h, c) => fits(h, c.b.Y) && L(h, c.b.M) < 6 && hcp(h) <= 15,
    call: bidVar(3, 'Y'),
    meaning: 'Simple raise: support for {Y}, minimum (12–15)',
    forcing: 'INV',
    priority: 72,
  },
  {
    id: 's21-jump-major',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h, c) => L(h, c.b.M) >= 6 && isGoodSuit(h, c.b.M) && between(h, 16, 18),
    call: bidVar(3, 'M'),
    meaning: 'Jump rebid: good 6+ {M}, 16–18 (game forcing opposite a two-level response)',
    forcing: 'GF',
    priority: 71,
  },
  {
    id: 's21-rebid-major',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h, c) => L(h, c.b.M) >= 6 && hcp(h) <= 15,
    call: bidVar(2, 'M'),
    meaning: '6+ {M}, minimum (12–15); responder promised to bid again',
    forcing: 'F1',
    priority: 70,
  },
  {
    id: 's21-new-suit',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h, c) => newSuitAfter21(h, c.b.M, c.b.Y) !== null && hcp(h) <= 18,
    call: (h, c) => newSuitAfter21(h, c.b.M, c.b.Y)!,
    meaning: 'New suit: 4+ cards, natural; forcing (responder promised to bid again)',
    forcing: 'F1',
    priority: 68,
  },
  {
    id: 's21-2NT',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h) => isBalanced(h) && between(h, 12, 14),
    call: fixed(bid(2, 'N')),
    meaning: 'Balanced minimum (12–14), stoppers in the unbid suits',
    forcing: 'F1',
    priority: 66,
  },
  {
    id: 's21-3NT',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: (h) => isBalanced(h) && between(h, 18, 19),
    call: fixed(bid(3, 'N')),
    meaning: 'Balanced 18–19: enough for game opposite 11+',
    forcing: 'NF',
    priority: 66,
  },
  {
    id: 's21-default',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_2,
    when: twoLevel,
    hand: () => true,
    call: bidVar(2, 'M'),
    meaning: 'Rebids {M} with nothing better to say (a minimum); responder promised to bid again',
    forcing: 'F1',
    priority: 20,
  },

  // ---------- Opener after a non-forcing 1NT (1M – 1NT) ----------
  {
    id: 's1n-2NT',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_1N,
    hand: (h) => isBalanced(h) && between(h, 18, 19),
    call: fixed(bid(2, 'N')),
    meaning: '18–19 balanced, invitational',
    forcing: 'INV',
    priority: 75,
  },
  {
    id: 's1n-3M',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_1N,
    hand: (h, c) => L(h, c.b.M) >= 6 && between(h, 16, 18) && isGoodSuit(h, c.b.M),
    call: bidVar(3, 'M'),
    meaning: 'Invitational: good 6+ {M}, 16–18',
    forcing: 'INV',
    priority: 72,
  },
  {
    id: 's1n-2M',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_1N,
    hand: (h, c) => L(h, c.b.M) >= 6 && hcp(h) <= 15,
    call: bidVar(2, 'M'),
    meaning: 'Minimum with 6+ {M}',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 's1n-pass',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_1N,
    hand: (h) => isBalanced(h) && hcp(h) <= 17,
    call: fixed(PASS),
    meaning: 'Pass: balanced and no game opposite 6–10 (1NT is not forcing)',
    priority: 69,
  },
  {
    id: 's1n-2H',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: ['W:1S P 1N P'],
    hand: (h) => L(h, 'H') >= 4 && hcp(h) <= 18,
    call: fixed(bid(2, 'H')),
    meaning: '4+ hearts, unbalanced, 12–18',
    forcing: 'NF',
    priority: 68,
  },
  {
    id: 's1n-minor',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_1N,
    hand: (h) => Math.max(L(h, 'C'), L(h, 'D')) >= 4 && hcp(h) <= 18,
    call: (h) => bid(2, L(h, 'D') > L(h, 'C') ? 'D' : 'C'),
    meaning: '4+ cards in the minor, unbalanced, 12–18',
    forcing: 'NF',
    priority: 60,
  },
  {
    id: 's1n-pass-default',
    convention: 'sayc',
    skill: 'sayc-rebids',
    after: AFTER_1N,
    hand: (h) => hcp(h) <= 18,
    call: fixed(PASS),
    meaning: 'Pass: nothing more to show opposite 6–10',
    priority: 10,
  },

  // ---------- Responder after 1M – 1NT – 2x ----------
  {
    id: 's1n-r-raise',
    convention: 'sayc',
    skill: 'sayc-two-level',
    after: ['W:1M P 1N P 2M P'],
    hand: (h, c) => L(h, c.b.M) >= 2 && between(h, 9, 10),
    call: bidVar(3, 'M'),
    meaning: 'Top of the 1NT range with a doubleton: invites game',
    forcing: 'INV',
    priority: 60,
  },
  {
    id: 's1n-r-preference',
    convention: 'sayc',
    skill: 'sayc-two-level',
    after: ['W:1M P 1N P 2Y P'],
    when: (c) => c.b.Y !== c.b.M,
    hand: (h, c) => L(h, c.b.M) >= 2 && L(h, c.b.M) >= L(h, c.b.Y),
    call: bidVar(2, 'M'),
    meaning: 'Preference back to opener’s major (often only two cards)',
    forcing: 'NF',
    priority: 58,
  },
  {
    id: 's1n-r-pass',
    convention: 'sayc',
    skill: 'sayc-two-level',
    after: ['W:1M P 1N P 2Y P'],
    hand: (h) => hcp(h) <= 10,
    call: fixed(PASS),
    meaning: 'Pass: no game opposite opener’s minimum',
    priority: 50,
  },
];
