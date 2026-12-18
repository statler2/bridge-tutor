// 1NT (15–17) structure: Stayman, Jacoby transfers, Texas, quantitative 4NT; plus
// strong 2♣ and weak-two responses.
import { type Hand, hcp, isBalanced, isGoodSuit, suitLength } from '../cards';
import { PASS, bid } from '../auction';
import type { Rule } from './types';
import { between, bidVar, fixed, hasFiveCardMajor, hasFourCardMajor } from './helpers';

const R1N = ['W:1N P'];
const H = (h: Hand) => suitLength(h, 'H');
const S = (h: Hand) => suitLength(h, 'S');

/** Transfer target: longer major; 5–5 → spades. */
const transferMajor = (h: Hand) => (H(h) > S(h) ? 'H' : 'S');

export const NOTRUMP: Rule[] = [
  {
    id: 'r1N-texas-H',
    convention: 'texas',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => H(h) >= 6 && H(h) > S(h) && between(h, 10, 15),
    call: fixed(bid(4, 'D')),
    meaning: 'Texas transfer: 6+ hearts, game values, no slam interest',
    forcing: 'RELAY',
    priority: 90,
  },
  {
    id: 'r1N-texas-S',
    convention: 'texas',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => S(h) >= 6 && S(h) >= H(h) && between(h, 10, 15),
    call: fixed(bid(4, 'H')),
    meaning: 'Texas transfer: 6+ spades, game values, no slam interest',
    forcing: 'RELAY',
    priority: 90,
  },
  {
    id: 'r1N-stayman-54',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => hcp(h) >= 10 && ((H(h) === 5 && S(h) === 4) || (S(h) === 5 && H(h) === 4)),
    call: fixed(bid(2, 'C')),
    meaning: 'Stayman: asks for a 4-card major (here 5–4 in the majors with game values — Smolen territory later)',
    forcing: 'ASK',
    priority: 86,
  },
  {
    id: 'r1N-transfer-H',
    convention: 'jacoby-transfers',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => H(h) >= 5 && transferMajor(h) === 'H',
    call: fixed(bid(2, 'D')),
    meaning: 'Jacoby transfer: 5+ hearts, any strength — opener bids 2♥',
    forcing: 'RELAY',
    priority: 85,
  },
  {
    id: 'r1N-transfer-S',
    convention: 'jacoby-transfers',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => S(h) >= 5 && transferMajor(h) === 'S',
    call: fixed(bid(2, 'H')),
    meaning: 'Jacoby transfer: 5+ spades, any strength — opener bids 2♠',
    forcing: 'RELAY',
    priority: 85,
  },
  {
    id: 'r1N-stayman',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => hcp(h) >= 8 && hasFourCardMajor(h) && !hasFiveCardMajor(h) && !isFlat4333(h),
    call: fixed(bid(2, 'C')),
    meaning: 'Stayman: 8+ HCP, asks opener for a 4-card major',
    forcing: 'ASK',
    priority: 80,
  },
  {
    id: 'r1N-4NT',
    convention: 'core',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => between(h, 16, 17) && isBalanced(h) && !hasFiveCardMajor(h),
    call: fixed(bid(4, 'N')),
    meaning: 'Quantitative: 16–17, invites 6NT (not Blackwood!)',
    nuance: '4NT here is not Blackwood: no trump suit has been agreed, so it invites 6NT. Partner passes with a minimum (15) and bids slam with a maximum (17).',
    forcing: 'INV',
    priority: 60,
  },
  {
    id: 'r1N-3NT',
    convention: 'core',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => between(h, 10, 15) && !hasFiveCardMajor(h),
    call: fixed(bid(3, 'N')),
    meaning: 'To play: 10–15, no interest in a major fit',
    nuance: 'Bidding game directly says “stop here”. With a four-card major and game values you would use Stayman first, and with a five-card major a transfer.',
    forcing: 'SO',
    priority: 58,
  },
  {
    id: 'r1N-2NT',
    convention: 'core',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => between(h, 8, 9) && !hasFiveCardMajor(h),
    call: fixed(bid(2, 'N')),
    meaning: 'Invitational: 8–9, no 4-card major',
    forcing: 'INV',
    priority: 58,
  },
  {
    id: 'r1N-pass',
    convention: 'core',
    skill: 'notrump-responses',
    after: R1N,
    hand: (h) => hcp(h) <= 7 && !hasFiveCardMajor(h),
    call: fixed(PASS),
    meaning: 'Weak, no long major — pass',
    priority: 10,
  },
  // opener after Stayman
  {
    id: 'o1N-stay-2H',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P'],
    hand: (h) => H(h) >= 4,
    call: fixed(bid(2, 'H')),
    meaning: '4 hearts (may also hold 4 spades)',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1N-stay-2S',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P'],
    hand: (h) => S(h) >= 4 && H(h) < 4,
    call: fixed(bid(2, 'S')),
    meaning: '4 spades, denies 4 hearts',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1N-stay-2D',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P'],
    hand: (h) => !hasFourCardMajor(h),
    call: fixed(bid(2, 'D')),
    meaning: 'No 4-card major',
    forcing: 'NF',
    priority: 70,
  },
  // opener completes transfers (super-accept with 4 trumps and a maximum)
  {
    id: 'o1N-xfer-H-super',
    convention: 'jacoby-transfers',
    skill: 'notrump-responses',
    after: ['W:1N P 2D P'],
    hand: (h) => H(h) >= 4 && hcp(h) === 17,
    call: fixed(bid(3, 'H')),
    meaning: 'Super-accept: 4 hearts and a maximum',
    forcing: 'INV',
    priority: 72,
  },
  {
    id: 'o1N-xfer-H',
    convention: 'jacoby-transfers',
    skill: 'notrump-responses',
    after: ['W:1N P 2D P'],
    hand: () => true,
    call: fixed(bid(2, 'H')),
    meaning: 'Completes the transfer',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1N-xfer-S-super',
    convention: 'jacoby-transfers',
    skill: 'notrump-responses',
    after: ['W:1N P 2H P'],
    hand: (h) => S(h) >= 4 && hcp(h) === 17,
    call: fixed(bid(3, 'S')),
    meaning: 'Super-accept: 4 spades and a maximum',
    forcing: 'INV',
    priority: 72,
  },
  {
    id: 'o1N-xfer-S',
    convention: 'jacoby-transfers',
    skill: 'notrump-responses',
    after: ['W:1N P 2H P'],
    hand: () => true,
    call: fixed(bid(2, 'S')),
    meaning: 'Completes the transfer',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1N-texas-H',
    convention: 'texas',
    skill: 'notrump-responses',
    after: ['W:1N P 4D P'],
    hand: () => true,
    call: fixed(bid(4, 'H')),
    meaning: 'Completes the Texas transfer',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1N-texas-S',
    convention: 'texas',
    skill: 'notrump-responses',
    after: ['W:1N P 4H P'],
    hand: () => true,
    call: fixed(bid(4, 'S')),
    meaning: 'Completes the Texas transfer',
    forcing: 'NF',
    priority: 70,
  },

  // ---------- Strong 2♣ ----------
  {
    id: 'r2C-positive',
    convention: 'strong-2c',
    skill: 'strong-2c',
    after: ['W:2C P'],
    hand: (h) => hcp(h) >= 8 && positiveSuit(h) !== null,
    call: (h) => {
      const s = positiveSuit(h)!;
      return bid(s === 'H' || s === 'S' ? 2 : 3, s);
    },
    meaning: 'Positive response: 8+ HCP and a good 5+ card suit (game forcing)',
    forcing: 'GF',
    priority: 70,
  },
  {
    id: 'r2C-2D',
    convention: 'strong-2c',
    skill: 'strong-2c',
    after: ['W:2C P'],
    hand: () => true,
    call: fixed(bid(2, 'D')),
    meaning: '2♦ waiting: artificial, says nothing about diamonds',
    forcing: 'F1',
    priority: 50,
  },
  {
    id: 'o2C-2NT',
    convention: 'strong-2c',
    skill: 'strong-2c',
    after: ['W:2C P 2D P'],
    hand: (h) => isBalanced(h) && between(h, 22, 24),
    call: fixed(bid(2, 'N')),
    meaning: '22–24 balanced (responder may pass with nothing)',
    nuance: '2♣ is meant to force to game, but 2♣ – 2♦ – 2NT is the one exception: opener has described a balanced hand with a narrow range, so responder may pass with nothing.',
    forcing: 'NF',
    priority: 70,
  },

  // ---------- Weak twos ----------
  {
    id: 'rW2-2NT',
    convention: 'weak-twos',
    skill: 'weak-twos',
    after: ['W:2D P', 'W:2H P', 'W:2S P'],
    hand: (h) => hcp(h) >= 15,
    call: fixed(bid(2, 'N')),
    meaning: 'Feature ask: game interest; opener shows an outside A or K with a maximum',
    forcing: 'ASK',
    priority: 60,
  },
  {
    id: 'rW2-4M',
    convention: 'weak-twos',
    skill: 'weak-twos',
    after: ['W:2M P'],
    hand: (h, c) => suitLength(h, c.b.M) >= 3 && between(h, 15, 40) && quickTricksOk(h),
    call: bidVar(4, 'M'),
    meaning: 'To play: fit and enough for game',
    forcing: 'SO',
    priority: 65,
  },
  {
    id: 'rW2-raise',
    convention: 'weak-twos',
    skill: 'weak-twos',
    after: ['W:2x P'],
    when: (c) => c.b.x !== 'C', // 2♣ is strong
    hand: (h, c) => suitLength(h, c.b.x) >= 3 && hcp(h) <= 14,
    call: bidVar(3, 'x'),
    meaning: 'Preemptive raise (not invitational): 3+ support',
    nuance: 'Raising partner’s weak two is not an invitation. It is a blocking bid, and opener must pass even with a maximum.',
    forcing: 'SO',
    priority: 55,
  },
  {
    id: 'rW2-pass',
    convention: 'weak-twos',
    skill: 'weak-twos',
    after: ['W:2x P'],
    when: (c) => c.b.x !== 'C', // 2♣ is strong
    hand: (h) => hcp(h) <= 14,
    call: fixed(PASS),
    meaning: 'No fit, no game',
    priority: 10,
  },
];

function isFlat4333(h: Hand): boolean {
  return [H(h), S(h), suitLength(h, 'D'), suitLength(h, 'C')].sort().join('') === '3334';
}

function positiveSuit(h: Hand) {
  return (['S', 'H', 'D', 'C'] as const).find((s) => suitLength(h, s) >= 5 && isGoodSuit(h, s)) ?? null;
}

function quickTricksOk(h: Hand) {
  return hcp(h) >= 15;
}
