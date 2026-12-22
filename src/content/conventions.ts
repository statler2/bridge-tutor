// The convention card: baseline conventions (on unless switched off) and the optional
// conventions the app checks, teaches and then switches on.
import { BASELINE_CONVENTIONS, OPTIONAL_CONVENTIONS } from '../engine/system';

export interface Lesson {
  /** One-paragraph idea in plain words. */
  intro: string;
  /** Key agreements, one line each. */
  points: string[];
  /** A worked example: the auction and what it means. */
  example: { auction: string; text: string };
}

export interface ConventionInfo {
  id: string;
  name: string;
  /** Skill id practised once the convention is on. */
  skill?: string;
  blurb: string;
  lesson?: Lesson;
}

export const BASELINE_INFO: ConventionInfo[] = [
  { id: 'stayman', name: 'Stayman', blurb: '2♣ over 1NT asks for a four-card major.' },
  { id: 'jacoby-transfers', name: 'Jacoby transfers', blurb: '2♦/2♥ over 1NT show five+ hearts/spades.' },
  { id: 'texas', name: 'Texas transfers', blurb: '4♦/4♥ over 1NT transfer to game in a major.' },
  { id: 'forcing-1nt', name: 'Forcing 1NT', blurb: '1NT response to 1♥/1♠ is forcing for one round.' },
  { id: 'jacoby-2nt', name: 'Jacoby 2NT', blurb: 'Game-forcing raise of opener’s major.' },
  { id: 'splinters', name: 'Splinters', blurb: 'Double jumps showing support and a short suit.' },
  { id: 'strong-2c', name: 'Strong 2♣', blurb: 'The one strong, artificial opening.' },
  { id: 'weak-twos', name: 'Weak twos', blurb: '2♦/2♥/2♠ preempts with a 2NT feature ask.' },
  { id: 'negative-doubles', name: 'Negative doubles', blurb: 'Responder’s takeout double after an overcall.' },
  { id: 'dont', name: 'DONT', blurb: 'Interfering over their 1NT.' },
];

export const OPTIONAL_INFO: ConventionInfo[] = [
  {
    id: 'nmf',
    name: 'New minor forcing',
    skill: 'nmf',
    blurb: 'After opener rebids 1NT, responder’s bid of the unbid minor asks about support.',
    lesson: {
      intro:
        'Partner opens a minor, you respond in a major and partner rebids 1NT. With a five-card major and enough for game interest, you need to know whether partner has three-card support. New minor forcing lets you ask: you bid the other minor, which says nothing about that suit.',
      points: [
        'Sequence: 1♣ – 1♥/1♠ – 1NT – 2♦, or 1♦ – 1♥/1♠ – 1NT – 2♣.',
        'Shows 11+ points (invitational or better). It is forcing for one round.',
        'Opener with three cards in your major bids it: two-level with a minimum, three-level with a maximum.',
        'Without support opener bids 2NT (minimum) or 3NT (maximum).',
        'With a weak hand you simply pass 1NT or rebid your major to play.',
      ],
      example: {
        auction: '1♦ – 1♠ – 1NT – 2♣',
        text: 'You hold ♠AQ954 ♥K72 ♦84 ♣K84 (12 points). 2♣ is new minor forcing: “do you have three spades?” If partner bids 2♠, you raise to 4♠ if you think there is game.',
      },
    },
  },
  {
    id: 'fourth-suit',
    name: 'Fourth suit forcing',
    skill: 'fourth-suit',
    blurb: 'Bidding the last unbid suit is artificial and forces to game.',
    lesson: {
      intro:
        'When three suits have been bid and you have game values but no clear bid, you bid the fourth suit. It does not promise length there. It tells partner “we are in a game force, please describe your hand further”, and often asks whether partner can stop that suit for notrump.',
      points: [
        'Example sequences: 1♣ – 1♥ – 1♠ – 2♦, or 1♥ – 1♠ – 2♣ – 2♦.',
        'Game forcing (in 2/1 most partnerships play it this way).',
        'Opener’s priorities: show three-card support for responder’s suit, then bid notrump with a stopper in the fourth suit, otherwise show extra length.',
        'With a natural, descriptive bid available, make that instead.',
      ],
      example: {
        auction: '1♣ – 1♥ – 1♠ – 2♦',
        text: 'You hold ♠K4 ♥AQ972 ♦843 ♣AJ4 (14 points). Game is certain but you have no diamond stopper for 3NT and no fit yet. 2♦ asks partner to keep describing.',
      },
    },
  },
  {
    id: 'michaels',
    name: 'Michaels cue bid',
    skill: 'michaels',
    blurb: 'A direct cue bid of their opening suit shows a two-suited hand.',
    lesson: {
      intro:
        'When an opponent opens and you have two five-card suits, a simple overcall shows only one of them. A Michaels cue bid (bidding their suit at the two level) shows both at once.',
      points: [
        'Over 1♣ or 1♦: 2♣/2♦ shows both majors, at least 5-5.',
        'Over 1♥: 2♥ shows spades and a minor. Over 1♠: 2♠ shows hearts and a minor.',
        'Strength: usually weak (about 7–11) or very strong (16+). With a middling hand, overcall in one suit.',
        'Partner picks the major they prefer. Over a major cue bid, partner can bid 2NT to ask which minor you hold.',
      ],
      example: {
        auction: '(1♦) – 2♦',
        text: 'You hold ♠KQ954 ♥AJ852 ♦4 ♣84. 2♦ shows both majors. Partner bids 2♥ or 2♠, whichever they prefer.',
      },
    },
  },
  {
    id: 'unusual-2nt',
    name: 'Unusual 2NT',
    skill: 'unusual-2nt',
    blurb: 'A jump to 2NT over their opening shows the two lowest unbid suits.',
    lesson: {
      intro:
        'A jump to 2NT straight after an opponent opens cannot sensibly be a natural strong hand, so it is used to show a two-suited hand: the two lowest-ranking suits that have not been bid.',
      points: [
        'Over 1♥ or 1♠: both minors, at least 5-5.',
        'Over 1♣: diamonds and hearts. Over 1♦: clubs and hearts.',
        'Strength like Michaels: weak (about 7–11) or very strong.',
        'Partner chooses the better of the two suits, jumping to game with a good fit and values.',
      ],
      example: {
        auction: '(1♠) – 2NT',
        text: 'You hold ♠4 ♥84 ♦KQ954 ♣AJ852. 2NT shows both minors. Partner bids 3♣ or 3♦.',
      },
    },
  },
  {
    id: 'lebensohl',
    name: 'Lebensohl',
    skill: 'lebensohl',
    blurb: 'A 2NT relay after they overcall your side’s 1NT.',
    lesson: {
      intro:
        'Partner opens 1NT and the next player overcalls at the two level. You need ways to compete weakly and ways to force. Lebensohl uses 2NT as a relay: partner must bid 3♣, and your next bid explains what you have.',
      points: [
        'A new suit at the two level is natural and weak: “I want to play here.”',
        'A suit bid directly at the three level is natural and game forcing.',
        '2NT forces opener to bid 3♣. Then pass with clubs, or bid your long suit to sign off at the three level.',
        'Stopper rule, “slow shows”: going through 2NT before 3NT shows a stopper in their suit; jumping straight to 3NT denies one.',
      ],
      example: {
        auction: '1NT – (2♠) – 2NT – 3♣ – 3♦',
        text: 'You hold ♠84 ♥Q2 ♦J98642 ♣K84. You want to play 3♦ but can’t bid it directly (that would be forcing). 2NT then 3♦ says “weak, long diamonds, please pass.”',
      },
    },
  },
  {
    id: 'support-doubles',
    name: 'Support doubles',
    skill: 'support-doubles',
    blurb: 'Opener’s double after an overcall shows exactly three-card support.',
    lesson: {
      intro:
        'You open, partner responds in a major and the opponent overcalls. If you have three cards in partner’s major, you double. Raising promises four. Partner then knows whether you hold a 4-4 fit or a 5-3 fit.',
      points: [
        'Applies after 1x – (pass) – 1♥/1♠ – (overcall), up to two of partner’s major.',
        'Double = exactly three-card support, any strength.',
        'Raise to two of the major = four-card support, minimum.',
        'Other bids deny three-card support.',
      ],
      example: {
        auction: '1♣ – (P) – 1♥ – (1♠) – X',
        text: 'You hold ♠A84 ♥K72 ♦Q93 ♣KJ84. The double says “I have exactly three hearts.” With four hearts you would bid 2♥.',
      },
    },
  },
  {
    id: 'gerber',
    name: 'Gerber',
    skill: 'gerber',
    blurb: '4♣ over a notrump bid asks for aces.',
    lesson: {
      intro:
        'When partner has opened 1NT or 2NT and you are thinking about a notrump slam, you want to know how many aces partner holds. A jump to 4♣ (Gerber) asks.',
      points: [
        'Gerber is 4♣ directly over partner’s 1NT or 2NT opening.',
        'Replies: 4♦ = 0 or 4 aces, 4♥ = 1, 4♠ = 2, 4NT = 3.',
        'With two aces missing, sign off in 4NT. With at most one missing, bid 6NT.',
        'Over 1NT, 4NT itself is a quantitative invitation, not an ace ask.',
      ],
      example: {
        auction: '1NT – 4♣ – 4♥ – 6NT',
        text: 'You hold ♠AQ4 ♥KQ7 ♦AJ93 ♣K84 (19 points) with two aces. Partner’s 4♥ shows one more, so only one ace is missing: bid 6NT.',
      },
    },
  },
  {
    id: 'inverted-minors',
    name: 'Inverted minors',
    skill: 'inverted-minors',
    blurb: '1m – 2m is strong; 1m – 3m is weak.',
    lesson: {
      intro:
        'Normally a single raise of partner’s minor is weak and a jump raise is invitational. Inverted minors swaps them. The single raise becomes strong and forcing, which leaves room to explore for 3NT. The jump raise becomes weak and preemptive.',
      points: [
        '1♣ – 2♣ or 1♦ – 2♦: 10+ points, good support (usually 5+ clubs or 4+ diamonds), no four-card major. Forcing.',
        '1♣ – 3♣ or 1♦ – 3♦: weak, 5+ card support, no four-card major.',
        'After the strong raise, opener bids 2NT with a minimum balanced hand, or shows stoppers on the way to 3NT.',
        'With a four-card major, respond in the major first.',
      ],
      example: {
        auction: '1♦ – 2♦',
        text: 'You hold ♠K5 ♥Q72 ♦AQ854 ♣J84 (12 points). 2♦ shows a good hand with diamond support. Without inverted minors this hand would bid 3♦.',
      },
    },
  },
  {
    id: 'drury',
    name: 'Drury',
    skill: 'drury',
    blurb: 'A passed hand’s 2♣ over a third- or fourth-seat major shows a limit raise.',
    lesson: {
      intro:
        'Openers in third or fourth seat are often light. If you have passed and hold a limit raise, jumping to the three level can get you too high. With Drury you bid 2♣ instead. Opener can then stop in two of the major with a light opening.',
      points: [
        'Only by a passed hand, over partner’s 1♥ or 1♠ opening.',
        '2♣ is artificial: 3+ card support and about 10–12 points.',
        'Opener rebids two of the major with a minimum or light opening.',
        'With a full opening hand, opener bids game (or makes another descriptive bid).',
      ],
      example: {
        auction: 'P – P – 1♠ – P – 2♣',
        text: 'You hold ♠Q84 ♥K72 ♦A9532 ♣Q4 (11 points) and you passed at first. 2♣ says “limit raise in spades.”',
      },
    },
  },
  {
    id: 'cue-raise',
    name: 'Cue-bid raises',
    skill: 'cue-raise',
    blurb: 'After they overcall, a cue bid of their suit shows a good raise.',
    lesson: {
      intro:
        'Partner opens a major and the opponent overcalls. You want to separate weak raises from good ones while they are bidding. A cue bid of their suit shows a limit raise or better. Your jump raise becomes weak.',
      points: [
        '1♥ – (1♠) – 2♠, or 1♠ – (2♦) – 3♦: 3+ card support, 10+ points.',
        'Simple raise: 3+ support, 6–9 points.',
        'Jump raise in competition: preemptive, four-card support, weak.',
        'Opener with a minimum signs off in three of the major (or two, when there is room). With extras, opener bids game.',
      ],
      example: {
        auction: '1♥ – (1♠) – 2♠',
        text: 'You hold ♠Q4 ♥KJ72 ♦A93 ♣9842 (10 points). 2♠ says “good heart raise”. A jump to 3♥ would be weak.',
      },
    },
  },
];

export const CONVENTION_BY_ID: Record<string, ConventionInfo> = Object.fromEntries(
  [...BASELINE_INFO, ...OPTIONAL_INFO].map((c) => [c.id, c]),
);

/** Sanity: catalogue and engine agree. */
export const CATALOGUE_OK =
  BASELINE_INFO.every((c) => BASELINE_CONVENTIONS.includes(c.id)) && OPTIONAL_INFO.map((c) => c.id).join() === OPTIONAL_CONVENTIONS.join();

/** Status of a convention for this user. */
export type ConvStatus = 'on' | 'off' | 'learn';
/** The user's own answer before the probe. */
export type SelfRating = 'yes' | 'some' | 'no';

/** How many probe questions each self-rating gets (a "no" goes straight to the lesson). */
export const PROBE_SIZE: Record<SelfRating, number> = { yes: 2, some: 3, no: 0 };

/** Active convention ids from the user's statuses (baseline defaults to on, optional to off). */
export function activeList(status: Record<string, ConvStatus>): string[] {
  const sayc = baseSystem(status) === 'sayc';
  return [
    // SAYC's 1NT response to a major is natural and not forcing
    ...BASELINE_CONVENTIONS.filter((c) => status[c] !== 'off' && !(sayc && c === 'forcing-1nt')),
    ...(sayc ? ['sayc'] : []),
    ...OPTIONAL_CONVENTIONS.filter((c) => status[c] === 'on'),
  ];
}

/** The base bidding system. Stored as the 'two-over-one' status: off means SAYC. */
export type BaseSystem = '2/1' | 'sayc';
export const SYSTEM_NAME: Record<BaseSystem, string> = { '2/1': '2/1 Game Force', sayc: 'Standard American (SAYC)' };
export const SYSTEM_SHORT: Record<BaseSystem, string> = { '2/1': '2/1', sayc: 'SAYC' };
export const baseSystem = (status: Record<string, ConvStatus>): BaseSystem => (status['two-over-one'] === 'off' ? 'sayc' : '2/1');
/** Status patch that switches the base system. */
export const systemPatch = (sys: BaseSystem): Record<string, ConvStatus> => ({ 'two-over-one': sys === 'sayc' ? 'off' : 'on' });

/** Home-screen subtitle: the base system (2/1 or SAYC) plus the extra conventions the user chose (on, or still learning). */
export function systemSubtitle(status: Record<string, ConvStatus>): string {
  const chosen = OPTIONAL_INFO.filter((c) => status[c.id] === 'on' || status[c.id] === 'learn').map((c) => c.name);
  return [SYSTEM_NAME[baseSystem(status)], ...chosen].join(' · ');
}
