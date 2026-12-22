// Competitive bidding: overcalls, takeout doubles, advancing, negative doubles, DONT.
import { type Hand, type Suit, SUITS, hasStopper, hcp, isBalanced, suitLength } from '../cards';
import { DBL, PASS, bid } from '../auction';
import type { Rule, RuleCtx } from './types';
import { between, bidVar, fixed } from './helpers';

const RANK: Record<Suit, number> = { C: 0, D: 1, H: 2, S: 3 };
const L = suitLength;

/** Cheapest legal level for a suit after `over` was bid at `level`. */
function cheapest(level: number, over: Suit | 'N', s: Suit): number {
  if (over === 'N') return level + 1;
  return RANK[s] > RANK[over] ? level : level + 1;
}

function decentSuit(h: Hand, s: Suit): boolean {
  const honours = h.filter((c) => c.suit === s && c.rank >= 10).length; // A K Q J T
  return honours >= 2;
}

function bestOvercallSuit(h: Hand, opened: Suit, minLen: number): Suit | null {
  const elig = SUITS.filter((s) => s !== opened && L(h, s) >= minLen && decentSuit(h, s));
  if (!elig.length) return null;
  return elig.reduce((a, b) => (L(h, b) > L(h, a) || (L(h, b) === L(h, a) && RANK[b] > RANK[a]) ? b : a));
}

function takeoutShape(h: Hand, opened: Suit): boolean {
  return L(h, opened) <= 2 && SUITS.every((s) => s === opened || L(h, s) >= 3);
}

/** Advancer's suit after partner's takeout double: prefer 4+ major, then longest. */
function advanceSuit(h: Hand, opened: Suit): Suit {
  const others = SUITS.filter((s) => s !== opened);
  const majors = others.filter((s) => (s === 'H' || s === 'S') && L(h, s) >= 4);
  if (majors.length) return majors.reduce((a, b) => (L(h, b) > L(h, a) ? b : a));
  return others.reduce((a, b) => (L(h, b) > L(h, a) || (L(h, b) === L(h, a) && RANK[b] > RANK[a]) ? b : a));
}

const ov = (c: RuleCtx) => c.b.x;
/** Partner's overcall was a simple one, not a weak jump (e.g. 1♣ – 2♦ is a jump). */
const simpleOvercall = (c: RuleCtx) => {
  const overcall = c.key?.split(':')[1]?.trim().split(/\s+/)[1];
  return !overcall || overcall[0] === '1' || RANK[c.b.Y] < RANK[c.b.x];
};
/** Defence to preempts: 2♣ is strong, not a weak two. */
const notStrong2C = (c: RuleCtx) => c.b.x !== 'C';

export const COMPETITIVE: Rule[] = [
  // ---------- Direct-seat actions over a 1-level suit opening ----------
  {
    id: 'ov-1NT',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x'],
    hand: (h, c) => between(h, 15, 18) && isBalanced(h) && hasStopper(h, ov(c)),
    call: fixed(bid(1, 'N')),
    meaning: '1NT overcall: 15–18 balanced with a stopper in their suit',
    forcing: 'NF',
    priority: 85,
  },
  {
    id: 'ov-takeout-X',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x'],
    hand: (h, c) => hcp(h) >= 12 && takeoutShape(h, ov(c)),
    call: fixed(DBL),
    meaning: 'Takeout double: opening values, short in {x}, support for the unbid suits',
    forcing: 'F1',
    priority: 80,
  },
  {
    id: 'ov-strong-X',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x'],
    hand: (h) => hcp(h) >= 18,
    call: fixed(DBL),
    meaning: 'Double then bid again: 18+, too strong for a simple overcall',
    nuance: 'Double usually promises support for the unbid suits. Not here: when you bid your own suit next, partner knows you were simply too strong for an overcall.',
    forcing: 'F1',
    priority: 78,
  },
  {
    id: 'ov-wjo',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x'],
    hand: (h, c) => {
      const s = bestOvercallSuit(h, ov(c), 6);
      return between(h, 5, 10) && s !== null && L(h, s) === 6;
    },
    call: (h, c) => {
      const s = bestOvercallSuit(h, ov(c), 6)!;
      return bid(cheapest(1, ov(c), s) + 1, s);
    },
    meaning: 'Weak jump overcall: 6-card suit, 5–10 HCP',
    forcing: 'NF',
    priority: 72,
  },
  {
    id: 'ov-simple',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x'],
    hand: (h, c) => {
      const s = bestOvercallSuit(h, ov(c), 5);
      if (!s) return false;
      const lvl = cheapest(1, ov(c), s);
      return lvl === 1 ? between(h, 8, 17) : between(h, 11, 17);
    },
    call: (h, c) => {
      const s = bestOvercallSuit(h, ov(c), 5)!;
      return bid(cheapest(1, ov(c), s), s);
    },
    meaning: 'Simple overcall: 5+ card suit; 8–17 at the one level, 11–17 at the two level',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'ov-pass',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x'],
    hand: () => true,
    call: fixed(PASS),
    meaning: 'No suitable action',
    priority: 0,
  },

  // ---------- Advancing partner's takeout double ----------
  {
    id: 'adv-cue',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x X P'],
    hand: (h) => hcp(h) >= 12,
    call: (_h, c) => bid(2, c.b.x),
    meaning: 'Cue bid: 12+, game interest — asks doubler to describe further',
    forcing: 'F1',
    priority: 75,
  },
  {
    id: 'adv-1NT',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x X P'],
    hand: (h, c) =>
      between(h, 6, 10) && isBalanced(h) && hasStopper(h, c.b.x) && !['H', 'S'].some((m) => m !== c.b.x && L(h, m as Suit) >= 4),
    call: fixed(bid(1, 'N')),
    meaning: '6–10, balanced, stopper in their suit, no 4-card unbid major',
    forcing: 'NF',
    priority: 68,
  },
  {
    id: 'adv-jump',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x X P'],
    hand: (h) => between(h, 9, 11),
    call: (h, c) => {
      const s = advanceSuit(h, c.b.x);
      return bid(cheapest(1, c.b.x, s) + 1, s);
    },
    meaning: 'Jump in a suit: 9–11, invitational',
    forcing: 'INV',
    priority: 66,
  },
  {
    id: 'adv-simple',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x X P'],
    hand: (h) => hcp(h) <= 8,
    call: (h, c) => {
      const s = advanceSuit(h, c.b.x);
      return bid(cheapest(1, c.b.x, s), s);
    },
    meaning: 'Cheapest bid in best unbid suit: 0–8 (you must bid even with nothing)',
    nuance: 'Bidding after partner’s takeout double does not show values; you might have nothing. With 9–11, jump; with 12+, cue bid their suit.',
    forcing: 'NF',
    priority: 60,
  },

  // ---------- Advancing partner's overcall ----------
  {
    id: 'advo-cue',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x 1Y P', 'T:1x 2Y P'],
    when: simpleOvercall,
    hand: (h, c) => L(h, c.b.Y) >= 3 && hcp(h) >= 11,
    call: (_h, c) => bid(2, c.b.x),
    meaning: 'Cue bid: limit raise or better in partner’s suit',
    forcing: 'F1',
    priority: 76,
  },
  {
    id: 'advo-jump-raise',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x 1Y P'],
    hand: (h, c) => L(h, c.b.Y) >= 4 && hcp(h) <= 9,
    call: bidVar(3, 'Y'),
    meaning: 'Jump raise: preemptive, 4+ support (with a good hand, cue bid instead)',
    nuance: 'In competition a jump raise is weak (it blocks the opponents). With a good raise, cue bid their suit instead.',
    forcing: 'NF',
    priority: 75,
  },
  {
    id: 'advo-raise',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x 1Y P', 'T:1x 2Y P'],
    when: simpleOvercall,
    hand: (h, c) => L(h, c.b.Y) >= 3 && between(h, 6, 10),
    call: (_h, c) => {
      const lvl = c.b.Y && RANK[c.b.Y] > RANK[c.b.x] ? 2 : 3;
      return bid(lvl, c.b.Y);
    },
    meaning: 'Simple raise of the overcall: 3+ support, 6–10',
    forcing: 'NF',
    priority: 74,
  },
  {
    id: 'advo-wjo-raise',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x 2Y P'],
    when: (c) => !simpleOvercall(c),
    hand: (h, c) => L(h, c.b.Y) >= 3 && hcp(h) <= 14,
    call: (_h, c) => bid(3, c.b.Y),
    meaning: 'Raise of partner’s weak jump overcall: 3+ support, preemptive (not invitational)',
    forcing: 'NF',
    priority: 68,
  },
  {
    id: 'advo-1NT',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x 1Y P'],
    hand: (h, c) => between(h, 8, 11) && isBalanced(h) && hasStopper(h, c.b.x) && L(h, c.b.Y) < 3,
    call: fixed(bid(1, 'N')),
    meaning: '8–11, balanced, stopper in their suit, no fit',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'advo-pass',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x 1Y P', 'T:1x 2Y P'],
    hand: (h) => hcp(h) <= 7,
    call: fixed(PASS),
    meaning: 'Nothing to add',
    priority: 5,
  },

  // ---------- Responder after an overcall: negative doubles & free bids ----------
  {
    id: 'neg-X-1C1D',
    convention: 'negative-doubles',
    skill: 'negative-doubles',
    after: ['W:1C 1D'],
    hand: (h) => hcp(h) >= 6 && L(h, 'H') >= 4 && L(h, 'S') >= 4,
    call: fixed(DBL),
    meaning: 'Negative double: both majors (4–4+), 6+',
    forcing: 'F1',
    priority: 75,
  },
  ...(['H', 'S'] as Suit[]).map(
    (M): Rule => ({
      id: `free-1${M}-over-1D`,
      convention: 'negative-doubles',
      skill: 'negative-doubles',
      after: ['W:1C 1D'],
      hand: (h) => hcp(h) >= 6 && L(h, M) >= 4 && !(L(h, 'H') >= 4 && L(h, 'S') >= 4 && L(h, 'H') + L(h, 'S') === 8) &&
        (M === 'S' ? L(h, 'S') > L(h, 'H') || (L(h, 'S') >= 5 && L(h, 'S') === L(h, 'H')) : L(h, 'H') >= L(h, 'S') && !(L(h, 'S') >= 5 && L(h, 'S') === L(h, 'H'))),
      call: fixed(bid(1, M)),
      meaning: `4+ ${M === 'S' ? 'spades' : 'hearts'}, 6+ (a free bid at the one level; with both majors 4–4 use the negative double)`,
      forcing: 'F1',
      priority: 70,
    }),
  ),
  {
    id: 'neg-X-1m1H',
    convention: 'negative-doubles',
    skill: 'negative-doubles',
    after: ['W:1m 1H'],
    hand: (h) => hcp(h) >= 6 && L(h, 'S') === 4,
    call: fixed(DBL),
    meaning: 'Negative double: exactly 4 spades (1♠ would promise 5+), 6+',
    nuance: 'Here a double shows exactly four spades. Bidding 1♠ would promise five.',
    forcing: 'F1',
    priority: 75,
  },
  {
    id: 'free-1S-over-1H',
    convention: 'negative-doubles',
    skill: 'negative-doubles',
    after: ['W:1m 1H'],
    hand: (h) => hcp(h) >= 6 && L(h, 'S') >= 5,
    call: fixed(bid(1, 'S')),
    meaning: '5+ spades, 6+ (with exactly four, use the negative double)',
    forcing: 'F1',
    priority: 74,
  },
  {
    id: 'neg-X-1x1S',
    convention: 'negative-doubles',
    skill: 'negative-doubles',
    after: ['W:1m 1S'],
    hand: (h) => hcp(h) >= 6 && L(h, 'H') >= 4 && !(L(h, 'H') >= 5 && hcp(h) >= 10),
    call: fixed(DBL),
    meaning: 'Negative double: 4+ hearts, 6+ (5+ hearts with 10+ could bid 2♥ instead)',
    forcing: 'F1',
    priority: 75,
  },
  {
    id: 'neg-X-1H1S',
    convention: 'negative-doubles',
    skill: 'negative-doubles',
    after: ['W:1H 1S'],
    hand: (h) => hcp(h) >= 6 && L(h, 'C') >= 4 && L(h, 'D') >= 4 && L(h, 'H') < 3,
    call: fixed(DBL),
    meaning: 'Negative double: both minors, 6+',
    forcing: 'F1',
    priority: 75,
  },
  {
    id: 'neg-X-2level',
    convention: 'negative-doubles',
    skill: 'negative-doubles',
    after: ['W:1x 2Y'],
    hand: (h, c) => {
      const unbidMajors = (['H', 'S'] as Suit[]).filter((m) => m !== c.b.x && m !== c.b.Y);
      return hcp(h) >= 8 && unbidMajors.length > 0 && unbidMajors.every((m) => L(h, m) >= 4) && L(h, c.b.x) < 3;
    },
    call: fixed(DBL),
    meaning: 'Negative double at the two level: 8+, 4+ in the unbid major(s)',
    forcing: 'F1',
    priority: 75,
  },
  {
    id: 'comp-raise-M',
    convention: 'core',
    skill: 'competitive-responses',
    after: ['W:1M 1Y', 'W:1M 2Y'],
    hand: (h, c) => L(h, c.b.M) >= 3 && between(h, 6, 9),
    call: (_h, c) => bid(2, c.b.M),
    meaning: 'Simple raise in competition: 3+ support, 6–9',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'comp-1NT',
    convention: 'core',
    skill: 'competitive-responses',
    after: ['W:1x 1Y'],
    hand: (h, c) => between(h, 8, 10) && isBalanced(h) && hasStopper(h, c.b.Y),
    call: fixed(bid(1, 'N')),
    meaning: '8–10, balanced, stopper in their suit',
    forcing: 'NF',
    priority: 60,
  },
  {
    id: 'comp-pass',
    convention: 'core',
    skill: 'competitive-responses',
    after: ['W:1x 1Y', 'W:1x 2Y'],
    hand: (h) => hcp(h) <= 5,
    call: fixed(PASS),
    meaning: 'Too weak to act',
    priority: 5,
  },

  // ---------- Over their weak two / three-level preempt ----------
  {
    id: 'w2d-2NT',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:2x'],
    when: notStrong2C,
    hand: (h, c) => between(h, 15, 18) && isBalanced(h) && hasStopper(h, c.b.x),
    call: fixed(bid(2, 'N')),
    meaning: '2NT over their weak two: 15–18 balanced with a stopper',
    forcing: 'NF',
    priority: 85,
  },
  {
    id: 'w2d-X',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:2x'],
    when: notStrong2C,
    hand: (h, c) => (hcp(h) >= 13 && takeoutShape(h, c.b.x)) || hcp(h) >= 18,
    call: fixed(DBL),
    meaning: 'Takeout double of a preempt: opening values or better, short in {x}',
    forcing: 'F1',
    priority: 80,
  },
  {
    id: 'w2d-X-3',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:3x'],
    hand: (h, c) => (hcp(h) >= 13 && takeoutShape(h, c.b.x)) || hcp(h) >= 18,
    call: fixed(DBL),
    meaning: 'Takeout double of a preempt: opening values or better, short in {x}',
    forcing: 'F1',
    priority: 80,
  },
  {
    id: 'w2d-suit',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:2x'],
    when: notStrong2C,
    hand: (h, c) => {
      const s = bestOvercallSuit(h, c.b.x, 5);
      return !!s && between(h, 12, 17) && (L(h, s) >= 6 || cheapest(2, c.b.x, s) === 2);
    },
    call: (h, c) => {
      const s = bestOvercallSuit(h, c.b.x, 5)!;
      return bid(cheapest(2, c.b.x, s), s);
    },
    meaning: 'Overcall of their weak two: a good suit and sound opening values',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'w3d-3NT',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:3x'],
    hand: (h, c) => between(h, 16, 21) && hasStopper(h, c.b.x),
    call: fixed(bid(3, 'N')),
    meaning: '3NT over their preempt: to play, with a stopper (wide range)',
    forcing: 'SO',
    priority: 82,
  },
  {
    id: 'pre-pass',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:2x'],
    when: notStrong2C,
    hand: () => true,
    call: fixed(PASS),
    meaning: 'No sound action over the preempt',
    priority: 0,
  },
  {
    id: 'pre-pass-3',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:3x'],
    hand: () => true,
    call: fixed(PASS),
    meaning: 'No sound action over the preempt',
    priority: 0,
  },

  // ---------- Balancing (pass-out seat) ----------
  {
    id: 'bal-1NT',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x P P'],
    hand: (h, c) => between(h, 11, 14) && isBalanced(h) && hasStopper(h, c.b.x),
    call: fixed(bid(1, 'N')),
    meaning: 'Balancing 1NT: about 11–14 balanced (lighter than direct)',
    nuance: 'In the balancing seat, 1NT is lighter (about 11–14) than a direct 1NT overcall (15–18): the auction tells you partner has some values.',
    forcing: 'NF',
    priority: 84,
  },
  {
    id: 'bal-X',
    convention: 'core',
    skill: 'takeout-doubles',
    after: ['T:1x P P'],
    hand: (h, c) => (hcp(h) >= 9 && takeoutShape(h, c.b.x)) || hcp(h) >= 15,
    call: fixed(DBL),
    meaning: 'Balancing double: shortness in {x}, about 9+ (partner may be trapped with a strong hand)',
    forcing: 'F1',
    priority: 80,
  },
  {
    id: 'bal-suit',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x P P'],
    hand: (h, c) => {
      const s = bestOvercallSuit(h, c.b.x, 5);
      return !!s && between(h, 7, 16);
    },
    call: (h, c) => {
      const s = bestOvercallSuit(h, c.b.x, 5)!;
      return bid(cheapest(1, c.b.x, s), s);
    },
    meaning: 'Balancing overcall: 5+ card suit, can be a little light',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'bal-pass',
    convention: 'core',
    skill: 'overcalls',
    after: ['T:1x P P'],
    hand: () => true,
    call: fixed(PASS),
    meaning: 'Let them play one of a suit',
    priority: 0,
  },

  // ---------- DONT over their 1NT ----------
  ...dontRules(),
];

function dontRules(): Rule[] {
  const AFTER = ['T:1N', 'T:1N P P'];
  const two = (lo: Suit, hiSuits: Suit[]) => (h: Hand) =>
    between(h, 8, 15) && L(h, lo) >= 4 && hiSuits.some((s) => L(h, s) >= 4) && L(h, lo) + Math.max(...hiSuits.map((s) => L(h, s))) >= 9;
  return [
    {
      id: 'dont-2H',
      convention: 'dont',
      skill: 'dont',
      after: AFTER,
      hand: (h) => between(h, 8, 15) && L(h, 'H') >= 4 && L(h, 'S') >= 4 && L(h, 'H') + L(h, 'S') >= 9,
      call: fixed(bid(2, 'H')),
      meaning: 'DONT: hearts and spades (5–4 or better)',
      forcing: 'NF',
      priority: 76,
    },
    {
      id: 'dont-2D',
      convention: 'dont',
      skill: 'dont',
      after: AFTER,
      hand: two('D', ['H', 'S']),
      call: fixed(bid(2, 'D')),
      meaning: 'DONT: diamonds and a higher suit (5–4 or better)',
      forcing: 'NF',
      priority: 75,
    },
    {
      id: 'dont-2C',
      convention: 'dont',
      skill: 'dont',
      after: AFTER,
      hand: two('C', ['D', 'H', 'S']),
      call: fixed(bid(2, 'C')),
      meaning: 'DONT: clubs and a higher suit (5–4 or better)',
      forcing: 'NF',
      priority: 74,
    },
    {
      id: 'dont-2S',
      convention: 'dont',
      skill: 'dont',
      after: AFTER,
      hand: (h) => between(h, 8, 15) && L(h, 'S') >= 6,
      call: fixed(bid(2, 'S')),
      meaning: 'DONT: natural, 6+ spades',
      forcing: 'NF',
      priority: 73,
    },
    {
      id: 'dont-X',
      convention: 'dont',
      skill: 'dont',
      after: AFTER,
      hand: (h) => between(h, 8, 15) && (['C', 'D', 'H'] as Suit[]).some((s) => L(h, s) >= 6),
      call: fixed(DBL),
      meaning: 'DONT: a one-suited hand (6+ clubs, diamonds or hearts); partner relays 2♣',
      forcing: 'RELAY',
      priority: 72,
    },
    {
      id: 'dont-pass',
      convention: 'dont',
      skill: 'dont',
      after: AFTER,
      hand: () => true,
      call: fixed(PASS),
      meaning: 'No suitable DONT action',
      priority: 0,
    },
    {
      id: 'dont-adv-relay',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N X P'],
      hand: () => true,
      call: fixed(bid(2, 'C')),
      meaning: 'Relay: “bid your suit” (pass with clubs)',
      forcing: 'RELAY',
      priority: 50,
    },
    {
      id: 'dont-adv-2C-pass',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N 2C P'],
      hand: (h) => L(h, 'C') >= 3,
      call: fixed(PASS),
      meaning: 'Happy to play clubs',
      priority: 50,
    },
    {
      id: 'dont-adv-2C-ask',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N 2C P'],
      hand: () => true,
      call: fixed(bid(2, 'D')),
      meaning: 'Relay: “show your other suit”',
      forcing: 'RELAY',
      priority: 40,
    },
    {
      id: 'dont-adv-2D-pass',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N 2D P'],
      hand: (h) => L(h, 'D') >= 3,
      call: fixed(PASS),
      meaning: 'Happy to play diamonds',
      priority: 50,
    },
    {
      id: 'dont-adv-2D-ask',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N 2D P'],
      hand: () => true,
      call: fixed(bid(2, 'H')),
      meaning: 'Pass-or-correct: play 2♥ or partner corrects to 2♠',
      forcing: 'RELAY',
      priority: 40,
    },
    {
      id: 'dont-adv-2H',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N 2H P'],
      hand: (h) => L(h, 'S') > L(h, 'H'),
      call: fixed(bid(2, 'S')),
      meaning: 'Preference for spades',
      forcing: 'NF',
      priority: 50,
    },
    {
      id: 'dont-adv-2H-pass',
      convention: 'dont',
      skill: 'dont',
      after: ['T:1N 2H P'],
      hand: () => true,
      call: fixed(PASS),
      meaning: 'Preference for hearts',
      priority: 40,
    },
  ];
}
