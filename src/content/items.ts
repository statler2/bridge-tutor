// Item model shared by the session runner, plus procedural generators.
import { type Hand, type Seat, SUITS, SUIT_SYMBOL, fullDeck, hcp, losingTricks, pattern, sortHand, suitLength, supportPoints } from '../engine/cards';
import { type Auction, type Call, callKey, callLabel, parseCalls, seatOfCall } from '../engine/auction';
import { candidateCalls, chooseCall, explainCall, fillMeaning } from '../engine/bidder';
import { type Rng, seededRng, shuffle } from '../engine/dealer';
import { FORCING_LABEL } from '../engine/system/types';
import { showsOf } from '../engine/robot';
import { CONVENTION_BY_ID } from './conventions';
import { QUIZ, type QuizItem } from './quiz';
import { type AuctionItem, type ExplainItem, type SpotItem, generateAuctionItem, generateExplainItem, generateSpotItem } from './auctions';
import { type LeadItem, type PlayItem, puzzleItem } from './play';

export type Item =
  | LeadItem
  | PlayItem
  | AuctionItem
  | ExplainItem
  | SpotItem
  | ({ kind: 'quiz' } & QuizItem)
  | {
      kind: 'call';
      id: string;
      skill: string;
      difficulty: number;
      auction: Auction;
      hand: Hand;
      answer: Call;
      meaning: string;
      forcing?: string;
      /** Common name of the convention behind the answer, if any (e.g. "Strong 2♣") */
      convention?: string;
      /** Other acceptable calls (lower-priority system matches), with their meanings */
      alternatives: { call: Call; meaning: string }[];
      /** The catch for this particular bid, shown first in "Read more" (from the rule's `nuance`) */
      nuance?: string;
      prompt: string;
    }
  | {
      kind: 'eval';
      id: string;
      skill: string;
      difficulty: number;
      hand: Hand;
      question: string;
      options: string[];
      answer: number;
      explain: string;
    };

/** The user always sits South. */
export const ME: Seat = 'S';

// ---------- Bidding scenarios ----------

export interface Scenario {
  id: string;
  skill: string;
  difficulty: number;
  dealer: Seat;
  calls: string;
  prompt: string;
  /** Answers to aim for (picked at random to spread coverage). */
  targets: string[];
  /** Extra difficulty for specific answers (e.g. conventional ones). */
  bonus?: Record<string, number>;
  /** Optional convention the scenario needs (only used while it is switched on). */
  convention?: string;
}

export const SCENARIOS: Scenario[] = [
  { id: 'open', skill: 'openings', difficulty: 850, dealer: 'S', calls: '', prompt: 'You are the dealer. What do you open?',
    targets: ['1C', '1D', '1H', '1S', '1N', '2N', '2C', '2H', '2S', '2D', 'P', '3C', '3D', '3H', '3S'],
    bonus: { '1C': 50, '1D': 80, P: 80, '2C': 50 } },
  { id: 'r1S', skill: 'major-raises', difficulty: 950, dealer: 'N', calls: '1S P', prompt: 'Partner opens 1♠. Your response?',
    targets: ['2S', '3S', '4S', '1N', 'P'], bonus: { '4S': 120, '1N': 80 } },
  { id: 'r1H', skill: 'major-raises', difficulty: 950, dealer: 'N', calls: '1H P', prompt: 'Partner opens 1♥. Your response?',
    targets: ['2H', '3H', '4H', '1S', '1N'], bonus: { '4H': 120, '1N': 80 } },
  { id: 'r1S-gf', skill: 'two-over-one', convention: 'two-over-one', difficulty: 1050, dealer: 'N', calls: '1S P', prompt: 'Partner opens 1♠. You have game values. Your response?',
    targets: ['2C', '2D', '2H', '2N', '4C', '4D', '4H'], bonus: { '4C': 120, '4D': 120, '4H': 120, '2N': 60 } },
  { id: 'r1H-gf', skill: 'two-over-one', convention: 'two-over-one', difficulty: 1050, dealer: 'N', calls: '1H P', prompt: 'Partner opens 1♥. You have game values. Your response?',
    targets: ['2C', '2D', '2N', '3S', '4C', '4D', '1S'], bonus: { '3S': 150, '4C': 120, '4D': 120 } },
  { id: 'o21-S', skill: 'two-over-one-rebids', convention: 'two-over-one', difficulty: 1150, dealer: 'S', calls: '1S P 2C P', prompt: 'You opened 1♠ and partner made a 2/1 response. Your rebid?',
    targets: ['2S', '2D', '2H', '2N', '3N', '3C'] },
  { id: 'o21-H', skill: 'two-over-one-rebids', convention: 'two-over-one', difficulty: 1150, dealer: 'S', calls: '1H P 2D P', prompt: 'You opened 1♥ and partner bid 2♦ (game forcing). Your rebid?',
    targets: ['2H', '3D', '2N', '3N', '3C'] },
  { id: 'of1N', skill: 'forcing-1nt', convention: 'forcing-1nt', difficulty: 1100, dealer: 'S', calls: '1S P 1N P', prompt: 'You opened 1♠; partner bid a forcing 1NT. Your rebid?',
    targets: ['2C', '2D', '2H', '2S', '3S', '2N'], bonus: { '2D': 80, '2C': 60 } },
  { id: 'of1N-H', skill: 'forcing-1nt', convention: 'forcing-1nt', difficulty: 1100, dealer: 'S', calls: '1H P 1N P', prompt: 'You opened 1♥; partner bid a forcing 1NT. Your rebid?',
    targets: ['2C', '2D', '2H', '3H', '2N'] },
  { id: 's-r1S', skill: 'sayc-two-level', convention: 'sayc', difficulty: 1000, dealer: 'N', calls: '1S P', prompt: 'Partner opens 1♠. Your response?',
    targets: ['2C', '2D', '2H', '1N', '3S'], bonus: { '2H': 60 } },
  { id: 's-r1H', skill: 'sayc-two-level', convention: 'sayc', difficulty: 1000, dealer: 'N', calls: '1H P', prompt: 'Partner opens 1♥. Your response?',
    targets: ['2C', '2D', '1N', '1S', '3H'] },
  { id: 's21-S', skill: 'sayc-rebids', convention: 'sayc', difficulty: 1100, dealer: 'S', calls: '1S P 2C P', prompt: 'You opened 1♠ and partner bid 2♣ (11+, forcing one round). Your rebid?',
    targets: ['2S', '2D', '2H', '2N', '3N', '3C', '3S', '4C'] },
  { id: 's21-H', skill: 'sayc-rebids', convention: 'sayc', difficulty: 1100, dealer: 'S', calls: '1H P 2D P', prompt: 'You opened 1♥ and partner bid 2♦ (11+, forcing one round). Your rebid?',
    targets: ['2H', '3D', '2N', '3N', '3C', '3H'] },
  { id: 's1n-S', skill: 'sayc-rebids', convention: 'sayc', difficulty: 1050, dealer: 'S', calls: '1S P 1N P', prompt: 'You opened 1♠; partner bid 1NT (6–10, not forcing). Your rebid?',
    targets: ['P', '2C', '2D', '2H', '2S', '3S', '2N'], bonus: { P: 40 } },
  { id: 'r1m', skill: 'responses-1m', difficulty: 900, dealer: 'N', calls: '1C P', prompt: 'Partner opens 1♣. Your response?',
    targets: ['1D', '1H', '1S', '1N', '2N', '3N', '2C', '3C', 'P'], bonus: { '1H': 60, '1S': 40 } },
  { id: 'r1D', skill: 'responses-1m', difficulty: 900, dealer: 'N', calls: '1D P', prompt: 'Partner opens 1♦. Your response?',
    targets: ['1H', '1S', '1N', '2N', '3N', '2D', '3D'] },
  { id: 'r1N', skill: 'notrump-responses', difficulty: 950, dealer: 'N', calls: '1N P', prompt: 'Partner opens 1NT (15–17). Your response?',
    targets: ['2C', '2D', '2H', '4D', '4H', '2N', '3N', '4N', 'P'], bonus: { '4D': 100, '4H': 100, '4N': 120 } },
  { id: 'o1N-stay', skill: 'notrump-responses', difficulty: 850, dealer: 'S', calls: '1N P 2C P', prompt: 'You opened 1NT; partner bid Stayman. Your rebid?',
    targets: ['2D', '2H', '2S'] },
  { id: 'o1N-xfer', skill: 'notrump-responses', difficulty: 1000, dealer: 'S', calls: '1N P 2D P', prompt: 'You opened 1NT; partner transferred with 2♦. Your rebid?',
    targets: ['2H', '3H'], bonus: { '3H': 150 } },
  { id: 'r2C', skill: 'strong-2c', difficulty: 950, dealer: 'N', calls: '2C P', prompt: 'Partner opens a strong 2♣. Your response?',
    targets: ['2D', '2H', '2S', '3C', '3D'] },
  { id: 'rW2', skill: 'weak-twos', difficulty: 1000, dealer: 'N', calls: '2S P', prompt: 'Partner opens a weak 2♠. Your action?',
    targets: ['P', '3S', '4S', '2N'] },
  { id: 'negx-1', skill: 'negative-doubles', difficulty: 1000, dealer: 'N', calls: '1C 1H', prompt: 'Partner opens 1♣ and RHO overcalls 1♥. Your call?',
    targets: ['X', '1S', '1N', 'P'], bonus: { X: 60 } },
  { id: 'negx-2', skill: 'negative-doubles', difficulty: 1050, dealer: 'N', calls: '1D 1S', prompt: 'Partner opens 1♦ and RHO overcalls 1♠. Your call?',
    targets: ['X', '1N', 'P'] },
  { id: 'negx-3', skill: 'negative-doubles', difficulty: 1150, dealer: 'N', calls: '1H 2C', prompt: 'Partner opens 1♥ and RHO overcalls 2♣. Your call?',
    targets: ['X', '2H', 'P'] },
  { id: 'negx-4', skill: 'negative-doubles', difficulty: 1000, dealer: 'N', calls: '1C 1D', prompt: 'Partner opens 1♣ and RHO overcalls 1♦. Your call?',
    targets: ['X', '1H', '1S', '1N'] },
  { id: 'ov', skill: 'overcalls', difficulty: 950, dealer: 'E', calls: '1H', prompt: 'RHO opens 1♥. Your call?',
    targets: ['X', '1S', '1N', '2C', '2D', '2S', 'P'], bonus: { '2S': 80 } },
  { id: 'ov-2', skill: 'takeout-doubles', difficulty: 950, dealer: 'E', calls: '1D', prompt: 'RHO opens 1♦. Your call?',
    targets: ['X', '1H', '1S', '1N', 'P'] },
  { id: 'adv', skill: 'takeout-doubles', difficulty: 1000, dealer: 'W', calls: '1D X P', prompt: 'LHO opens 1♦, partner doubles, RHO passes. Your call?',
    targets: ['1H', '1S', '2C', '1N', '2H', '2S', '2D'], bonus: { '2D': 100 } },
  { id: 'dont', skill: 'dont', difficulty: 1050, dealer: 'E', calls: '1N', prompt: 'RHO opens 1NT (strong). Playing DONT, your call?',
    targets: ['X', '2C', '2D', '2H', '2S', 'P'] },
  { id: 'dont-adv', skill: 'dont', difficulty: 1150, dealer: 'W', calls: '1N 2D P', prompt: 'LHO opens 1NT; partner bids 2♦ (DONT); RHO passes. Your call?',
    targets: ['P', '2H'] },

  // ---------- Optional conventions (used only while switched on) ----------
  { id: 'c-inv', skill: 'inverted-minors', convention: 'inverted-minors', difficulty: 1050, dealer: 'N', calls: '1D P', prompt: 'Partner opens 1♦ (you play inverted minors). Your response?',
    targets: ['2D', '3D'] },
  { id: 'c-inv-o', skill: 'inverted-minors', convention: 'inverted-minors', difficulty: 1150, dealer: 'S', calls: '1D P 2D P', prompt: 'You opened 1♦; partner made an inverted raise. Your rebid?',
    targets: ['2N', '2H', '2S', '3D'] },
  { id: 'c-drury', skill: 'drury', convention: 'drury', difficulty: 1100, dealer: 'S', calls: 'P P 1S P', prompt: 'You passed; partner opens 1♠ in third seat. Your response?',
    targets: ['2C', '2S'] },
  { id: 'c-drury-o', skill: 'drury', convention: 'drury', difficulty: 1150, dealer: 'N', calls: 'P P 1H P 2C P', prompt: 'You opened 1♥ in third seat; partner (a passed hand) bids 2♣, Drury. Your rebid?',
    targets: ['2H', '4H'] },
  { id: 'c-nmf', skill: 'nmf', convention: 'nmf', difficulty: 1100, dealer: 'N', calls: '1D P 1S P 1N P', prompt: '1♦ – 1♠ – 1NT. Your call?',
    targets: ['2C'] },
  { id: 'c-nmf-o', skill: 'nmf', convention: 'nmf', difficulty: 1150, dealer: 'S', calls: '1C P 1H P 1N P 2D P', prompt: '1♣ – 1♥ – 1NT – 2♦ (new minor forcing). Your reply?',
    targets: ['2H', '3H', '2N', '3N'] },
  { id: 'c-fsf', skill: 'fourth-suit', convention: 'fourth-suit', difficulty: 1150, dealer: 'N', calls: '1C P 1H P 1S P', prompt: '1♣ – 1♥ – 1♠. You have game values. Your call?',
    targets: ['2D'] },
  { id: 'c-fsf-o', skill: 'fourth-suit', convention: 'fourth-suit', difficulty: 1200, dealer: 'S', calls: '1H P 1S P 2C P 2D P', prompt: '1♥ – 1♠ – 2♣ – 2♦ (fourth suit forcing). Your rebid?',
    targets: ['2S', '2N', '2H', '3C'] },
  { id: 'c-mich', skill: 'michaels', convention: 'michaels', difficulty: 1050, dealer: 'E', calls: '1D', prompt: 'RHO opens 1♦. Your call?',
    targets: ['2D'] },
  { id: 'c-mich-M', skill: 'michaels', convention: 'michaels', difficulty: 1100, dealer: 'E', calls: '1H', prompt: 'RHO opens 1♥. Your call?',
    targets: ['2H'] },
  { id: 'c-mich-adv', skill: 'michaels', convention: 'michaels', difficulty: 1100, dealer: 'W', calls: '1S 2S P', prompt: 'LHO opens 1♠; partner bids 2♠ (Michaels); RHO passes. Your call?',
    targets: ['3H', '4H', '2N'] },
  { id: 'c-u2n', skill: 'unusual-2nt', convention: 'unusual-2nt', difficulty: 1050, dealer: 'E', calls: '1S', prompt: 'RHO opens 1♠. Your call?',
    targets: ['2N'] },
  { id: 'c-u2n-adv', skill: 'unusual-2nt', convention: 'unusual-2nt', difficulty: 1000, dealer: 'W', calls: '1H 2N P', prompt: 'LHO opens 1♥; partner bids 2NT (Unusual); RHO passes. Your call?',
    targets: ['3C', '3D'] },
  { id: 'c-leb', skill: 'lebensohl', convention: 'lebensohl', difficulty: 1200, dealer: 'N', calls: '1N 2S', prompt: 'Partner opens 1NT; RHO overcalls 2♠. Playing Lebensohl, your call?',
    targets: ['2N', '3N', '3H', '3D', '3C'] },
  { id: 'c-sx', skill: 'support-doubles', convention: 'support-doubles', difficulty: 1100, dealer: 'S', calls: '1C P 1H 1S', prompt: 'You opened 1♣; partner bid 1♥ and LHO overcalled 1♠. Your call?',
    targets: ['X', '2H'] },
  { id: 'c-gerber', skill: 'gerber', convention: 'gerber', difficulty: 1050, dealer: 'S', calls: '1N P 4C P', prompt: 'You opened 1NT; partner bids 4♣ (Gerber). Your reply?',
    targets: ['4D', '4H', '4S', '4N'] },
  { id: 'c-cue', skill: 'cue-raise', convention: 'cue-raise', difficulty: 1100, dealer: 'N', calls: '1H 1S', prompt: 'Partner opens 1♥ and RHO overcalls 1♠. Your call?',
    targets: ['2S', '2H', '3H'] },
];

function randomHand(rng: Rng): Hand {
  return sortHand(shuffle(fullDeck(), rng).slice(0, 13));
}

/** Does the hand make all of South's earlier calls in this auction (per the system)? */
function consistent(a: Auction, hand: Hand): boolean {
  for (let i = 0; i < a.calls.length; i++) {
    if (seatOfCall(a, i) !== ME) continue;
    const prefix = { dealer: a.dealer, calls: a.calls.slice(0, i) };
    if (callKey(chooseCall(prefix, hand).call) !== callKey(a.calls[i])) return false;
  }
  return true;
}

export function generateCallItem(sc: Scenario, seed: number, forceTarget?: string): Item | null {
  const rng = seededRng(seed);
  const auction: Auction = { dealer: sc.dealer, calls: sc.calls ? parseCalls(sc.calls) : [] };
  const picked = sc.targets[Math.floor(rng() * sc.targets.length)];
  const target = forceTarget ?? picked;
  for (let tries = 0; tries < 40000; tries++) {
    const hand = randomHand(rng);
    const res = chooseCall(auction, hand);
    if (res.fallback || callKey(res.call) !== target) continue;
    if (!consistent(auction, hand)) continue;
    const cands = candidateCalls(auction, hand);
    return {
      kind: 'call',
      id: `${sc.id}:${seed}`,
      skill: res.rule?.skill ?? sc.skill,
      difficulty: sc.difficulty + (sc.bonus?.[target] ?? 0),
      auction,
      hand,
      answer: res.call,
      meaning: res.meaning,
      forcing: res.rule?.forcing ? FORCING_LABEL[res.rule.forcing] : undefined,
      convention: res.rule && res.rule.convention !== 'core' ? CONVENTION_BY_ID[res.rule.convention]?.name : undefined,
      alternatives: cands.slice(1).filter((c) => c.rule.priority > 10).map((c) => ({ call: c.call, meaning: c.meaning })),
      nuance: cands[0].rule.nuance ? fillMeaning(cands[0].rule.nuance, cands[0].ctx.b) : undefined,
      prompt: sc.prompt,
    };
  }
  return null;
}

/** What a call the user chose means in this context (for feedback on wrong answers). */
export function meaningOf(auction: Auction, call: Call): string | null {
  const m = explainCall(auction, call);
  if (m.length) return m.map((x) => x.meaning).join(' / ');
  // calls whose rule depends on the hand (e.g. a 2/1 response): ask the robots' inference
  const s = showsOf(auction, call);
  if (!s.n) return null;
  return s.meaning + (s.forcing ? ` (${FORCING_LABEL[s.forcing]})` : '');
}

// ---------- Hand-evaluation items ----------

function numericOptions(correct: number, rng: Rng, spread = 3): { options: string[]; answer: number } {
  const set = new Set<number>([correct]);
  while (set.size < 4) {
    const d = Math.floor(rng() * (spread * 2 + 1)) - spread;
    if (correct + d >= 0) set.add(correct + d);
  }
  const nums = [...set].sort((a, b) => a - b);
  return { options: nums.map(String), answer: nums.indexOf(correct) };
}

export function generateEvalItem(seed: number): Item {
  const rng = seededRng(seed);
  const hand = randomHand(rng);
  const kind = Math.floor(rng() * 3);
  if (kind === 0) {
    const { options, answer } = numericOptions(losingTricks(hand), rng, 2);
    return {
      kind: 'eval',
      id: `eval-ltc:${seed}`,
      skill: 'hand-evaluation',
      difficulty: 1050,
      hand,
      question: 'How many losers does this hand have (Losing Trick Count)?',
      options,
      answer,
      explain:
        'LTC: in each suit count the top three cards only; each missing A, K or Q is a loser (a doubleton counts at most 2, a singleton at most 1, a void 0). ' +
        SUITS.map((s) => `${SUIT_SYMBOL[s]} ${ltcSuit(hand, s)}`).join(', ') +
        `. Total ${losingTricks(hand)}. Opener with 7 losers + responder with 8 → 24 − 15 = 9 tricks.`,
    };
  }
  if (kind === 1) {
    // support points opposite a 1♠ opening
    const trump = suitLength(hand, 'S') >= 3 ? 'S' : 'H';
    const sp = supportPoints(hand, trump);
    const { options, answer } = numericOptions(sp, rng, 3);
    return {
      kind: 'eval',
      id: `eval-sp:${seed}`,
      skill: 'hand-evaluation',
      difficulty: 950,
      hand,
      question: `Partner opened 1${SUIT_SYMBOL[trump]}. Count your dummy (support) points: HCP + void 5 / singleton 3 / doubleton 1 (with only 3 trumps: void 3, singleton 2).`,
      options,
      answer,
      explain: `${hcp(hand)} HCP plus shortness = ${sp}. You have ${suitLength(hand, trump)} ${SUIT_SYMBOL[trump]}; shape ${pattern(hand).join('-')}. (Only count shortness once a fit is found.)`,
    };
  }
  const { options, answer } = numericOptions(hcp(hand), rng, 3);
  return {
    kind: 'eval',
    id: `eval-hcp:${seed}`,
    skill: 'hand-evaluation',
    difficulty: 700,
    hand,
    question: 'Quick count: how many high-card points?',
    options,
    answer,
    explain: `A=4, K=3, Q=2, J=1. This hand has ${hcp(hand)}.`,
  };
}

function ltcSuit(h: Hand, s: (typeof SUITS)[number]): number {
  const cards = h.filter((c) => c.suit === s);
  const n = Math.min(3, cards.length);
  let l = n;
  if (n >= 1 && cards.some((c) => c.rank === 14)) l--;
  if (n >= 2 && cards.some((c) => c.rank === 13)) l--;
  if (n >= 3 && cards.some((c) => c.rank === 12)) l--;
  return l;
}

// ---------- Lookup ----------

export function quizItem(q: QuizItem): Item {
  return { kind: 'quiz', ...q };
}

/**
 * Rebuild any item from its id (used for spaced-repetition reviews). Opening-lead and
 * whole-hand items (`lead:`, `hand:`) need the double-dummy solver: build those with
 * `buildPlayItem` (engine/play/tasks.ts), in the play worker in the app.
 */
export function itemFromId(id: string): Item | null {
  const [base, seedStr] = id.split(':');
  if (base === 'pz') return puzzleItem(seedStr);
  if (base === 'lead' || base === 'hand') return null;
  const seed = Number(seedStr);
  if (base.startsWith('eval-')) return generateEvalItem(seed);
  if (base.startsWith('auc-')) return generateAuctionItem(seed, base.slice(4) as Parameters<typeof generateAuctionItem>[1]);
  if (base === 'exp') return generateExplainItem(seed);
  if (base === 'spot') return generateSpotItem(seed);
  const sc = SCENARIOS.find((s) => s.id === base);
  if (sc) return generateCallItem(sc, seed);
  const q = QUIZ.find((x) => x.id === id);
  return q ? quizItem(q) : null;
}

export function describeCall(c: Call): string {
  return callLabel(c);
}
