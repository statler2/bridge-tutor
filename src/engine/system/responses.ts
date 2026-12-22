// Responses to one-of-a-major and one-of-a-minor openings (uncontested), plus opener's
// rebids after 2/1 and after the forcing 1NT.
import { type Hand, type Suit, hcp, isBalanced, isGoodSuit, suitLength, supportPoints } from '../cards';
import { type Call, PASS, bid } from '../auction';
import type { Rule, RuleCtx } from './types';
import { between, bidVar, fixed, hasFourCardMajor } from './helpers';

const R_MAJOR = ['W:1M P'];
const R_MINOR = ['W:1m P'];

/** 1♥ – 2♠ is a jump shift, not a 2/1 response. */
const notJumpShift = (c: RuleCtx) => !(c.b.M === 'H' && c.b.Y === 'S');

const sup = (h: Hand, ctx: RuleCtx, v = 'M') => suitLength(h, ctx.b[v]);

/** Splinter: which side suit is short (prefer singleton/void in lowest-ranked). */
function splinterSuit(h: Hand, major: Suit): Suit | null {
  const side = (['C', 'D', 'H', 'S'] as Suit[]).filter((s) => s !== major);
  return side.find((s) => suitLength(h, s) <= 1) ?? null;
}

function splinterCall(major: Suit, short: Suit): Call {
  // Over 1S: 4C, 4D, 4H. Over 1H: 3S, 4C, 4D.
  if (major === 'H' && short === 'S') return bid(3, 'S');
  return bid(4, short);
}

/** 2/1 suit choice for a game-forcing hand without a fit. */
export function twoOverOneSuit(h: Hand, major: Suit): Suit | null {
  const elig: Suit[] = [];
  if (suitLength(h, 'C') >= 4) elig.push('C');
  if (suitLength(h, 'D') >= 4) elig.push('D');
  if (major === 'S' && suitLength(h, 'H') >= 5) elig.push('H');
  if (!elig.length) {
    // balanced GF hand with no long suit: bid 2C on three
    if (suitLength(h, 'C') >= 3) return 'C';
    if (suitLength(h, 'D') >= 3) return 'D';
    return null;
  }
  // longest; 5-5 → higher, 4-4 → lower
  const maxLen = Math.max(...elig.map((s) => suitLength(h, s)));
  const best = elig.filter((s) => suitLength(h, s) === maxLen);
  if (best.length === 1) return best[0];
  return maxLen >= 5 ? best[best.length - 1] : best[0];
}

export const RESPONSES: Rule[] = [
  // ---------- 1M responses ----------
  {
    id: 'r1M-jacoby',
    convention: 'jacoby-2nt',
    skill: 'jacoby-2nt',
    after: R_MAJOR,
    hand: (h, c) => sup(h, c) >= 4 && hcp(h) >= 13,
    call: fixed(bid(2, 'N')),
    meaning: 'Jacoby 2NT: 4+ {M} support, game-forcing values (13+)',
    forcing: 'GF',
    priority: 85,
  },
  ...(['H', 'S'] as Suit[]).flatMap((M) =>
    (['C', 'D', 'H', 'S'] as Suit[])
      .filter((s) => s !== M)
      .map(
        (short): Rule => ({
          id: `r1${M}-splinter-${short}`,
          convention: 'splinters',
          skill: 'splinters',
          after: [`W:1${M} P`],
          hand: (h) =>
            suitLength(h, M) >= 4 &&
            between(h, 11, 15) &&
            supportPoints(h, M) >= 13 &&
            splinterSuit(h, M) === short,
          call: () => splinterCall(M, short),
          meaning: `Splinter: 4+ ${M === 'S' ? '♠' : '♥'} support, game values, singleton or void in ${{ C: '♣', D: '♦', H: '♥', S: '♠' }[short]}`,
          forcing: 'GF',
          priority: 88,
        }),
      ),
  ),
  {
    id: 'r1M-preempt-4',
    convention: 'core',
    skill: 'major-raises',
    after: R_MAJOR,
    hand: (h, c) => sup(h, c) >= 5 && hcp(h) <= 9 && splinterSuit(h, c.b.M) !== null,
    call: bidVar(4, 'M'),
    meaning: 'Preemptive raise: 5+ {M}, weak, distributional',
    nuance: 'A jump straight to game by responder is weak, not strong. With a good hand you would go slowly (Jacoby 2NT or a splinter) to explore slam. The jump takes bidding room away from the opponents.',
    forcing: 'SO',
    priority: 72,
  },
  {
    id: 'r1M-limit',
    convention: 'core',
    skill: 'major-raises',
    after: R_MAJOR,
    hand: (h, c) => sup(h, c) >= 4 && between(h, 10, 12),
    call: bidVar(3, 'M'),
    meaning: 'Limit raise: 4+ {M}, 10–12 points',
    nuance: 'A jump to three of the major invites game but is not forcing: opener passes with a minimum and bids game with more.',
    forcing: 'INV',
    priority: 70,
  },
  {
    id: 'r1M-simple',
    convention: 'core',
    skill: 'major-raises',
    after: R_MAJOR,
    hand: (h, c) => sup(h, c) >= 3 && between(h, 6, 9),
    call: bidVar(2, 'M'),
    meaning: 'Simple raise: 3+ {M}, 6–9 points',
    forcing: 'NF',
    priority: 65,
  },
  {
    id: 'r1H-1S',
    convention: 'core',
    skill: 'responses-1M',
    after: ['W:1H P'],
    hand: (h) => suitLength(h, 'S') >= 4 && hcp(h) >= 6,
    call: fixed(bid(1, 'S')),
    meaning: '4+ spades, 6+ HCP (forcing)',
    forcing: 'F1',
    priority: 62,
  },
  {
    id: 'r1M-2over1',
    convention: 'two-over-one',
    skill: 'two-over-one',
    after: R_MAJOR,
    hand: (h, c) => hcp(h) >= 13 && twoOverOneSuit(h, c.b.M) !== null,
    call: (h, c) => bid(2, twoOverOneSuit(h, c.b.M)!),
    meaning: '2/1 game force: 13+ HCP, natural (clubs/diamonds 4+, 2♥ over 1♠ shows 5+)',
    nuance: 'In older Standard American a two-level response needed about 10+. In 2/1 it forces all the way to game, so it needs 13+, and opener no longer has to jump to show extras.',
    forcing: 'GF',
    priority: 75,
  },
  {
    id: 'r1M-1NT-forcing',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: R_MAJOR,
    hand: (h) => between(h, 6, 12),
    call: fixed(bid(1, 'N')),
    meaning: 'Forcing 1NT: 6–12 HCP, no fit suitable for a raise, not strong enough for 2/1',
    nuance: 'A 1NT response usually shows a balanced hand and can be passed. Over a major in 2/1 it is forcing for one round and can be quite unbalanced.',
    forcing: 'F1',
    priority: 50,
  },
  {
    id: 'r1M-pass',
    convention: 'core',
    skill: 'responses-1M',
    after: R_MAJOR,
    hand: (h) => hcp(h) <= 5,
    call: fixed(PASS),
    meaning: 'Too weak to respond (0–5)',
    priority: 10,
  },

  // ---------- 1m responses ----------
  {
    id: 'r1m-1H',
    convention: 'core',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h) => hcp(h) >= 6 && suitLength(h, 'H') >= 4 && suitLength(h, 'H') >= suitLength(h, 'S') && !(suitLength(h, 'S') >= 5 && suitLength(h, 'S') === suitLength(h, 'H')),
    call: fixed(bid(1, 'H')),
    meaning: '4+ hearts, 6+ HCP (with 4–4 in the majors bid hearts first — up the line)',
    forcing: 'F1',
    priority: 62,
  },
  {
    id: 'r1m-1S',
    convention: 'core',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h) => hcp(h) >= 6 && suitLength(h, 'S') >= 4,
    call: fixed(bid(1, 'S')),
    meaning: '4+ spades, 6+ HCP',
    forcing: 'F1',
    priority: 61,
  },
  {
    id: 'r1C-1D',
    convention: 'core',
    skill: 'responses-1m',
    after: ['W:1C P'],
    hand: (h) =>
      hcp(h) >= 6 &&
      suitLength(h, 'D') >= 4 &&
      (!hasFourCardMajor(h) ||
        (suitLength(h, 'D') >= 5 &&
          suitLength(h, 'D') > Math.max(suitLength(h, 'H'), suitLength(h, 'S')) &&
          hcp(h) >= 11)),
    call: fixed(bid(1, 'D')),
    meaning: '4+ diamonds, 6+ HCP (bypass diamonds to show a major with a weak hand)',
    forcing: 'F1',
    priority: 64,
  },
  {
    id: 'r1m-raise-2',
    convention: 'core',
    off: 'inverted-minors',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h, c) => between(h, 6, 10) && sup(h, c, 'm') >= (c.b.m === 'C' ? 5 : 4) && !hasFourCardMajor(h),
    call: bidVar(2, 'm'),
    meaning: 'Simple raise: 6–10, good {m} support, no 4-card major',
    forcing: 'NF',
    priority: 55,
  },
  {
    id: 'r1m-raise-3',
    convention: 'core',
    off: 'inverted-minors',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h, c) => between(h, 11, 12) && sup(h, c, 'm') >= (c.b.m === 'C' ? 5 : 4) && !hasFourCardMajor(h),
    call: bidVar(3, 'm'),
    meaning: 'Limit raise: 11–12, good {m} support, no 4-card major',
    forcing: 'INV',
    priority: 56,
  },
  {
    id: 'r1m-1NT',
    convention: 'core',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h) => between(h, 6, 10) && !hasFourCardMajor(h) && isBalanced(h),
    call: fixed(bid(1, 'N')),
    meaning: '6–10 HCP, balanced, no 4-card major',
    forcing: 'NF',
    priority: 50,
  },
  {
    id: 'r1m-2NT',
    convention: 'core',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h) => between(h, 11, 12) && !hasFourCardMajor(h) && isBalanced(h),
    call: fixed(bid(2, 'N')),
    meaning: '11–12 HCP, balanced, no 4-card major (invitational)',
    forcing: 'INV',
    priority: 52,
  },
  {
    id: 'r1m-3NT',
    convention: 'core',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h) => between(h, 13, 15) && !hasFourCardMajor(h) && isBalanced(h),
    call: fixed(bid(3, 'N')),
    meaning: '13–15 HCP, balanced, no 4-card major',
    forcing: 'SO',
    priority: 52,
  },
  {
    id: 'r1m-pass',
    convention: 'core',
    skill: 'responses-1m',
    after: R_MINOR,
    hand: (h) => hcp(h) <= 5,
    call: fixed(PASS),
    meaning: 'Too weak to respond (0–5)',
    priority: 10,
  },

  // ---------- Opener's rebid after a 2/1 response ----------
  {
    id: 'o21-raise',
    convention: 'two-over-one',
    skill: 'two-over-one-rebids',
    after: ['W:1M P 2Y P'],
    when: notJumpShift,
    hand: (h, c) => suitLength(h, c.b.Y) >= (c.b.Y === 'H' ? 3 : 4) && suitLength(h, c.b.M) < 6,
    call: bidVar(3, 'Y'),
    meaning: 'Raise of partner’s 2/1 suit: support ({Y}), game forcing — slam interest possible',
    nuance: 'Raising partner’s suit below game does not promise extras. It agrees a trump suit cheaply, leaving room for both of you to say more. Once a suit is agreed, fast arrival applies: jumping to game later would show a minimum.',
    forcing: 'GF',
    priority: 72,
  },
  {
    id: 'o21-rebid-major',
    convention: 'two-over-one',
    skill: 'two-over-one-rebids',
    after: ['W:1M P 2Y P'],
    when: notJumpShift,
    hand: (h, c) => suitLength(h, c.b.M) >= 6,
    call: bidVar(2, 'M'),
    meaning: '6+ {M} (any strength — the auction is already game forcing)',
    nuance: 'Repeating a suit usually shows a minimum. After a 2/1 the auction is already forced to game, so repeating six cards says nothing about strength. You can show extras later.',
    forcing: 'GF',
    priority: 70,
  },
  {
    id: 'o21-new-suit',
    convention: 'two-over-one',
    skill: 'two-over-one-rebids',
    after: ['W:1M P 2Y P'],
    when: notJumpShift,
    hand: (h, c) => newSuitAfter21(h, c.b.M, c.b.Y) !== null,
    call: (h, c) => newSuitAfter21(h, c.b.M, c.b.Y)!,
    meaning: 'New suit: 4+ cards, natural, game forcing (no extra values promised)',
    nuance: 'A new suit at the three level would normally need extra strength. After a 2/1 it does not: game is already guaranteed, so you just describe your shape.',
    forcing: 'GF',
    priority: 68,
  },
  {
    id: 'o21-2NT',
    convention: 'two-over-one',
    skill: 'two-over-one-rebids',
    after: ['W:1M P 2Y P'],
    when: notJumpShift,
    hand: (h) => isBalanced(h) && between(h, 12, 14),
    call: fixed(bid(2, 'N')),
    meaning: 'Balanced minimum (12–14), stoppers in the unbid suits',
    nuance: 'Here the slow bid is the weak one. “Slow shows strength” applies once a trump suit is agreed. With a balanced hand and no fit, notrump bids simply show your points: 2NT = 12–14, 3NT = 18–19.',
    forcing: 'GF',
    priority: 66,
  },
  {
    id: 'o21-3NT',
    convention: 'two-over-one',
    skill: 'two-over-one-rebids',
    after: ['W:1M P 2Y P'],
    when: notJumpShift,
    hand: (h) => isBalanced(h) && between(h, 18, 19),
    call: fixed(bid(3, 'N')),
    meaning: 'Balanced 18–19 (2NT would show a balanced minimum)',
    nuance: 'Jumping to 3NT here is not “fast arrival”. Fast arrival is about a trump suit you have already agreed: once you know where you are playing, jumping to game shows a minimum. With a balanced hand there is no suit to agree, so the notrump level tells partner your points instead: 2NT = 12–14 (the minimum), 3NT = 18–19. With 15–17 balanced you would usually have opened 1NT.',
    forcing: 'NF',
    priority: 66,
  },
  {
    id: 'o21-rebid-major-5',
    convention: 'two-over-one',
    skill: 'two-over-one-rebids',
    after: ['W:1M P 2Y P'],
    when: notJumpShift,
    hand: () => true,
    call: bidVar(2, 'M'),
    meaning: 'Default rebid: repeats {M}; in 2/1 this is a waiting bid with nothing better',
    nuance: 'Rebidding a major usually promises six cards. After a 2/1 it can be just a waiting bid on five, because the bidding cannot stop below game and you have nothing better to say.',
    forcing: 'GF',
    priority: 20,
  },

  // ---------- Opener's rebid after forcing 1NT ----------
  {
    id: 'o1NTf-2NT',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P'],
    hand: (h) => isBalanced(h) && between(h, 18, 19),
    call: fixed(bid(2, 'N')),
    meaning: '18–19 balanced',
    nuance: 'Compare: after a 2/1 response, opener’s 2NT shows a minimum. Here, after a forcing 1NT, partner may have only 6 points, so 2NT shows 18–19 and only invites game.',
    forcing: 'INV',
    priority: 75,
  },
  {
    id: 'o1NTf-3M',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P'],
    hand: (h, c) => suitLength(h, c.b.M) >= 6 && between(h, 16, 18) && isGoodSuit(h, c.b.M),
    call: bidVar(3, 'M'),
    meaning: 'Invitational: good 6+ {M}, 16–18',
    forcing: 'INV',
    priority: 72,
  },
  {
    id: 'o1NTf-2M',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P'],
    hand: (h, c) => suitLength(h, c.b.M) >= 6 && hcp(h) <= 15,
    call: bidVar(2, 'M'),
    meaning: 'Minimum with 6+ {M}',
    forcing: 'NF',
    priority: 70,
  },
  {
    id: 'o1NTf-2H',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1S P 1N P'],
    hand: (h) => suitLength(h, 'H') >= 4 && hcp(h) <= 18,
    call: fixed(bid(2, 'H')),
    meaning: '4+ hearts, 12–18',
    forcing: 'NF',
    priority: 68,
  },
  {
    id: 'o1NTf-minor',
    convention: 'forcing-1nt',
    skill: 'forcing-1nt',
    after: ['W:1M P 1N P'],
    hand: (h) => hcp(h) <= 18,
    call: (h) => bid(2, suitLength(h, 'D') > suitLength(h, 'C') ? 'D' : 'C'),
    meaning: '3+ cards in the minor (may be only three with 5-3-3-2), 12–18',
    forcing: 'NF',
    priority: 60,
  },
];

/** 2/1 responses are 2♣/2♦ over a major, or 2♥ over 1♠ (2♠ over 1♥ is a jump shift). */
for (const r of RESPONSES) {
  if (!r.id.startsWith('o21')) continue;
  const inner = r.hand;
  r.hand = (h, c) => c.b.Y !== 'S' && inner(h, c);
}

export function newSuitAfter21(h: Hand, major: Suit, twoSuit: Suit): Call | null {
  // a 4+ card suit that can be shown at the 2 level below the major, or at the 3 level
  const order: Suit[] = ['H', 'D', 'C'];
  for (const s of order) {
    if (s === major || s === twoSuit || suitLength(h, s) < 4) continue;
    if (s === 'H' && major === 'S') return bid(2, 'H');
    const rank = { C: 0, D: 1, H: 2, S: 3 };
    return bid(rank[s] > rank[twoSuit] ? 2 : 3, s);
  }
  return null;
}
