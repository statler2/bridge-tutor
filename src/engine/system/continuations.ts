// Second-round rules: opener after Jacoby 2NT, responder after the forcing 1NT,
// opener after the weak-two feature ask, responder after Stayman/transfers.
import { type Hand, type Suit, hcp, isBalanced, isGoodSuit, suitLength } from '../cards';
import { PASS, bid } from '../auction';
import type { Rule } from './types';
import { between, bidVar, fixed } from './helpers';

const L = suitLength;
const SIDE: Suit[] = ['C', 'D', 'H', 'S'];

function shortSuit(h: Hand, trump: Suit): Suit | null {
  return SIDE.filter((s) => s !== trump).find((s) => L(h, s) <= 1) ?? null;
}
function goodFiveSide(h: Hand, trump: Suit): Suit | null {
  return SIDE.filter((s) => s !== trump).find((s) => L(h, s) >= 5 && isGoodSuit(h, s)) ?? null;
}

const RANK: Record<Suit, number> = { C: 0, D: 1, H: 2, S: 3 };
const O1 = ['W:1x P 1Y P'];

/** Opener's second suit (4+) after a one-level response, cheapest first. */
function secondSuit(h: Hand, first: Suit, resp: Suit): Suit | null {
  const cands = (['C', 'D', 'H', 'S'] as Suit[]).filter((s) => s !== first && s !== resp && L(h, s) >= 4);
  return cands.sort((a, b) => L(h, b) - L(h, a) || RANK[a] - RANK[b])[0] ?? null;
}
const raiseLen = (y: Suit) => (y === 'H' || y === 'S' ? 4 : 5);

export const CONTINUATIONS: Rule[] = [
  // ---------- Opener's rebid after a one-level response ----------
  {
    id: 'o1-raise-4',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => L(h, c.b.Y) >= raiseLen(c.b.Y) && hcp(h) >= 19,
    call: (_h, c) => bid(c.b.Y === 'H' || c.b.Y === 'S' ? 4 : 3, c.b.Y),
    meaning: 'Raise to game: 4-card support, 19+ (opener’s strongest raise)',
    nuance: 'Opener jumping to game here shows a strong hand (19+), the opposite of fast arrival. Fast arrival only applies once the auction is forced to game. Partner’s one-level response could be as weak as 6 points, so opener must bid game on their own strength.',
    forcing: 'SO',
    priority: 81,
  },
  {
    id: 'o1-raise-3',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => L(h, c.b.Y) >= raiseLen(c.b.Y) && between(h, 16, 18),
    call: bidVar(3, 'Y'),
    meaning: 'Jump raise: 4-card support, 16–18 (invitational)',
    nuance: 'This jump invites game but does not force it: partner passes with a bare minimum (6–7) and bids game with more.',
    forcing: 'INV',
    priority: 80,
  },
  {
    id: 'o1-raise-2',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => L(h, c.b.Y) >= raiseLen(c.b.Y) && hcp(h) <= 15,
    call: bidVar(2, 'Y'),
    meaning: 'Single raise: 4-card support, minimum (12–15)',
    forcing: 'NF',
    priority: 80,
  },
  {
    id: 'o1-2NT',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => isBalanced(h) && between(h, 18, 19) && L(h, c.b.Y) < 4,
    call: fixed(bid(2, 'N')),
    meaning: '18–19 balanced (too strong to open 1NT)',
    nuance: 'After a one-level response, a jump to 2NT shows 18–19 balanced. Compare: after a 2/1 response, opener’s 2NT shows a minimum, because the auction is already forced to game and there is no need to jump.',
    forcing: 'INV',
    priority: 78,
  },
  {
    id: 'o1-1S',
    convention: 'core',
    skill: 'openings',
    after: ['W:1m P 1H P'],
    hand: (h) => L(h, 'S') >= 4 && L(h, 'H') < 4 && hcp(h) <= 18,
    call: fixed(bid(1, 'S')),
    meaning: 'Four spades (no heart fit), 12–18 — the cheapest way to show the major',
    forcing: 'NF',
    priority: 76,
  },
  {
    id: 'o1-new-1',
    convention: 'core',
    skill: 'openings',
    after: ['W:1C P 1D P'],
    hand: (h) => (L(h, 'H') >= 4 || L(h, 'S') >= 4) && hcp(h) <= 18,
    call: (h) => bid(1, L(h, 'H') >= 4 ? 'H' : 'S'),
    meaning: 'A four-card major at the one level (hearts first with both), 12–18',
    forcing: 'NF',
    priority: 76,
  },
  {
    id: 'o1-jump-shift',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => !!secondSuit(h, c.b.x, c.b.Y) && hcp(h) >= 19,
    call: (h, c) => {
      const s = secondSuit(h, c.b.x, c.b.Y)!;
      return bid(RANK[s] > RANK[c.b.Y] ? 2 : 3, s);
    },
    meaning: 'Jump shift: 4+ cards in a new suit, 19+ (game forcing)',
    forcing: 'GF',
    priority: 77,
  },
  {
    id: 'o1-3NT',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => L(h, c.b.x) >= 6 && hcp(h) >= 19,
    call: fixed(bid(3, 'N')),
    meaning: 'Long strong suit and 19+: bid game in notrump',
    forcing: 'SO',
    priority: 75,
  },
  {
    id: 'o1-reverse',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => {
      const s = secondSuit(h, c.b.x, c.b.Y);
      return !!s && RANK[s] > RANK[c.b.x] && hcp(h) >= 16 && L(h, c.b.x) > L(h, s) && !(s === 'S' && c.b.Y === 'H');
    },
    call: (h, c) => bid(2, secondSuit(h, c.b.x, c.b.Y)!),
    meaning: 'Reverse: higher-ranking second suit at the two level — 16+, first suit longer (forcing)',
    nuance: 'A reverse is not a jump, yet it shows extras (16+). It pushes partner to the three level just to choose between your suits, so opener needs a good hand to do it.',
    forcing: 'F1',
    priority: 74,
  },
  {
    id: 'o1-1NT',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h) => isBalanced(h) && between(h, 12, 14),
    call: fixed(bid(1, 'N')),
    meaning: '12–14 balanced, no fit',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1-rebid-3',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => L(h, c.b.x) >= 6 && between(h, 16, 18),
    call: bidVar(3, 'x'),
    meaning: 'Jump rebid: good 6+ card suit, 16–18 (invitational)',
    forcing: 'INV',
    priority: 69,
  },
  {
    id: 'o1-rebid-2',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => L(h, c.b.x) >= 6 && hcp(h) <= 15,
    call: bidVar(2, 'x'),
    meaning: 'Rebid of a 6+ card suit, minimum',
    forcing: 'NF',
    priority: 68,
  },
  {
    id: 'o1-new-lower',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: (h, c) => {
      const s = secondSuit(h, c.b.x, c.b.Y);
      return !!s && RANK[s] < RANK[c.b.x] && hcp(h) <= 18;
    },
    call: (h, c) => bid(2, secondSuit(h, c.b.x, c.b.Y)!),
    meaning: 'New lower-ranking suit (not a reverse): 4+ cards, 12–18',
    forcing: 'NF',
    priority: 66,
  },
  {
    id: 'o1-default',
    convention: 'core',
    skill: 'openings',
    after: O1,
    hand: () => true,
    call: (h, c) => (isBalanced(h) || L(h, c.b.x) < 5 ? bid(1, 'N') : bid(2, c.b.x)),
    meaning: 'Nothing better: rebid 1NT or the opening suit',
    forcing: 'NF',
    priority: 20,
  },

  // ---------- Opener after Jacoby 2NT ----------
  {
    id: 'j2n-short',
    convention: 'jacoby-2nt',
    skill: 'jacoby-2nt',
    after: ['W:1M P 2N P'],
    hand: (h, c) => shortSuit(h, c.b.M) !== null,
    call: (h, c) => bid(3, shortSuit(h, c.b.M)!),
    meaning: 'Singleton or void in the bid suit (any strength)',
    forcing: 'GF',
    priority: 75,
  },
  {
    id: 'j2n-side5',
    convention: 'jacoby-2nt',
    skill: 'jacoby-2nt',
    after: ['W:1M P 2N P'],
    hand: (h, c) => goodFiveSide(h, c.b.M) !== null && shortSuit(h, c.b.M) === null,
    call: (h, c) => bid(4, goodFiveSide(h, c.b.M)!),
    meaning: 'A good 5-card side suit (two of the top three honours)',
    forcing: 'GF',
    priority: 74,
  },
  {
    id: 'j2n-3M',
    convention: 'jacoby-2nt',
    skill: 'jacoby-2nt',
    after: ['W:1M P 2N P'],
    hand: (h) => hcp(h) >= 18,
    call: bidVar(3, 'M'),
    meaning: 'Extras (18+), no shortness — slam interest',
    nuance: 'The cheapest bid in the agreed suit is the strongest one here (18+). Slow shows strength: it leaves the most room to look for slam. Jumping to four would show a minimum.',
    forcing: 'GF',
    priority: 70,
  },
  {
    id: 'j2n-3N',
    convention: 'jacoby-2nt',
    skill: 'jacoby-2nt',
    after: ['W:1M P 2N P'],
    hand: (h) => between(h, 15, 17),
    call: fixed(bid(3, 'N')),
    meaning: 'Medium (15–17), no shortness',
    nuance: '3NT here is not a suggestion to play notrump. Partner’s 2NT already agreed your major; 3NT is a code for a medium hand (15–17) with no shortness. Four of the major would be the minimum (fast arrival).',
    forcing: 'GF',
    priority: 70,
  },
  {
    id: 'j2n-4M',
    convention: 'jacoby-2nt',
    skill: 'jacoby-2nt',
    after: ['W:1M P 2N P'],
    hand: (h) => hcp(h) <= 14,
    call: bidVar(4, 'M'),
    meaning: 'Minimum, no shortness — the weakest rebid (fast arrival)',
    nuance: 'This is fast arrival in its purest form: the trump suit is agreed and game is forced, so jumping straight to game is the weakest rebid. The slower bids are stronger: 3NT shows 15–17 and three of the major shows 18+.',
    forcing: 'SO',
    priority: 70,
  },

  // ---------- Responder after 1M – 1NT – 2x ----------
  {
    id: 'f1n-3card-limit',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P 2Y P'],
    hand: (h, c) => L(h, c.b.M) === 3 && between(h, 10, 12),
    call: bidVar(3, 'M'),
    meaning: 'Three-card limit raise (10–12): came via the forcing 1NT',
    forcing: 'INV',
    priority: 75,
  },
  {
    id: 'f1n-preference',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P 2Y P'],
    hand: (h, c) => c.b.Y !== c.b.M && L(h, c.b.M) >= 2 && L(h, c.b.M) >= L(h, c.b.Y) && hcp(h) <= 9,
    call: bidVar(2, 'M'),
    meaning: 'Preference to opener’s major (often only two cards — opener’s minor may be just three)',
    nuance: 'Going back to opener’s major with only two cards is normal here: opener’s second suit may be a three-card minor, so the major is usually the safer fit.',
    forcing: 'NF',
    priority: 65,
  },
  {
    id: 'f1n-2NT',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P 2Y P'],
    hand: (h, c) => between(h, 11, 12) && isBalanced(h) && L(h, c.b.M) <= 2,
    call: fixed(bid(2, 'N')),
    meaning: 'Invitational, 11–12, balanced, no fit',
    forcing: 'INV',
    priority: 64,
  },
  {
    id: 'f1n-pass',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P 2Y P'],
    hand: (h, c) => c.b.Y !== c.b.M && hcp(h) <= 9 && L(h, c.b.Y) > L(h, c.b.M),
    call: fixed(PASS),
    meaning: 'Pass: a better fit in opener’s second suit, minimum values',
    priority: 55,
  },
  {
    id: 'f1n-2M-pass',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P 2M P'],
    hand: (h) => hcp(h) <= 9,
    call: fixed(PASS),
    meaning: 'Opener showed a minimum with six — no game',
    priority: 55,
  },

  // ---------- Weak two: opener answers the 2NT feature ask ----------
  {
    id: 'w2-feature',
    convention: 'weak-twos',
    skill: 'weak-twos',
    after: ['W:2M P 2N P'],
    hand: (h, c) => hcp(h) >= 9 && featureSuit(h, c.b.M) !== null,
    call: (h, c) => bid(3, featureSuit(h, c.b.M)!),
    meaning: 'Maximum, with an outside ace or king (a “feature”) in this suit',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'w2-min',
    convention: 'weak-twos',
    skill: 'weak-twos',
    after: ['W:2M P 2N P'],
    hand: () => true,
    call: bidVar(3, 'M'),
    meaning: 'Minimum (or no feature): rebid the suit',
    forcing: 'NF',
    priority: 50,
  },

  // ---------- Responder after Stayman ----------
  {
    id: 'stay-fit-game',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P 2M P'],
    hand: (h, c) => L(h, c.b.M) >= 4 && between(h, 10, 15),
    call: bidVar(4, 'M'),
    meaning: 'Fit found, game values',
    forcing: 'SO',
    priority: 70,
  },
  {
    id: 'stay-fit-inv',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P 2M P'],
    hand: (h, c) => L(h, c.b.M) >= 4 && between(h, 8, 9),
    call: bidVar(3, 'M'),
    meaning: 'Fit found, invitational (8–9)',
    forcing: 'INV',
    priority: 70,
  },
  {
    id: 'stay-2H-2S',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P 2H P'],
    hand: (h) => L(h, 'S') >= 4 && L(h, 'H') < 4 && between(h, 8, 9),
    call: fixed(bid(2, 'S')),
    meaning: 'Four spades (no heart fit), invitational values',
    forcing: 'INV',
    priority: 68,
  },
  {
    id: 'stay-nofit-3N',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P 2x P'],
    hand: (h, c) => between(h, 10, 15) && !(c.b.x !== 'D' && L(h, c.b.x) >= 4),
    call: fixed(bid(3, 'N')),
    meaning: 'No major fit, game values: to play',
    forcing: 'SO',
    priority: 65,
  },
  {
    id: 'stay-nofit-2N',
    convention: 'stayman',
    skill: 'notrump-responses',
    after: ['W:1N P 2C P 2x P'],
    hand: (h, c) => between(h, 8, 9) && !(c.b.x !== 'D' && L(h, c.b.x) >= 4),
    call: fixed(bid(2, 'N')),
    meaning: 'No fit, invitational (8–9)',
    forcing: 'INV',
    priority: 64,
  },

  // ---------- Responder after a completed transfer ----------
  ...(['H', 'S'] as Suit[]).flatMap((M): Rule[] => {
    const relay = M === 'H' ? '2D' : '2H';
    const after = [`W:1N P ${relay} P 2${M} P`];
    const sym = M === 'H' ? '♥' : '♠';
    return [
      {
        id: `xfer-${M}-pass`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after,
        hand: (h) => hcp(h) <= 7,
        call: fixed(PASS),
        meaning: `Weak: transferred to play in 2${sym}`,
        priority: 60,
      },
      {
        id: `xfer-${M}-2N`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after,
        hand: (h) => between(h, 8, 9) && L(h, M) === 5,
        call: fixed(bid(2, 'N')),
        meaning: `Invitational with exactly five ${sym}`,
        forcing: 'INV',
        priority: 60,
      },
      {
        id: `xfer-${M}-3M`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after,
        hand: (h) => between(h, 8, 9) && L(h, M) >= 6,
        call: fixed(bid(3, M)),
        meaning: `Invitational with six or more ${sym}`,
        forcing: 'INV',
        priority: 60,
      },
      {
        id: `xfer-${M}-3N`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after,
        hand: (h) => between(h, 10, 15) && L(h, M) === 5,
        call: fixed(bid(3, 'N')),
        meaning: `Game values with exactly five ${sym}: opener chooses 3NT or 4${sym}`,
        forcing: 'NF',
        priority: 60,
      },
      {
        id: `xfer-${M}-4M`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after,
        hand: (h) => between(h, 10, 15) && L(h, M) >= 6,
        call: fixed(bid(4, M)),
        meaning: `Six-plus ${sym}, mild slam interest (with none, Texas was better)`,
        forcing: 'SO',
        priority: 60,
      },
      // opener after responder's 3NT / 2NT
      {
        id: `xfer-${M}-o-3N`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after: [`W:1N P ${relay} P 2${M} P 3N P`],
        hand: (h) => L(h, M) >= 3,
        call: fixed(bid(4, M)),
        meaning: `Three-card support: play the 5-3 fit`,
        forcing: 'SO',
        priority: 60,
      },
      {
        id: `xfer-${M}-o-3N-pass`,
        convention: 'jacoby-transfers',
        skill: 'notrump-responses',
        after: [`W:1N P ${relay} P 2${M} P 3N P`],
        hand: () => true,
        call: fixed(PASS),
        meaning: 'Only two-card support: stay in 3NT',
        priority: 50,
      },
    ];
  }),
];

function featureSuit(h: Hand, trump: Suit): Suit | null {
  return (['C', 'D', 'H', 'S'] as Suit[]).find(
    (s) => s !== trump && (h.some((c) => c.suit === s && c.rank === 14) || h.some((c) => c.suit === s && c.rank === 13)),
  ) ?? null;
}
