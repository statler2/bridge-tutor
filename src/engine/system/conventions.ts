// Optional conventions (Milestone 4). Each rule is tagged with its convention id, so it
// only plays when the user has that convention switched on. Where a convention replaces a
// natural meaning, the natural rule carries `off: '<id>'` (see responses.ts).
import { type Hand, type Suit, hasStopper, hcp, isBalanced, suitLength } from '../cards';
import { DBL, PASS, bid } from '../auction';
import type { Rule } from './types';
import { between, bidVar, fixed, hasFourCardMajor } from './helpers';

const L = suitLength;
const RANK: Record<Suit, number> = { C: 0, D: 1, H: 2, S: 3 };
const SYM: Record<Suit, string> = { C: '♣', D: '♦', H: '♥', S: '♠' };
const ALL: Suit[] = ['C', 'D', 'H', 'S'];
const aces = (h: Hand) => h.filter((c) => c.rank === 14).length;
const minorSup = (h: Hand, m: Suit) => L(h, m) >= (m === 'C' ? 5 : 4);
/** Strength for two-suited overcalls: weak (7–11) or strong (16+), not the middle. */
const twoSuitedStrength = (h: Hand) => between(h, 7, 11) || hcp(h) >= 16;

/** The two lowest-ranking suits other than `opened` (Unusual 2NT). */
function lowestTwo(opened: Suit): [Suit, Suit] {
  const s = ALL.filter((x) => x !== opened);
  return [s[0], s[1]];
}

/** Longer of two suits; ties go to the cheaper one. */
const longer = (h: Hand, a: Suit, b: Suit) => (L(h, b) > L(h, a) ? b : a);

// ---------- Inverted minors ----------
const INVERTED: Rule[] = [
  {
    id: 'inv-2m',
    convention: 'inverted-minors',
    skill: 'inverted-minors',
    after: ['W:1m P'],
    hand: (h, c) => hcp(h) >= 10 && minorSup(h, c.b.m) && !hasFourCardMajor(h),
    call: bidVar(2, 'm'),
    meaning: 'Inverted raise: 10+ HCP, good {m} support, no 4-card major (forcing)',
    nuance: 'With inverted minors the single raise is the strong one (10+) and the jump raise is weak: the reverse of what you might expect.',
    forcing: 'F1',
    priority: 57,
  },
  {
    id: 'inv-3m',
    convention: 'inverted-minors',
    skill: 'inverted-minors',
    after: ['W:1m P'],
    hand: (h, c) => between(h, 4, 9) && minorSup(h, c.b.m) && L(h, c.b.m) >= 5 && !hasFourCardMajor(h),
    call: bidVar(3, 'm'),
    meaning: 'Preemptive raise (inverted minors): weak, 5+ {m}, no 4-card major',
    nuance: 'With inverted minors the jump raise is the weak one and the single raise is strong (10+): the reverse of what you might expect.',
    forcing: 'NF',
    priority: 56,
  },
  {
    id: 'inv-o-2NT',
    convention: 'inverted-minors',
    skill: 'inverted-minors',
    after: ['W:1m P 2m P'],
    hand: (h) => between(h, 12, 14) && isBalanced(h),
    call: fixed(bid(2, 'N')),
    meaning: 'Minimum balanced hand (12–14) after an inverted raise',
    forcing: 'NF',
    priority: 60,
  },
  {
    id: 'inv-o-3NT',
    convention: 'inverted-minors',
    skill: 'inverted-minors',
    after: ['W:1m P 2m P'],
    hand: (h) => between(h, 18, 19) && isBalanced(h),
    call: fixed(bid(3, 'N')),
    meaning: '18–19 balanced after an inverted raise',
    nuance: 'After an inverted raise, the notrump level shows points: 2NT = 12–14, 3NT = 18–19.',
    forcing: 'SO',
    priority: 62,
  },
  {
    id: 'inv-o-stopper',
    convention: 'inverted-minors',
    skill: 'inverted-minors',
    after: ['W:1m P 2m P'],
    hand: (h) => hasStopper(h, 'H') || hasStopper(h, 'S'),
    call: (h) => bid(2, hasStopper(h, 'H') ? 'H' : 'S'),
    meaning: 'Shows a stopper (heading for 3NT); unbalanced or extra values',
    forcing: 'F1',
    priority: 58,
  },
  {
    id: 'inv-o-3m',
    convention: 'inverted-minors',
    skill: 'inverted-minors',
    after: ['W:1m P 2m P'],
    hand: () => true,
    call: bidVar(3, 'm'),
    meaning: 'Rebids the minor: no major stopper to show',
    forcing: 'NF',
    priority: 50,
  },
];

// ---------- Drury ----------
const DRURY: Rule[] = [
  {
    id: 'drury-2C',
    convention: 'drury',
    skill: 'drury',
    after: ['W:1M P'],
    when: (c) => !!c.passed,
    hand: (h, c) => L(h, c.b.M) >= 3 && between(h, 10, 12),
    call: fixed(bid(2, 'C')),
    meaning: 'Drury: passed hand, 3+ {M} support, 10–12 (a limit raise); artificial',
    forcing: 'F1',
    priority: 86,
  },
  {
    id: 'drury-o-2M',
    convention: 'drury',
    skill: 'drury',
    after: ['W:1M P 2C P'],
    when: (c) => !!c.partnerPassed,
    hand: (h) => hcp(h) <= 13,
    call: bidVar(2, 'M'),
    meaning: 'After Drury: minimum or light opening, no game interest',
    forcing: 'SO',
    priority: 92,
  },
  {
    id: 'drury-o-4M',
    convention: 'drury',
    skill: 'drury',
    after: ['W:1M P 2C P'],
    when: (c) => !!c.partnerPassed,
    hand: (h) => hcp(h) >= 14,
    call: bidVar(4, 'M'),
    meaning: 'After Drury: full opening hand, bid the game',
    nuance: 'Bidding game here shows a full opening, not a minimum. Partner is a passed hand, so nothing is forced and fast arrival does not apply.',
    forcing: 'SO',
    priority: 92,
  },
];

// ---------- New minor forcing ----------
const otherMinor = (m: Suit): Suit => (m === 'C' ? 'D' : 'C');
const NMF: Rule[] = [
  {
    id: 'nmf',
    convention: 'nmf',
    skill: 'nmf',
    after: ['W:1m P 1M P 1N P'],
    hand: (h, c) => L(h, c.b.M) >= 5 && hcp(h) >= 11,
    call: (_h, c) => bid(2, otherMinor(c.b.m)),
    meaning: 'New minor forcing: artificial, 11+ with 5 {M}; asks opener for 3-card {M} support',
    forcing: 'F1',
    priority: 80,
  },
  ...(['C', 'D'] as Suit[]).flatMap((m): Rule[] => {
    const after = [`W:1${m} P 1M P 1N P 2${otherMinor(m)} P`];
    return [
      {
        id: `nmf-o-3M-${m}`,
        convention: 'nmf',
        skill: 'nmf',
        after,
        hand: (h, c) => L(h, c.b.M) >= 3 && hcp(h) >= 14,
        call: bidVar(3, 'M'),
        meaning: 'Reply to new minor forcing: 3-card {M} support, maximum (13–14)',
        forcing: 'INV',
        priority: 80,
      },
      {
        id: `nmf-o-2M-${m}`,
        convention: 'nmf',
        skill: 'nmf',
        after,
        hand: (h, c) => L(h, c.b.M) >= 3,
        call: bidVar(2, 'M'),
        meaning: 'Reply to new minor forcing: 3-card {M} support, minimum',
        forcing: 'NF',
        priority: 79,
      },
      {
        id: `nmf-o-3NT-${m}`,
        convention: 'nmf',
        skill: 'nmf',
        after,
        hand: (h) => hcp(h) >= 14,
        call: fixed(bid(3, 'N')),
        meaning: 'Reply to new minor forcing: no 3-card support, maximum',
        forcing: 'SO',
        priority: 71,
      },
      {
        id: `nmf-o-2NT-${m}`,
        convention: 'nmf',
        skill: 'nmf',
        after,
        hand: () => true,
        call: fixed(bid(2, 'N')),
        meaning: 'Reply to new minor forcing: no 3-card support, minimum',
        forcing: 'NF',
        priority: 70,
      },
    ];
  }),
];

// ---------- Fourth suit forcing ----------
interface FsfSpot {
  calls: string;
  first: Suit;
  resp: Suit;
  second: Suit;
  fourth: Suit;
}
const FSF_SPOTS: FsfSpot[] = [
  { calls: '1C P 1H P 1S P', first: 'C', resp: 'H', second: 'S', fourth: 'D' },
  { calls: '1D P 1H P 1S P', first: 'D', resp: 'H', second: 'S', fourth: 'C' },
  { calls: '1D P 1S P 2C P', first: 'D', resp: 'S', second: 'C', fourth: 'H' },
  { calls: '1H P 1S P 2C P', first: 'H', resp: 'S', second: 'C', fourth: 'D' },
];
/** Cheapest legal level of `s` after a bid at level 1 or 2 of `over`. */
const next = (lvl: number, over: Suit, s: Suit) => (RANK[s] > RANK[over] ? lvl : lvl + 1);

const FSF: Rule[] = FSF_SPOTS.flatMap((sp): Rule[] => {
  const secondLvl = Number(sp.calls.split(' ')[4][0]);
  const fsfLvl = next(secondLvl, sp.second, sp.fourth);
  const fsfAfter = [`W:${sp.calls} ${fsfLvl}${sp.fourth} P`];
  const firstIsMajor = sp.first === 'H' || sp.first === 'S';
  return [
    {
      id: `fsf-${sp.calls.replace(/ /g, '')}`,
      convention: 'fourth-suit',
      skill: 'fourth-suit',
      after: [`W:${sp.calls}`],
      hand: (h) =>
        hcp(h) >= 13 &&
        !hasStopper(h, sp.fourth) &&
        L(h, sp.second) < 4 &&
        L(h, sp.first) < (firstIsMajor ? 3 : 5) &&
        L(h, sp.resp) < 6,
      call: fixed(bid(fsfLvl, sp.fourth)),
      meaning: `Fourth suit forcing: artificial and game forcing; asks partner to describe, often for a ${SYM[sp.fourth]} stopper`,
      forcing: 'GF',
      priority: 82,
    },
    {
      id: `fsf-o-support-${sp.calls.replace(/ /g, '')}`,
      convention: 'fourth-suit',
      skill: 'fourth-suit',
      after: fsfAfter,
      hand: (h) => L(h, sp.resp) >= 3,
      call: () => bid(next(fsfLvl, sp.fourth, sp.resp), sp.resp),
      meaning: `After fourth suit forcing: 3-card ${SYM[sp.resp]} support`,
      forcing: 'GF',
      priority: 86,
    },
    {
      id: `fsf-o-nt-${sp.calls.replace(/ /g, '')}`,
      convention: 'fourth-suit',
      skill: 'fourth-suit',
      after: fsfAfter,
      hand: (h) => hasStopper(h, sp.fourth),
      call: () => bid(fsfLvl === 2 ? 2 : 3, 'N'),
      meaning: `After fourth suit forcing: a ${SYM[sp.fourth]} stopper, no 3-card ${SYM[sp.resp]} support`,
      forcing: 'GF',
      priority: 84,
    },
    {
      id: `fsf-o-rebid-${sp.calls.replace(/ /g, '')}`,
      convention: 'fourth-suit',
      skill: 'fourth-suit',
      after: fsfAfter,
      hand: () => true,
      call: (h) => {
        const s = longer(h, sp.second, sp.first) === sp.second && L(h, sp.second) >= 5 ? sp.second : sp.first;
        return bid(next(fsfLvl, sp.fourth, s), s);
      },
      meaning: 'After fourth suit forcing: no stopper and no support; shows extra length in a suit already bid',
      forcing: 'GF',
      priority: 70,
    },
  ];
});

// ---------- Michaels cue bid ----------
const MICHAELS: Rule[] = [
  {
    id: 'mich-minor',
    convention: 'michaels',
    skill: 'michaels',
    after: ['T:1m'],
    hand: (h) => L(h, 'H') >= 5 && L(h, 'S') >= 5 && twoSuitedStrength(h),
    call: bidVar(2, 'm'),
    meaning: 'Michaels cue bid: 5+ hearts and 5+ spades',
    forcing: 'F1',
    priority: 86,
  },
  ...(['H', 'S'] as Suit[]).map(
    (M): Rule => ({
      id: `mich-${M}`,
      convention: 'michaels',
      skill: 'michaels',
      after: [`T:1${M}`],
      hand: (h) => L(h, M === 'H' ? 'S' : 'H') >= 5 && (L(h, 'C') >= 5 || L(h, 'D') >= 5) && twoSuitedStrength(h),
      call: fixed(bid(2, M)),
      meaning: `Michaels cue bid: 5+ ${M === 'H' ? 'spades' : 'hearts'} and a 5+ card minor`,
      forcing: 'F1',
      priority: 86,
    }),
  ),
  {
    id: 'mich-adv-minor-game',
    convention: 'michaels',
    skill: 'michaels',
    after: ['T:1m 2m P'],
    hand: (h) => hcp(h) >= 11 && Math.max(L(h, 'H'), L(h, 'S')) >= 4,
    call: (h) => bid(4, longer(h, 'H', 'S')),
    meaning: 'Advancing Michaels: game values with a fit — bid game in your better major',
    forcing: 'SO',
    priority: 80,
  },
  {
    id: 'mich-adv-minor',
    convention: 'michaels',
    skill: 'michaels',
    after: ['T:1m 2m P'],
    hand: () => true,
    call: (h) => bid(2, longer(h, 'H', 'S')),
    meaning: 'Advancing Michaels: choose the major you prefer (longer; hearts with equal length)',
    forcing: 'NF',
    priority: 75,
  },
  ...(['H', 'S'] as Suit[]).flatMap((M): Rule[] => {
    const O: Suit = M === 'H' ? 'S' : 'H';
    const oLvl = O === 'S' ? 2 : 3;
    return [
      {
        id: `mich-adv-${M}-game`,
        convention: 'michaels',
        skill: 'michaels',
        after: [`T:1${M} 2${M} P`],
        hand: (h) => L(h, O) >= 4 && hcp(h) >= 11,
        call: fixed(bid(4, O)),
        meaning: `Advancing Michaels: ${SYM[O]} fit and game values — bid game`,
        forcing: 'SO',
        priority: 80,
      },
      {
        id: `mich-adv-${M}-major`,
        convention: 'michaels',
        skill: 'michaels',
        after: [`T:1${M} 2${M} P`],
        hand: (h) => L(h, O) >= 3,
        call: fixed(bid(oLvl, O)),
        meaning: `Advancing Michaels: 3+ ${SYM[O]}, prefers partner’s major`,
        forcing: 'NF',
        priority: 76,
      },
      {
        id: `mich-adv-${M}-ask`,
        convention: 'michaels',
        skill: 'michaels',
        after: [`T:1${M} 2${M} P`],
        hand: () => true,
        call: fixed(bid(2, 'N')),
        meaning: 'Advancing Michaels: 2NT asks which minor partner holds',
        forcing: 'ASK',
        priority: 70,
      },
      {
        id: `mich-${M}-minor`,
        convention: 'michaels',
        skill: 'michaels',
        after: [`T:1${M} 2${M} P 2N P`],
        hand: () => true,
        call: (h) => bid(3, L(h, 'C') >= 5 && L(h, 'C') >= L(h, 'D') ? 'C' : 'D'),
        meaning: 'Michaels bidder names the minor',
        forcing: 'NF',
        priority: 90,
      },
    ];
  }),
];

// ---------- Unusual 2NT ----------
const UNUSUAL: Rule[] = [
  {
    id: 'u2nt',
    convention: 'unusual-2nt',
    skill: 'unusual-2nt',
    after: ['T:1x'],
    hand: (h, c) => {
      const [a, b] = lowestTwo(c.b.x);
      return L(h, a) >= 5 && L(h, b) >= 5 && twoSuitedStrength(h);
    },
    call: fixed(bid(2, 'N')),
    meaning: 'Unusual 2NT: 5-5 or better in the two lowest unbid suits (both minors over a major)',
    forcing: 'F1',
    priority: 86,
  },
  {
    id: 'u2nt-adv',
    convention: 'unusual-2nt',
    skill: 'unusual-2nt',
    after: ['T:1x 2N P'],
    hand: () => true,
    call: (h, c) => {
      const [a, b] = lowestTwo(c.b.x);
      return bid(3, longer(h, a, b));
    },
    meaning: 'Advancing Unusual 2NT: choose the better of partner’s two suits',
    forcing: 'NF',
    priority: 75,
  },
];

// ---------- Lebensohl ----------
/** Responder's 6+ card suit (not theirs), if any. */
const longSuit = (h: Hand, theirs: Suit) => ALL.filter((s) => s !== theirs && L(h, s) >= 6).sort((a, b) => L(h, b) - L(h, a))[0];
const LEBENSOHL: Rule[] = [
  {
    id: 'leb-2level',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x'],
    hand: (h, c) => {
      const s = ALL.find((y) => RANK[y] > RANK[c.b.x] && L(h, y) >= 5);
      return !!s && between(h, 5, 9);
    },
    call: (h, c) => bid(2, ALL.filter((y) => RANK[y] > RANK[c.b.x] && L(h, y) >= 5).sort((a, b) => L(h, b) - L(h, a))[0]),
    meaning: 'Natural and to play: 5+ cards, weak (competing)',
    forcing: 'NF',
    priority: 76,
  },
  {
    id: 'leb-relay-weak',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x'],
    hand: (h, c) => {
      const s = longSuit(h, c.b.x);
      return !!s && RANK[s] < RANK[c.b.x] && between(h, 4, 9);
    },
    call: fixed(bid(2, 'N')),
    meaning: 'Lebensohl 2NT: relay to 3♣ — weak with a long suit to play at the three level (or game values with a stopper)',
    forcing: 'RELAY',
    priority: 77,
  },
  {
    id: 'leb-relay-stopper',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x'],
    hand: (h, c) => hcp(h) >= 10 && isBalanced(h) && hasStopper(h, c.b.x),
    call: fixed(bid(2, 'N')),
    meaning: 'Lebensohl 2NT: relay to 3♣ — game values with a stopper in their suit (then 3NT; “slow shows”)',
    nuance: 'In Lebensohl, “slow shows”: going via 2NT and then 3NT shows a stopper in their suit, while jumping to 3NT at once denies one. This is not the same idea as fast arrival.',
    forcing: 'RELAY',
    priority: 74,
  },
  {
    id: 'leb-3N-fast',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x'],
    hand: (h, c) => hcp(h) >= 10 && isBalanced(h) && !hasStopper(h, c.b.x),
    call: fixed(bid(3, 'N')),
    meaning: 'Direct 3NT (Lebensohl, “fast denies”): game values but no stopper in their suit',
    nuance: 'In Lebensohl, “fast” and “slow” mean something different from fast arrival: bidding 3NT at once denies a stopper in their suit, while going via 2NT and then 3NT shows one.',
    forcing: 'SO',
    priority: 74,
  },
  {
    id: 'leb-3-gf',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x'],
    hand: (h, c) => hcp(h) >= 10 && ALL.some((s) => s !== c.b.x && L(h, s) >= 5),
    call: (h, c) => bid(3, ALL.filter((s) => s !== c.b.x && L(h, s) >= 5).sort((a, b) => L(h, b) - L(h, a) || RANK[b] - RANK[a])[0]),
    meaning: 'Direct three-level suit bid: 5+ cards, game forcing',
    forcing: 'GF',
    priority: 73,
  },
  {
    id: 'leb-o-3C',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x 2N P'],
    hand: () => true,
    call: fixed(bid(3, 'C')),
    meaning: 'Completes the Lebensohl relay (forced)',
    forcing: 'RELAY',
    priority: 95,
  },
  {
    id: 'leb-r-3N',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x 2N P 3C P'],
    hand: (h) => hcp(h) >= 10,
    call: fixed(bid(3, 'N')),
    meaning: '3NT via the relay: game values with a stopper in their suit',
    forcing: 'SO',
    priority: 92,
  },
  {
    id: 'leb-r-pass',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x 2N P 3C P'],
    hand: (h) => L(h, 'C') >= 6,
    call: fixed(PASS),
    meaning: 'Passes 3♣: weak with long clubs',
    priority: 91,
  },
  {
    id: 'leb-r-signoff',
    convention: 'lebensohl',
    skill: 'lebensohl',
    after: ['W:1N 2x 2N P 3C P'],
    hand: (h, c) => !!longSuit(h, c.b.x),
    call: (h, c) => bid(3, longSuit(h, c.b.x)!),
    meaning: 'Signs off in the long suit after the relay',
    forcing: 'SO',
    priority: 90,
  },
];

// ---------- Support doubles ----------
/** Support doubles apply up to two of responder's major (not over a higher overcall). */
const SUPPORT: Rule[] = [1, 2].flatMap((lvl): Rule[] => [
  {
    id: `sx-double-${lvl}`,
    convention: 'support-doubles',
    skill: 'support-doubles',
    after: [`W:1x P 1M ${lvl}Z`],
    when: (c) => lvl === 1 || RANK[c.b.Z] < RANK[c.b.M],
    hand: (h, c) => L(h, c.b.M) === 3,
    call: fixed(DBL),
    meaning: 'Support double: exactly 3-card {M} support (says nothing extra about strength)',
    forcing: 'F1',
    priority: 85,
  },
  {
    id: `sx-raise-${lvl}`,
    convention: 'support-doubles',
    skill: 'support-doubles',
    after: [`W:1x P 1M ${lvl}Z`],
    when: (c) => lvl === 1 || RANK[c.b.Z] < RANK[c.b.M],
    hand: (h, c) => L(h, c.b.M) >= 4 && hcp(h) <= 15,
    call: bidVar(2, 'M'),
    meaning: 'Simple raise with support doubles on: promises 4-card {M} support',
    forcing: 'NF',
    priority: 84,
  },
]);

// ---------- Gerber ----------
const gerberReply = (n: number) => (n === 1 ? 'H' : n === 2 ? 'S' : n === 3 ? 'N' : 'D');
const GERBER: Rule[] = [
  {
    id: 'gerber-1N',
    convention: 'gerber',
    skill: 'gerber',
    after: ['W:1N P'],
    hand: (h) => hcp(h) >= 18 && isBalanced(h),
    call: fixed(bid(4, 'C')),
    meaning: 'Gerber: asks partner how many aces they hold',
    forcing: 'ASK',
    priority: 92,
  },
  {
    id: 'gerber-2N',
    convention: 'gerber',
    skill: 'gerber',
    after: ['W:2N P'],
    hand: (h) => hcp(h) >= 13 && isBalanced(h),
    call: fixed(bid(4, 'C')),
    meaning: 'Gerber: asks partner how many aces they hold',
    forcing: 'ASK',
    priority: 92,
  },
  ...[0, 1, 2, 3].map(
    (n): Rule => ({
      id: `gerber-reply-${n}`,
      convention: 'gerber',
      skill: 'gerber',
      after: ['W:1N P 4C P', 'W:2N P 4C P'],
      hand: (h) => aces(h) % 4 === n,
      call: fixed(bid(4, gerberReply(n))),
      meaning: `Reply to Gerber: ${n === 0 ? '0 or 4 aces' : `${n} ace${n > 1 ? 's' : ''}`}`,
      priority: 95,
    }),
  ),
  ...(['1N', '2N'] as const).flatMap((o): Rule[] => {
    const shown = (h: Hand, s: Suit | 'N') => {
      if (s === 'N') return 3;
      if (s === 'D') return aces(h) === 0 ? 4 : 0;
      return s === 'H' ? 1 : 2;
    };
    return [
      {
        id: `gerber-${o}-slam`,
        convention: 'gerber',
        skill: 'gerber',
        after: [`W:${o} P 4C P 4x P`],
        hand: (h, c) => aces(h) + shown(h, c.b.x) >= 3,
        call: fixed(bid(6, 'N')),
        meaning: 'After Gerber: at most one ace missing — bid the slam',
        forcing: 'SO',
        priority: 90,
      },
      {
        id: `gerber-${o}-stop`,
        convention: 'gerber',
        skill: 'gerber',
        after: [`W:${o} P 4C P 4x P`],
        hand: (h, c) => aces(h) + shown(h, c.b.x) < 3,
        call: fixed(bid(4, 'N')),
        meaning: 'After Gerber: two aces missing — sign off in 4NT',
        forcing: 'SO',
        priority: 90,
      },
      {
        id: `gerber-${o}-pass`,
        convention: 'gerber',
        skill: 'gerber',
        after: [`W:${o} P 4C P 4x P 4N P`],
        hand: () => true,
        call: fixed(PASS),
        meaning: 'Partner signed off in 4NT after Gerber — pass',
        priority: 90,
      },
      {
        id: `gerber-${o}-3aces`,
        convention: 'gerber',
        skill: 'gerber',
        after: [`W:${o} P 4C P 4N P`],
        hand: () => true,
        call: fixed(bid(6, 'N')),
        meaning: 'After Gerber: partner has 3 aces — bid the slam',
        forcing: 'SO',
        priority: 90,
      },
    ];
  }),
];

// ---------- Cue-bid raises ----------
const CUE_RAISE: Rule[] = [
  ...[1, 2].map(
    (lvl): Rule => ({
      id: `cue-raise-${lvl}`,
      convention: 'cue-raise',
      skill: 'cue-raise',
      after: [`W:1M ${lvl}Y`],
      hand: (h, c) => L(h, c.b.M) >= 3 && hcp(h) >= 10,
      call: (_h, c) => bid(lvl + 1, c.b.Y),
      meaning: 'Cue-bid raise: limit raise or better, 3+ {M} support',
      forcing: 'F1',
      priority: 76,
    }),
  ),
  {
    id: 'cue-jump-weak',
    convention: 'cue-raise',
    skill: 'cue-raise',
    after: ['W:1M 1Y', 'W:1M 2Y'],
    hand: (h, c) => L(h, c.b.M) >= 4 && between(h, 3, 8),
    call: bidVar(3, 'M'),
    meaning: 'Jump raise in competition: preemptive, 4+ {M} support, weak',
    nuance: 'In competition a jump raise is weak (it blocks the opponents). With a good raise, cue bid their suit instead.',
    forcing: 'NF',
    priority: 72,
  },
  ...[1, 2].flatMap((lvl): Rule[] => {
    const after = [`W:1M ${lvl}Y ${lvl + 1}Y P`];
    return [
      {
        id: `cue-raise-o-min-${lvl}`,
        convention: 'cue-raise',
        skill: 'cue-raise',
        after,
        hand: (h) => hcp(h) <= 14,
        call: bidVar(lvl === 1 ? 2 : 3, 'M'),
        meaning: 'After a cue-bid raise: minimum opening, no game interest',
        forcing: 'NF',
        priority: 90,
      },
      {
        id: `cue-raise-o-game-${lvl}`,
        convention: 'cue-raise',
        skill: 'cue-raise',
        after,
        hand: (h) => hcp(h) >= 15,
        call: bidVar(4, 'M'),
        meaning: 'After a cue-bid raise: extra values — bid game',
        forcing: 'SO',
        priority: 90,
      },
    ];
  }),
];

export const CONVENTION_RULES: Rule[] = [
  ...INVERTED,
  ...DRURY,
  ...NMF,
  ...FSF,
  ...MICHAELS,
  ...UNUSUAL,
  ...LEBENSOHL,
  ...SUPPORT,
  ...GERBER,
  ...CUE_RAISE,
];
