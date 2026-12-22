// Short reference notes behind the "Read more" link on a wrong answer. Optional
// conventions use their lesson (content/conventions.ts); everything else is here.
// Keep the numbers in step with the rules in engine/system.
import { OPTIONAL_INFO } from './conventions';

export interface Note {
  title: string;
  points: string[];
  example?: { auction: string; text: string };
}

const NOTES: Record<string, Note> = {
  openings: {
    title: 'Opening bids',
    points: [
      'Open with 12+ HCP, or with 10–11 when HCP plus your two longest suits come to 20 (Rule of 20).',
      'Five-card majors: open 1♥/1♠ only with five or more. With two five-card majors, open 1♠.',
      'With no five-card major, open your longer minor. With 4-4 in the minors open 1♦; with 3-3 open 1♣.',
      'Balanced 15–17 opens 1NT, 20–21 opens 2NT and 22+ (or game in hand) opens 2♣.',
    ],
  },
  'notrump-openings': {
    title: '1NT and 2NT openings',
    points: [
      '1NT = 15–17 HCP, balanced (4-3-3-3, 4-4-3-2 or 5-3-3-2). A five-card major is fine.',
      '2NT = 20–21 balanced. With 18–19 balanced, open a suit and jump to 2NT next time.',
      'With 22–24 balanced, open 2♣ and rebid 2NT.',
    ],
  },
  'weak-twos': {
    title: 'Weak twos',
    points: [
      '2♦/2♥/2♠ = 5–10 HCP and a good six-card suit (two of the top three honours, or three of the top five).',
      'Avoid a weak two with a four-card side major, a void or a second five-card suit.',
      'Responder’s 2NT asks for a feature: with a maximum, opener shows an outside ace or king; with a minimum, opener rebids the suit.',
      'A raise by responder is preemptive, not invitational.',
    ],
  },
  preempts: {
    title: 'Preempts',
    points: [
      'A three-level opening shows a good seven-card suit and about 5–10 HCP.',
      'The aim is to take bidding space from the opponents, so it is weak by design.',
      'Partner raises to block further, or bids game with a fit and tricks; a new suit is forcing.',
    ],
  },
  'strong-2c': {
    title: 'Strong 2♣',
    points: [
      '2♣ = 22+ HCP, or a hand that can make game on its own. It is the only strong opening.',
      'It forces to game, with one exception: after 2♣ – 2♦ – 2NT (22–24 balanced), responder may pass with nothing.',
      'Responder bids 2♦ (waiting, artificial) with most hands.',
      'A positive response (2♥, 2♠, 3♣, 3♦) shows 8+ HCP and a good five-card suit, and forces to game.',
    ],
  },
  'responses-1m': {
    title: 'Responding to 1♣ or 1♦',
    points: [
      'Look for a major first: with a four-card major, bid it at the one level (6+ HCP). With 4-4 in the majors, bid 1♥ (up the line).',
      'Over 1♣, skip a diamond suit to show a major with a weak hand.',
      'Notrump responses deny a four-card major: 1NT = 6–10, 2NT = 11–12 (invitational), 3NT = 13–15.',
      'Raises of the minor need good support (usually five clubs or four diamonds) and no four-card major.',
      'Pass with 0–5 HCP.',
    ],
  },
  'responses-1M': {
    title: 'Responding to 1♥ or 1♠',
    points: [
      'With support (3+ cards), raise: see major-suit raises.',
      '1♥ – 1♠ shows four+ spades and 6+ HCP, forcing.',
      'With 13+ and a long suit of your own, make a 2/1 game-forcing response.',
      'Otherwise bid a forcing 1NT with 6–12. Pass with 0–5.',
    ],
  },
  'major-raises': {
    title: 'Major-suit raises',
    points: [
      'Simple raise (2♥/2♠): 3+ support and 6–9 points.',
      'Limit raise (3♥/3♠): 4+ support and 10–12 points.',
      'Game raise (4♥/4♠) straight away is preemptive: 5+ support, weak, distributional. A jump to game by responder is weak; strong hands go slowly.',
      'Opener is different: after a one-level response, opener’s jump to game shows 19+, because nothing is forced yet.',
      'With 4+ support and 13+, use Jacoby 2NT, or a splinter with a singleton or void.',
    ],
  },
  'forcing-1nt': {
    title: 'Forcing 1NT',
    points: [
      'Over 1♥/1♠, 1NT shows 6–12 HCP and no raise or 2/1 response. Opener must bid again.',
      'Opener rebids a new suit (often a three-card minor), repeats a six-card major, or bids 2NT with 18–19. (After a 2/1, opener’s 2NT would show a minimum instead.)',
      'With 10–12 and three-card support, responder bids 1NT and then jumps in opener’s major (a three-card limit raise).',
    ],
  },
  'two-over-one': {
    title: '2/1 game force',
    points: [
      'A new suit at the two level over 1♥/1♠ (not a jump) shows 13+ and forces to game.',
      '2♣/2♦ promise four+ cards; 2♥ over 1♠ promises five. A balanced game-forcing hand may bid 2♣ on three.',
      'It does not apply when responder is a passed hand or after interference.',
    ],
  },
  'two-over-one-rebids': {
    title: 'Rebids after a 2/1',
    points: [
      'The auction is already game forcing, so opener need not jump to show extras.',
      'Fast arrival: once a trump suit is agreed, jumping straight to game shows a minimum; slower bids leave room for slam.',
      'Except with balanced hands: with no suit agreed, the notrump level shows your points instead. 2NT = 12–14 (the minimum) and 3NT = 18–19. Partnerships vary on this; this app plays 3NT as 18–19.',
      'Rebidding the major is the default with nothing better to say. After a 2/1 it can be just five cards and says nothing about strength.',
      'A raise of responder’s suit shows support and keeps slam possible. It does not promise extras.',
    ],
  },
  'sayc-two-level': {
    title: 'Responding to 1♥/1♠ in SAYC',
    points: [
      'A new suit at the two level (not a jump) shows 11+ HCP and four or more cards; 2♥ over 1♠ shows five. It is forcing for one round, not to game.',
      'Exception: with 11–12 and four-card support, make a limit raise (3 of the major) instead.',
      '1NT shows 6–10 and is not forcing: opener may pass with a balanced minimum.',
      'Game-forcing hands still start with a two-level suit or Jacoby 2NT, then make sure the auction reaches game.',
    ],
    example: { auction: '1♠ – 2♣', text: '11+ with four or more clubs. Opener must bid again; responder promises one more bid.' },
  },
  'sayc-rebids': {
    title: 'Opener’s rebids in SAYC',
    points: [
      'After a two-level response, show your strength: minimum (12–15) rebids at the lowest level; medium (16–18) jumps or reverses; 18–19 balanced bids 3NT.',
      'A minimum rebid is still forcing, because responder promised to bid again. A simple raise of responder’s suit shows a minimum and responder may pass.',
      'After 1NT (6–10, not forcing): pass with a balanced minimum, rebid a six-card major, show a four-card second suit, or bid 2NT with 18–19.',
      'Unlike 2/1, a three-card minor is not shown after 1NT: with 5-3-3-2 and a minimum, just pass.',
    ],
    example: { auction: '1♥ – 2♦ – 2NT', text: 'A balanced minimum (12–14) with the unbid suits stopped. Responder promised another bid: 3NT with 13+, or 3♥ with three-card support and 11–12.' },
  },
  'jacoby-2nt': {
    title: 'Jacoby 2NT',
    points: [
      '1♥/1♠ – 2NT = 4+ card support and 13+ points, game forcing.',
      'Opener shows a singleton or void at the three level, a good five-card side suit at the four level, 3 of the major with extras, 3NT with a balanced medium hand, or 4 of the major with a minimum.',
      'Here the bids run backwards from what you might expect: the cheapest (3 of the major) is the strongest, and jumping to 4 of the major is the weakest (fast arrival).',
    ],
  },
  splinters: {
    title: 'Splinters',
    points: [
      'A double jump in a new suit (e.g. 1♠ – 4♣) shows 4+ support, game values and a singleton or void in that suit.',
      'Opener re-evaluates: honours in the short suit are wasted; aces and low cards there are gold.',
      'Over 1♥, 3♠ is the spade splinter.',
    ],
  },
  'notrump-responses': {
    title: 'Responding to 1NT',
    points: [
      'Stayman (2♣) asks for a four-card major, usually with 8+ HCP and a four-card major.',
      'Jacoby transfers: 2♦ = 5+ hearts, 2♥ = 5+ spades, any strength. Opener completes the transfer, or jumps with four-card support and a maximum.',
      'Texas transfers: 4♦/4♥ = six+ hearts/spades with game values and no slam interest.',
      '2NT invites (8–9), 3NT is to play (10–15), 4NT is quantitative (16–17, invites 6NT).',
    ],
  },
  rkcb: {
    title: 'RKCB 1430',
    points: [
      'Once a trump suit is agreed, 4NT asks for key cards: the four aces plus the trump king.',
      'Replies: 5♣ = 1 or 4, 5♦ = 0 or 3, 5♥ = 2 without the trump queen, 5♠ = 2 with it.',
      'Missing two key cards, sign off in five of the trump suit.',
    ],
  },
  overcalls: {
    title: 'Overcalls',
    points: [
      'A simple overcall shows a five+ card suit (with decent honours): 8–17 HCP at the one level, 11–17 at the two level.',
      'A weak jump overcall shows a six-card suit and 5–10 HCP.',
      '1NT overcall = 15–18 balanced with a stopper in their suit.',
      'With 18+, double first and bid again.',
    ],
  },
  'takeout-doubles': {
    title: 'Takeout doubles',
    points: [
      'Double of an opening suit bid = opening values, shortness in their suit and support for the unbid suits.',
      'Partner must bid: a four-card major first, jumping with 9–11, cue-bidding their suit with 12+.',
      'Advancer’s 1NT shows 6–10 with a stopper in their suit.',
    ],
  },
  'negative-doubles': {
    title: 'Negative doubles',
    points: [
      'After partner opens and they overcall, responder’s double is for takeout, mainly showing the unbid major(s).',
      '1♣ – (1♥) – X shows exactly four spades; 1♠ would promise five.',
      'At the two level, a negative double needs about 8+ points.',
      'With a long suit of your own, bid it instead.',
    ],
  },
  'competitive-responses': {
    title: 'Responding after an overcall',
    points: [
      'A raise of partner’s major shows 3+ support and 6–9.',
      '1NT after a one-level overcall shows 8–10, balanced, with a stopper in their suit.',
      'Pass with 0–5. With a good raise, make a cue bid if you play cue-bid raises.',
    ],
  },
  dont: {
    title: 'DONT over their 1NT',
    points: [
      'Double = a one-suited hand (6+ clubs, diamonds or hearts); partner bids 2♣ and you pass or correct.',
      '2♣ = clubs and a higher suit; 2♦ = diamonds and a higher suit; 2♥ = both majors (5-4 or better).',
      '2♠ = natural, six+ spades.',
      'Partner passes with support, or bids the next suit up to ask for your other suit.',
    ],
  },
  'hand-evaluation': {
    title: 'Hand evaluation',
    points: [
      'High-card points: A = 4, K = 3, Q = 2, J = 1.',
      'Losing-trick count: in each suit, count missing A, K and Q among your top three cards (a doubleton counts at most 2, a singleton 1, a void 0).',
      'Dummy points: with a fit, add 5 for a void, 3 for a singleton, 1 for a doubleton (3/2/1 with only three trumps).',
    ],
  },
  auctions: {
    title: 'Whole auctions',
    points: [
      'Describe your hand in as few bids as possible, then let the partner who knows more place the contract.',
      'Look for an eight-card major fit first; otherwise play notrump with stoppers, or a minor.',
      'About 25–26 points between you usually makes game; 33 makes a small slam.',
    ],
  },
  'opening-leads': {
    title: 'Opening leads',
    points: [
      'Against notrump, lead your longest suit (fourth best), or the top of a sequence.',
      'Against a suit contract, prefer the top of a sequence, partner’s suit, or a short suit for a ruff. Avoid leading away from an ace.',
      'Listen to the auction: an unbid suit is often best.',
    ],
  },
};

/** The note for a skill: its lesson if it is an optional convention, otherwise a reference note. */
export function noteFor(skill: string): Note | null {
  const conv = OPTIONAL_INFO.find((c) => c.skill === skill);
  if (conv?.lesson) return { title: conv.name, points: conv.lesson.points, example: conv.lesson.example };
  return NOTES[skill] ?? null;
}

export const NOTE_SKILLS = Object.keys(NOTES);
