// Authored concept questions. Difficulty is on the same scale as skill ratings
// (≈ 800 easy … 1600 expert; an intermediate player sits around 1100–1300).
import { CONVENTION_QUIZ } from './quiz-conventions';
import { CORE_QUIZ } from './quiz-core';

export interface QuizItem {
  id: string;
  skill: string;
  difficulty: number;
  /** Optional auction shown above the question, e.g. "1♠ – 2♣ – 2♦" */
  auction?: string;
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

export const QUIZ: QuizItem[] = [
  // ---------- SAYC (base system Standard American) ----------
  {
    id: 'q-sayc-2level',
    skill: 'sayc-two-level',
    difficulty: 900,
    auction: '1♠ – 2♣',
    question: 'In SAYC, what does 2♣ promise?',
    options: ['11+ HCP, forcing one round', '13+ HCP, forcing to game', '6–9 HCP, at least 3 clubs', 'Artificial, asks for a major'],
    answer: 0,
    explain:
      'In Standard American a new suit at the two level shows 11+ HCP and four or more cards. Opener must bid again and responder promises one more bid, but the auction can still stop below game. (In 2/1 Game Force the same bid would be 13+ and game forcing.)',
  },
  {
    id: 'q-sayc-1nt',
    skill: 'sayc-two-level',
    difficulty: 1000,
    auction: '1♥ – 1NT',
    question: 'In SAYC, what does responder’s 1NT show?',
    options: ['6–10 HCP, not forcing', '6–12 HCP, forcing one round', '11–12 HCP, balanced', '13–15 HCP, balanced'],
    answer: 0,
    explain:
      'In SAYC, 1NT over a major is natural: 6–10 and not forcing. Opener passes with a balanced minimum. Hands with 11–12 and no fit bid a new suit at the two level instead.',
  },
  {
    id: 'q-sayc-rebid',
    skill: 'sayc-rebids',
    difficulty: 1100,
    auction: '1♠ – 2♦ – 2♠',
    question: 'In SAYC, what does opener’s 2♠ show, and can responder pass?',
    options: [
      'A minimum with 6+ spades; responder must bid again',
      'A minimum with 6+ spades; responder may pass',
      'Extra values with 6+ spades',
      'Nothing about strength: the auction is game forcing',
    ],
    answer: 0,
    explain:
      'Rebidding the major at the lowest level shows a minimum (12–15) with six or more. Because responder’s two-level bid promised another bid, responder bids again: 3♠ with support and 11–12, 2NT, 3NT, or game.',
  },
  {
    id: 'q-sayc-1nt-pass',
    skill: 'sayc-rebids',
    difficulty: 1050,
    auction: '1♥ – 1NT',
    question: 'You opened 1♥ with ♠K74 ♥AQ865 ♦K72 ♣J4 (13 HCP). What now in SAYC?',
    options: ['Pass', '2♣', '2♥', '2NT'],
    answer: 0,
    explain:
      'SAYC’s 1NT is not forcing (6–10). With a balanced minimum there is no game, so pass. Unlike 2/1 with a forcing 1NT, you do not invent a three-card minor.',
  },
  // ---------- 2/1 fundamentals ----------
  {
    id: 'q-21-gf',
    skill: 'two-over-one',
    difficulty: 900,
    auction: '1♠ – 2♣',
    question: 'What does 2♣ promise in 2/1 Game Forcing?',
    options: ['10+ HCP, forcing one round', '13+ HCP, forcing to game', '6–9 HCP, at least 3 clubs', 'Artificial, asks for a major'],
    answer: 1,
    explain:
      'A two-over-one response (new suit at the two level, not a jump) creates a game force: about 13+ HCP. Neither partner can stop below game, which frees the whole auction for slow, descriptive bidding.',
  },
  {
    id: 'q-21-2H-length',
    skill: 'two-over-one',
    difficulty: 1050,
    auction: '1♠ – 2♥',
    question: 'How many hearts does 2♥ promise?',
    options: ['3+', '4+', '5+', '6+'],
    answer: 2,
    explain:
      'Responding 2♥ over 1♠ promises 5+ hearts. With 4 hearts and game values you start with 2♣ or 2♦. Over 1♠, a 2♣/2♦ response normally shows 4+ cards (a balanced GF hand may bid 2♣ on 3).',
  },
  {
    id: 'q-21-2S-rebid',
    skill: 'two-over-one-rebids',
    difficulty: 1150,
    auction: '1♠ – 2♣ – 2♠',
    question: 'What does opener’s 2♠ rebid show?',
    options: [
      'A minimum hand, 6+ spades — responder may pass',
      '6+ spades, or a waiting bid; it says nothing about strength',
      'Extra values with 6+ spades',
      'Exactly 5 spades, balanced',
    ],
    answer: 1,
    explain:
      'Because 2♣ is game forcing, opener need not jump to show extras. 2♠ typically shows 6+ spades (or is a default “nothing better” rebid) and does not limit the hand. Principle of fast arrival: jumping to game shows the minimum, slow bids leave room for slam.',
  },
  {
    id: 'q-21-fast-arrival',
    skill: 'two-over-one-rebids',
    difficulty: 1250,
    auction: '1♥ – 2♣ – 2♥ – 4♥',
    question: 'Responder jumped to 4♥ in a game-forcing auction. What does that show?',
    options: [
      'Strong hand, slam interest',
      'Minimum game force with heart support — no slam interest (fast arrival)',
      'A splinter in hearts',
      'Asks opener to bid slam with a maximum',
    ],
    answer: 1,
    explain:
      'Principle of fast arrival: once a game force is established, jumping to game is the weakest action. With slam interest, responder bids 3♥ (setting trumps at a low level) to allow cue bidding.',
  },
  {
    id: 'q-21-3H-slam',
    skill: 'two-over-one-rebids',
    difficulty: 1300,
    auction: '1♥ – 2♣ – 2♥ – 3♥',
    question: 'Why might responder bid 3♥ rather than 4♥?',
    options: [
      'To show a minimum',
      'It is invitational — opener can pass',
      'To set trumps below game and invite cue bids: slam interest',
      '3♥ asks for a stopper',
    ],
    answer: 2,
    explain: 'The auction is game forcing, so 3♥ cannot be passed. It sets trumps cheaply, leaving space for control-showing cue bids — it suggests slam interest.',
  },
  {
    id: 'q-21-passed-hand',
    skill: 'two-over-one',
    difficulty: 1200,
    auction: 'Pass – Pass – 1♠ – Pass – 2♣',
    question: 'You are a passed hand. What does 2♣ now show?',
    options: ['Game forcing as usual', 'Not game forcing — a passed hand cannot have 13+', 'Drury (if played) or natural non-forcing', 'Artificial strong club'],
    answer: 2,
    explain:
      '2/1 game force is off by a passed hand — it cannot hold an opening bid. Many partnerships play 2♣ as Drury (a limit raise asking about opener’s strength); otherwise it is natural and non-forcing.',
  },
  {
    id: 'q-21-competition',
    skill: 'two-over-one',
    difficulty: 1250,
    auction: '1♠ – (2♦) – 3♣',
    question: 'After an overcall, is responder’s 3♣ still game forcing?',
    options: ['Yes, always', 'No — in competition a new suit is forcing for one round only (standard)', 'It is a splinter', 'It is a weak sign-off'],
    answer: 1,
    explain:
      'Most 2/1 partnerships agree that 2/1 game force is “off” after interference: a new suit at the two or three level is natural, forcing one round, showing about 10+.',
  },
  // ---------- Forcing 1NT ----------
  {
    id: 'q-f1nt-range',
    skill: 'forcing-1nt',
    difficulty: 900,
    auction: '1♥ – 1NT',
    question: 'What range does the forcing 1NT response show?',
    options: ['6–9', '6–12 (sometimes a bad 13)', '10–12', '8–10 balanced'],
    answer: 1,
    explain: 'The forcing 1NT covers everything from about 6 to a poor 12 that cannot make a 2/1 response or a direct raise — including 3-card limit raises.',
  },
  {
    id: 'q-f1nt-minor',
    skill: 'forcing-1nt',
    difficulty: 1150,
    auction: '1♠ – 1NT – ?',
    question: 'Opener holds ♠AKJ54 ♥Q72 ♦K93 ♣84 (5-3-3-2). What does opener rebid?',
    options: ['Pass', '2♠', '2♦', '2NT'],
    answer: 2,
    explain:
      'The 1NT response is forcing, so opener may not pass. With a 5-3-3-2 minimum and no second suit, bid your cheaper 3-card minor — here 2♦ (3 diamonds, 2 clubs). Rebidding 2♠ would promise six.',
  },
  {
    id: 'q-f1nt-3card-limit',
    skill: 'forcing-1nt',
    difficulty: 1300,
    auction: '1♠ – 1NT – 2♦ – 3♠',
    question: 'What does responder’s 3♠ show?',
    options: [
      'A 6-card spade suit',
      'A three-card limit raise (10–12 with 3 spades)',
      'Game-forcing with spades',
      'A preemptive raise',
    ],
    answer: 1,
    explain:
      'With 3-card support and limit-raise values, responder goes through the forcing 1NT and then jumps in opener’s major. A direct 3♠ would promise 4-card support.',
  },
  // ---------- Jacoby 2NT & splinters ----------
  {
    id: 'q-j2nt-3level',
    skill: 'jacoby-2nt',
    difficulty: 1150,
    auction: '1♥ – 2NT – ?',
    question: 'In standard Jacoby 2NT responses, what does opener’s 3♣ show?',
    options: ['A good club suit', 'A singleton or void in clubs', 'A minimum hand', 'Clubs stopped for notrump'],
    answer: 1,
    explain:
      'Standard Jacoby: a new suit at the 3 level shows shortness (singleton/void); a new suit at the 4 level shows a good 5-card side suit; 3 of the major = extras, no shortness; 3NT = medium, no shortness; 4 of the major = minimum, no shortness.',
  },
  {
    id: 'q-j2nt-4M',
    skill: 'jacoby-2nt',
    difficulty: 1100,
    auction: '1♠ – 2NT – 4♠',
    question: 'What does opener’s 4♠ show?',
    options: ['Maximum', 'Minimum, no shortness — the weakest rebid', 'A long solid suit', 'Asks for aces'],
    answer: 1,
    explain: 'Fast arrival again: jumping to game is the weakest rebid — a minimum with no shortness to show.',
  },
  {
    id: 'q-splinter-def',
    skill: 'splinters',
    difficulty: 1000,
    auction: '1♠ – 4♦',
    question: 'What does 4♦ show?',
    options: [
      'A long diamond suit, preemptive',
      'Game-forcing spade raise with a singleton or void in diamonds',
      'Roman Key Card ask',
      'A cue bid showing the ♦A',
    ],
    answer: 1,
    explain:
      'A double jump in a new suit is a splinter: 4+ trumps, game values, and shortness in the bid suit. Opener re-evaluates: wasted honours opposite the shortness (like ♦KQx) are bad news; small cards there are good.',
  },
  {
    id: 'q-splinter-1H',
    skill: 'splinters',
    difficulty: 1200,
    auction: '1♥ – 3♠',
    question: 'In common 2/1 practice, what is 3♠ over 1♥?',
    options: ['Weak jump shift', 'A splinter: heart support, short spades', 'Strong jump shift', 'Natural, invitational'],
    answer: 1,
    explain: 'Over 1♥, 3♠ (a jump one level higher than 2♠) is a splinter showing spade shortness — 4♠ would be a natural preempt or a game bid in spades.',
  },
  // ---------- Notrump ----------
  {
    id: 'q-1nt-quant',
    skill: 'notrump-responses',
    difficulty: 1000,
    auction: '1NT – 4NT',
    question: 'What is 4NT?',
    options: ['Blackwood', 'Quantitative: invites 6NT', 'To play', 'Gerber'],
    answer: 1,
    explain: 'A direct 4NT raise of a natural notrump bid is quantitative: ~16–17 opposite 15–17. Opener passes with a minimum and bids 6NT with a maximum. Gerber (4♣) is the ace-ask over notrump.',
  },
  {
    id: 'q-texas-vs-jacoby',
    skill: 'notrump-responses',
    difficulty: 1150,
    auction: '1NT – ?',
    question: 'You hold ♠KQJ852 ♥72 ♦A93 ♣84. What is the best start?',
    options: ['2♥ (Jacoby) then 4♠', '4♥ (Texas transfer)', '4♠', '3♠'],
    answer: 1,
    explain:
      'Texas (4♥ → 4♠) gets to game with opener declaring, and says “no slam interest”. Jacoby then 4♠ is reserved for mild slam interest. Bidding 4♠ yourself makes you declarer — wrong-siding the contract.',
  },
  {
    id: 'q-stayman-garbage',
    skill: 'notrump-responses',
    difficulty: 1250,
    auction: '1NT – ?',
    question: 'You hold ♠J854 ♥Q973 ♦T8642 ♣— with 3 HCP. Best action?',
    options: ['Pass', '2♣ Stayman, then pass any response', '2♦ transfer', '3♦'],
    answer: 1,
    explain:
      '“Garbage Stayman”: with 4-4-5-0 or 4-4-4-1 short in clubs you can bid 2♣ and pass whatever opener bids (2♦, 2♥ or 2♠) — all better spots than 1NT.',
  },
  {
    id: 'q-super-accept',
    skill: 'notrump-responses',
    difficulty: 1200,
    auction: '1NT – 2♦ – 3♥',
    question: 'What does opener’s 3♥ show?',
    options: ['A minimum with 2 hearts', 'Super-accept: 4 hearts and a maximum', 'A heart stopper', 'Five hearts'],
    answer: 1,
    explain: 'Jumping when completing the transfer is a super-accept: 4-card support and a maximum. Responder can bid game with very little.',
  },
  // ---------- Strong 2♣ & weak twos ----------
  {
    id: 'q-2c-2d',
    skill: 'strong-2c',
    difficulty: 850,
    auction: '2♣ – 2♦',
    question: 'What does 2♦ show?',
    options: ['A diamond suit', 'Waiting — artificial, any hand without a positive', '0–4 HCP', 'Exactly one ace'],
    answer: 1,
    explain: 'Most 2/1 players use 2♦ as an artificial waiting bid; positive responses show a good 5-card suit and 8+ HCP. (Some partnerships play 2♥ as a double negative later.)',
  },
  {
    id: 'q-weak2-2nt',
    skill: 'weak-twos',
    difficulty: 1100,
    auction: '2♠ – 2NT – 3♦',
    question: 'Playing “feature” responses, what does 3♦ show?',
    options: ['Long diamonds', 'A maximum weak two with an outside ace or king in diamonds', 'A minimum', 'A singleton diamond'],
    answer: 1,
    explain: 'Over the 2NT feature ask, opener rebids 3 of the major with a minimum, or shows an outside A/K (“feature”) with a maximum. 3NT shows a solid suit (AKQxxx).',
  },
  // ---------- RKCB 1430 ----------
  {
    id: 'q-rkcb-5c',
    skill: 'rkcb',
    difficulty: 1050,
    auction: '… 4NT (RKCB 1430) – ?',
    question: 'Playing 1430, you hold one key card. What do you respond?',
    options: ['5♣', '5♦', '5♥', '5♠'],
    answer: 0,
    explain: '1430: 5♣ = 1 or 4 key cards; 5♦ = 0 or 3; 5♥ = 2 without the trump queen; 5♠ = 2 with the trump queen. There are 5 key cards: four aces + trump king.',
  },
  {
    id: 'q-rkcb-queen-ask',
    skill: 'rkcb',
    difficulty: 1250,
    auction: '… 4NT – 5♦ – ?',
    question: 'Trumps are hearts. After 5♦ (0 or 3), how does the asker ask for the trump queen?',
    options: ['5♥', 'The next step, excluding the trump suit: 5♠', '6♣', '5NT'],
    answer: 1,
    explain:
      'The queen ask is the cheapest non-trump bid — here 5♥ is trumps (sign-off), so 5♠ asks. Responder signs off in trumps without the queen, or shows it (often by bidding a king or 6 of trumps).',
  },
  {
    id: 'q-rkcb-5nt',
    skill: 'rkcb',
    difficulty: 1350,
    auction: '… 4NT – 5♥ – 5NT',
    question: 'What does 5NT now say?',
    options: [
      'Asks for kings — and guarantees all key cards and the trump queen',
      'To play',
      'Grand slam force',
      'Asks for queens',
    ],
    answer: 0,
    explain: 'After RKCB, 5NT asks for specific kings (or number of kings), confirming the partnership holds all five key cards and the trump queen — grand slam interest.',
  },
  // ---------- Competitive ----------
  {
    id: 'q-negx-1c1h',
    skill: 'negative-doubles',
    difficulty: 950,
    auction: '1♣ – (1♥) – X',
    question: 'What does the negative double show?',
    options: ['Hearts — penalty', 'Exactly four spades, 6+ HCP', '5+ spades', 'Both minors'],
    answer: 1,
    explain: 'Over 1♥, the negative double promises exactly four spades; 1♠ would show five or more.',
  },
  {
    id: 'q-negx-penalty',
    skill: 'negative-doubles',
    difficulty: 1250,
    auction: '1♦ – (2♣) – ?',
    question: 'You hold ♠Q4 ♥J82 ♦73 ♣AQJ96 and would love to defend 2♣ doubled. What do you do?',
    options: ['Double for penalty', 'Pass and hope partner reopens with a double', '3NT', '2NT'],
    answer: 1,
    explain:
      'Playing negative doubles, your double would be takeout. Pass smoothly: opener will usually reopen with a double when short in clubs, and you pass that for penalty.',
  },
  {
    id: 'q-takeout-reply',
    skill: 'takeout-doubles',
    difficulty: 900,
    auction: '(1♦) – X – (Pass) – ?',
    question: 'You hold ♠8742 ♥963 ♦J84 ♣Q52 (3 HCP). What do you bid?',
    options: ['Pass', '1♠', '1NT', '2♣'],
    answer: 1,
    explain: 'Partner’s takeout double forces you to bid after a pass by RHO. With nothing, bid your best suit at the cheapest level — 1♠. Passing would convert to penalty with trumps you don’t have.',
  },
  {
    id: 'q-takeout-cue',
    skill: 'takeout-doubles',
    difficulty: 1150,
    auction: '(1♥) – X – (Pass) – 2♥',
    question: 'What does advancer’s 2♥ cue bid show?',
    options: ['Hearts', '12+ with game interest — forcing', 'Weak with no suit', 'Asks for a stopper'],
    answer: 1,
    explain: 'The cue bid of opener’s suit is advancer’s only forcing bid: game interest, often asking doubler to bid a 4-card major.',
  },
  {
    id: 'q-dont-x',
    skill: 'dont',
    difficulty: 1000,
    auction: '(1NT) – X',
    question: 'Playing DONT, what does the double show?',
    options: ['Penalty', 'A one-suited hand; partner relays 2♣', 'Both majors', 'Clubs and a higher suit'],
    answer: 1,
    explain: 'DONT: X = one-suited (6+), advancer bids 2♣ and the doubler passes or corrects. 2♣/2♦ = that suit + a higher one; 2♥ = both majors; 2♠ = spades alone.',
  },
  {
    id: 'q-dont-2d',
    skill: 'dont',
    difficulty: 1150,
    auction: '(1NT) – 2♦ – (Pass) – ?',
    question: 'You hold ♠Q8 ♥J74 ♦5 ♣KJ98642. What do you bid?',
    options: ['Pass', '2♥ (pass or correct)', '3♣', '2NT'],
    answer: 1,
    explain:
      'Partner has diamonds and a major. With only one diamond, bid 2♥: partner passes with hearts or corrects to 2♠. 3♣ ignores partner’s two-suiter.',
  },
  // ---------- Evaluation & openings ----------
  {
    id: 'q-ro20',
    skill: 'openings',
    difficulty: 800,
    question: 'Which hand should be opened under the Rule of 20?  (HCP + lengths of the two longest suits ≥ 20)',
    options: [
      '♠KQ1094 ♥A8743 ♦5 ♣92 (9 HCP, 5-5)',
      '♠K84 ♥Q73 ♦K942 ♣Q83 (10 HCP, flat)',
      '♠AJ7 ♥K94 ♦J8 ♣Q9643 (11 HCP, 5-3)',
      '♠AJ1076 ♥KQ1084 ♦5 ♣92 (10 HCP, 5-5)',
    ],
    answer: 3,
    explain:
      'Rule of 20: 10 HCP + 5 + 5 = 20 → open 1♠. The first hand is 9 + 10 = 19, the flat 10-count is far short, and the 11-count is 11 + 5 + 3 = 19.',
  },
  {
    id: 'q-1nt-5M',
    skill: 'notrump-openings',
    difficulty: 1000,
    question: 'With ♠AQ984 ♥K7 ♦KJ3 ♣Q84 (16 HCP, 5-2-3-3), what do most 2/1 players open?',
    options: ['1♠', '1NT', '2♠', '2NT'],
    answer: 1,
    explain:
      'Modern 2/1 practice opens 1NT with a 5-card major in a balanced (5-3-3-2 or 5-2-3-3) 15–17 hand; it describes your strength and shape in one bid and avoids the rebid problem after 1♠ – 1NT. Responder uses transfers and Stayman to find a 5-3 major fit. 1♠ is not wrong, but 1NT is the book answer here. 2♠ would be a weak two, and 2NT shows 20–21.',
  },
  ...CORE_QUIZ,
  ...CONVENTION_QUIZ,
];
