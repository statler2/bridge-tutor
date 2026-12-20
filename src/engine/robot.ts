// Robot bidder: system rules first, RKCB 1430 handling, then a general "captain"
// that places the contract from what partner has shown.
//
// What a call shows is learnt by Monte Carlo: at a given auction prefix we bid many
// random hands with the robot itself and record the HCP and suit lengths of the hands
// that chose each call. A seat's picture is the intersection over all its calls.
import {
  type Hand,
  type Seat,
  type Suit,
  SUITS,
  SUIT_SYMBOL,
  fullDeck,
  hasCard,
  hasStopper,
  hcp,
  lengthPoints,
  partnerOf,
  sameSide,
  sortHand,
  suitLength,
  supportPoints,
} from './cards';
import {
  type Auction,
  type Call,
  PASS,
  DBL,
  bid,
  bidIndex,
  callKey,
  isComplete,
  isLegal,
  lastBid,
  nextToCall,
  sameCall,
  seatOfCall,
} from './auction';
import { type BidOptions, candidateCalls, conventionsKey } from './bidder';
import type { Forcing, Rule } from './system/types';
import { type Rng, seededRng, shuffle } from './dealer';

export type Range = [number, number];
export interface Picture {
  hcp: Range;
  len: Record<Suit, Range>;
}
export interface Shows extends Picture {
  forcing?: Forcing;
  meaning: string;
  rule?: Rule;
  /** how many samples backed this (0 = guessed) */
  n: number;
}
export interface Decision {
  call: Call;
  meaning: string;
  forcing?: Forcing;
  rule?: Rule;
  source: 'rule' | 'rkcb' | 'captain';
  skill: string;
}

const FULL: Picture = { hcp: [0, 37], len: { S: [0, 13], H: [0, 13], D: [0, 13], C: [0, 13] } };

// ---------- Inference ----------

/** Fewer samples deep in an auction: those prefixes are rarely reused. */
const samplesFor = (len: number) => (len <= 4 ? 800 : len <= 8 ? 360 : 200);
/** Fewest hands consistent with the seat's earlier calls needed to use them alone. */
const MIN_CONSISTENT = 6;
/** Extra draws (× the sample size) spent finding hands consistent with earlier calls. */
const EXTRA_TRIES = 2;
const showsCache = new Map<string, Map<string, Shows>>();

function prefixKey(a: Auction): string {
  return a.dealer + ':' + a.calls.map(callKey).join(' ');
}

function randomHand(rng: Rng): Hand {
  return sortHand(shuffle(fullDeck(), rng).slice(0, 13));
}

/**
 * Stratified sample: a random hand nudged (by swapping cards with the rest of the deck)
 * toward a target HCP and, sometimes, a long suit. This gives rare hands — 22-counts,
 * 7-card suits — enough weight for their calls to be learnt.
 */
function stratifiedHand(rng: Rng): Hand {
  const deck = shuffle(fullDeck(), rng);
  const hand = deck.slice(0, 13);
  const rest = deck.slice(13);
  const targetHcp = Math.floor(rng() * 31);
  const longSuit = rng() < 0.5 ? SUITS[Math.floor(rng() * 4)] : null;
  const targetLen = 5 + Math.floor(rng() * 4);
  for (let k = 0; k < 120; k++) {
    const i = Math.floor(rng() * 13);
    const j = Math.floor(rng() * rest.length);
    const before = score(hand);
    [hand[i], rest[j]] = [rest[j], hand[i]];
    if (score(hand) > before) [hand[i], rest[j]] = [rest[j], hand[i]]; // undo if worse
  }
  return sortHand(hand);
  function score(h: Hand) {
    return Math.abs(hcp(h) - targetHcp) + (longSuit ? 2 * Math.max(0, targetLen - suitLength(h, longSuit)) : 0);
  }
}

function pct(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function sampleAt(prefix: Auction, opts: BidOptions): Map<string, Shows> {
  // seeded per prefix so results never depend on what was sampled before
  const sampleRng = seededRng(hashString(prefixKey(prefix)));
  type Bucket = { hands: Hand[]; d: Decision[] };
  const add = (m: Map<string, Bucket>, h: Hand, d: Decision) => {
    const k = callKey(d.call);
    let b = m.get(k);
    if (!b) m.set(k, (b = { hands: [], d: [] }));
    b.hands.push(h);
    b.d.push(d);
  };
  const draw = (i: number) => (i % 2 ? randomHand(sampleRng) : stratifiedHand(sampleRng));
  const N = samplesFor(prefix.calls.length);
  const all = new Map<string, Bucket>();
  // Hands that would also have made this seat's earlier calls: a 1NT rebid after 1♦ is
  // read from hands that opened 1♦, not from every hand that would rebid 1NT.
  const mine = new Map<string, Bucket>();
  const seat = nextToCall(prefix);
  const earlier = prefix.calls.map((c, i) => ({ c, i })).filter(({ i }) => seatOfCall(prefix, i) === seat);
  const fits = (h: Hand) =>
    earlier.every(({ c, i }) => sameCall(decide({ dealer: prefix.dealer, calls: prefix.calls.slice(0, i) }, h, opts).call, c));
  let kept = 0;
  for (let i = 0; i < N; i++) {
    const h = draw(i);
    const d = decide(prefix, h, opts);
    add(all, h, d);
    if (earlier.length && fits(h)) {
      add(mine, h, d);
      kept++;
    }
  }
  // top up the consistent sample (bounded, so a rare auction stays cheap)
  if (earlier.length && kept > 0)
    for (let t = 0; t < N * EXTRA_TRIES && kept < N / 4; t++) {
      const h = draw(t);
      if (!fits(h)) continue;
      add(mine, h, decide(prefix, h, opts));
      kept++;
    }
  const buckets = new Map(all);
  for (const [k, b] of mine) if (b.hands.length >= MIN_CONSISTENT) buckets.set(k, b);
  const out = new Map<string, Shows>();
  for (const [k, b] of buckets) {
    const hs = b.hands.map(hcp).sort((x, y) => x - y);
    const len = {} as Record<Suit, Range>;
    for (const s of SUITS) {
      const ls = b.hands.map((h) => suitLength(h, s)).sort((x, y) => x - y);
      len[s] = [pct(ls, 0.04), pct(ls, 0.96)];
    }
    // most common rule / meaning
    const counts = new Map<string, number>();
    for (const d of b.d) counts.set(d.meaning, (counts.get(d.meaning) ?? 0) + 1);
    const meaning = [...counts.entries()].sort((x, y) => y[1] - x[1])[0][0];
    const rep = b.d.find((d) => d.meaning === meaning)!;
    out.set(k, {
      hcp: [pct(hs, 0.03), pct(hs, 0.97)],
      len,
      forcing: rep.forcing,
      meaning,
      rule: rep.rule,
      n: b.hands.length,
    });
  }
  return out;
}

/** Natural guess for a call the robots never make in this spot. */
function guess(call: Call): Shows {
  const p: Shows = { ...structuredClone(FULL), meaning: 'Off-system call (treated as natural)', n: 0 };
  if (call.type === 'bid' && call.strain !== 'N') p.len[call.strain] = [4, 13];
  if (call.type === 'bid') p.hcp = [6, 37];
  return p;
}

export function showsOf(prefix: Auction, call: Call, opts: BidOptions = {}): Shows {
  const key = (opts.conventions ? [...opts.conventions].sort().join(',') : conventionsKey()) + '|' + prefixKey(prefix);
  let m = showsCache.get(key);
  if (!m) {
    m = sampleAt(prefix, opts);
    showsCache.set(key, m);
  }
  const s = m.get(callKey(call));
  return s && s.n >= 3 ? s : guess(call);
}

function intersect(a: Range, b: Range): Range {
  const lo = Math.max(a[0], b[0]);
  const hi = Math.min(a[1], b[1]);
  // on conflict keep what earlier (usually rule-based, more precise) calls showed
  return lo <= hi ? [lo, hi] : a;
}

/** Everything a seat has shown so far. */
export function picture(a: Auction, seat: Seat, opts: BidOptions = {}): Picture {
  const p: Picture = structuredClone(FULL);
  for (let i = 0; i < a.calls.length; i++) {
    if (seatOfCall(a, i) !== seat) continue;
    const s = showsOf({ dealer: a.dealer, calls: a.calls.slice(0, i) }, a.calls[i], opts);
    p.hcp = intersect(p.hcp, s.hcp);
    for (const su of SUITS) p.len[su] = intersect(p.len[su], s.len[su]);
  }
  return p;
}

// ---------- Helpers ----------

interface CallInfo {
  i: number;
  seat: Seat;
  call: Call;
  shows: Shows;
}

function history(a: Auction, opts: BidOptions): CallInfo[] {
  return a.calls.map((call, i) => ({
    i,
    seat: seatOfCall(a, i),
    call,
    shows: showsOf({ dealer: a.dealer, calls: a.calls.slice(0, i) }, call, opts),
  }));
}

const MAJORS: Suit[] = ['S', 'H'];

/** Best trump fit for my side given my hand and partner's picture. */
function findFit(hand: Hand, p: Picture): Suit | null {
  let best: Suit | null = null;
  let bestScore = -1;
  for (const s of SUITS) {
    const total = suitLength(hand, s) + p.len[s][0];
    if (total < 8) continue;
    const score = total + (MAJORS.includes(s) ? 3 : 0);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

function keyCards(h: Hand, trump: Suit): number {
  return SUITS.filter((s) => hasCard(h, s, 14)).length + (hasCard(h, trump, 13) ? 1 : 0);
}

function decision(call: Call, meaning: string, source: Decision['source'], skill: string, forcing?: Forcing): Decision {
  return { call, meaning, source, skill, forcing };
}

/** Cheapest legal bid in a strain. */
function cheapest(a: Auction, strain: Suit | 'N'): Call | null {
  for (let l = 1; l <= 7; l++) {
    const c = bid(l, strain);
    if (isLegal(a, c)) return c;
  }
  return null;
}

// ---------- RKCB 1430 ----------

function rkcb(a: Auction, hand: Hand, h: CallInfo[], opts: BidOptions): Decision | null {
  const me = nextToCall(a);
  const pard = partnerOf(me);
  const ours = h.filter((c) => sameSide(c.seat, me) && c.call.type === 'bid');
  if (!ours.length) return null;
  const pLast = [...h].reverse().find((c) => c.seat === pard);
  const myLast = [...h].reverse().find((c) => c.seat === me);
  const P = picture(a, pard, opts);
  const realFit = findFit(hand, P);
  const trump = realFit ?? agreedSuit(ours);

  // Responding to partner's 4NT
  if (pLast && pLast.i === h.length - 2 && pLast.call.type === 'bid' && pLast.call.level === 4 && pLast.call.strain === 'N') {
    const before = ours.filter((c) => c.i < pLast.i);
    const prevStrain = before.length ? (before[before.length - 1].call as Extract<Call, { type: 'bid' }>).strain : 'N';
    if (!trump || (prevStrain === 'N' && !realFit)) {
      // quantitative: accept with the top half of what I've shown
      const M = picture(a, me, opts);
      const mid = (M.hcp[0] + Math.min(M.hcp[1], M.hcp[0] + 6)) / 2;
      const acc = hcp(hand) > mid;
      const c = acc ? bid(6, 'N') : PASS;
      if (isLegal(a, c)) return decision(c, acc
          ? 'Accept the quantitative invitation: partner asked you to bid on with the top of your range, and you have it'
          : 'Decline: partner’s invitation needs the top of your range, and you are at the bottom', 'rkcb', 'notrump-responses');
      return null;
    }
    const kc = keyCards(hand, trump);
    const q = hasCard(hand, trump, 12);
    const resp = kc === 1 || kc === 4 ? bid(5, 'C') : kc === 0 || kc === 3 ? bid(5, 'D') : q ? bid(5, 'S') : bid(5, 'H');
    const txt =
      resp.type === 'bid' && resp.strain === 'C'
        ? '1 or 4 key cards'
        : resp.type === 'bid' && resp.strain === 'D'
          ? '0 or 3 key cards'
          : resp.type === 'bid' && resp.strain === 'H'
            ? '2 key cards, no trump queen'
            : '2 key cards plus the trump queen';
    if (isLegal(a, resp)) return decision(resp, `RKCB 1430 response: ${txt} (trumps ${SUIT_SYMBOL[trump]})`, 'rkcb', 'rkcb', 'NF');
  }

  // Asker reads the response
  if (myLast && myLast.call.type === 'bid' && myLast.call.level === 4 && myLast.call.strain === 'N' && pLast && pLast.i > myLast.i && pLast.call.type === 'bid' && pLast.call.level === 5 && trump) {
    const mine = keyCards(hand, trump);
    const s = pLast.call.strain;
    let theirs = s === 'C' ? 1 : s === 'D' ? 0 : 2;
    if (s === 'C' && mine + 4 <= 5 && mine <= 1) theirs = 4;
    if (s === 'D' && mine + 3 <= 5 && mine <= 2) theirs = 3;
    const missing = 5 - mine - theirs;
    const P2 = picture(a, pard, opts);
    const total = hcp(hand) + P2.hcp[0] + 2;
    let c: Call;
    let why: string;
    if (missing >= 2) {
      c = bid(5, trump);
      why = `Missing ${missing} key cards — sign off in 5${SUIT_SYMBOL[trump]}`;
    } else if (missing === 0 && total >= 37) {
      c = bid(7, trump);
      why = 'All key cards and plenty of values — grand slam';
    } else {
      c = bid(6, trump);
      why = missing === 1 ? 'Missing one key card — small slam' : 'All key cards — small slam';
    }
    if (!isLegal(a, c)) c = bid(6, trump);
    if (isLegal(a, c)) return decision(c, why, 'rkcb', 'rkcb', 'SO');
    return decision(PASS, why, 'rkcb', 'rkcb');
  }
  return null;
}

function agreedSuit(ours: CallInfo[]): Suit | null {
  for (let i = ours.length - 1; i >= 0; i--) {
    const c = ours[i].call;
    if (c.type === 'bid' && c.strain !== 'N') return c.strain;
  }
  return null;
}

// ---------- Captain ----------

function captain(a: Auction, hand: Hand, h: CallInfo[], opts: BidOptions): Decision {
  const me = nextToCall(a);
  const pard = partnerOf(me);
  const ours = h.filter((c) => sameSide(c.seat, me));
  const ourBids = ours.filter((c) => c.call.type !== 'pass');
  const pass = (why: string) => decision(PASS, why, 'captain', 'auctions');
  if (!ourBids.length) return pass('Nothing to add: no bid in the system fits this hand here, so pass and leave the auction to the others');

  const P = picture(a, pard, opts);
  const lb = lastBid(a);
  const oppOwns = lb ? !sameSide(lb.seat, me) : false;
  const pLast = [...h].reverse().find((c) => c.seat === pard && c.call.type !== 'pass');
  const pLastIdx = pLast?.i ?? -1;
  const interferedSince = h.some((c) => c.i > pLastIdx && !sameSide(c.seat, me) && c.call.type !== 'pass');
  const pForcing =
    !!pLast &&
    !interferedSince &&
    pLast.i === h.length - 2 &&
    ['F1', 'GF', 'RELAY', 'ASK'].includes(pLast.shows.forcing ?? '');
  const gf = ours.some((c) => c.shows.forcing === 'GF');
  const alreadyInvited = ours.some((c) => c.seat === me && c.shows.forcing === 'INV');
  const usedBlackwood = ours.some((c) => c.call.type === 'bid' && c.call.level === 4 && c.call.strain === 'N');

  const fit = findFit(hand, P);
  const pEst = P.hcp[0] + Math.min(4, (Math.min(P.hcp[1], 30) - P.hcp[0]) / 2);
  let mine = hcp(hand);
  if (fit) mine = suitLength(hand, fit) <= P.len[fit][0] ? supportPoints(hand, fit) : mine + lengthPoints(hand);
  const total = mine + pEst;
  // Partner's range is narrow (e.g. a 12–14 1NT rebid): count on game only when it's there
  // opposite their minimum, and invite when it's there opposite their maximum. After
  // partner's own invitation, accept when their maximum makes game.
  const width = P.hcp[1] - P.hcp[0];
  const limited = width <= 4;
  const pInvited = pLast?.shows.forcing === 'INV' && !interferedSince;
  const atMin = mine + P.hcp[0];
  const atMax = mine + Math.min(P.hcp[1], 30);
  const gameValues = pInvited ? atMax >= 25 : limited ? atMin >= 25 : total >= 25;
  const inviteValues = limited ? atMax >= 25 : total >= 23 && width >= 3;

  const oppSuits = new Set<Suit>();
  for (const c of h) if (!sameSide(c.seat, me) && c.call.type === 'bid' && c.call.strain !== 'N') oppSuits.add(c.call.strain);
  const unstopped = [...oppSuits].filter((s) => !hasStopper(hand, s) && P.len[s][0] < 4);

  const curLevelIdx = lb ? bidIndex(lb.call.level, lb.call.strain) : -1;
  const ourContract = lb && !oppOwns ? lb.call : null;

  // --- choose a target contract ---
  let target: Call | null = null;
  let why = '';
  const gameIn = (s: Suit | 'N'): Call => (s === 'N' ? bid(3, 'N') : s === 'H' || s === 'S' ? bid(4, s) : bid(5, s));

  const lastOurBid = [...ours].reverse().find((c) => c.call.type === 'bid');
  const afterNotrump = lastOurBid?.call.type === 'bid' && lastOurBid.call.strain === 'N';
  if (total >= 33 && !usedBlackwood) {
    // 4NT straight after a notrump bid would be quantitative, so only ask from a suit
    if (fit && !afterNotrump && isLegal(a, bid(4, 'N')) && curLevelIdx < bidIndex(4, 'N')) {
      target = bid(4, 'N');
      why = `RKCB 1430: slam values (≈${Math.round(total)} combined) with a ${SUIT_SYMBOL[fit]} fit`;
    } else {
      target = fit ? bid(6, fit) : bid(6, 'N');
      why = `Slam values: about ${Math.round(total)} points between you, and 33+ makes a small slam`;
    }
  } else if (gameValues || gf) {
    const pSetTrumpCheaply =
      gf && fit && pLast?.call.type === 'bid' && pLast.call.strain === fit && pLast.call.level === 3 && MAJORS.includes(fit);
    if (pSetTrumpCheaply && total >= 31 && !usedBlackwood && isLegal(a, bid(4, 'N'))) {
      target = bid(4, 'N');
      why = 'Partner set trumps below game (slam try) and we have extras: RKCB';
    } else if (gf && fit && MAJORS.includes(fit) && total >= 30 && total < 33 && isLegal(a, bid(3, fit)) && !(ourContract && ourContract.strain === fit)) {
      target = bid(3, fit);
      why = `Sets ${SUIT_SYMBOL[fit]} as trumps below game — slam interest (game is already forced)`;
    } else if (fit && MAJORS.includes(fit)) {
      target = gameIn(fit);
      why = `Game: ${SUIT_SYMBOL[fit]} fit and ≈${limited && !gf ? `${atMin}–${atMax}` : Math.round(total)} combined${gf ? ' — fast arrival (no slam interest)' : ''}`;
    } else if (unstopped.length && fit) {
      target = gameIn(fit);
      why = `Game in the minor: no stopper in ${unstopped.map((s) => SUIT_SYMBOL[s]).join('')}`;
    } else {
      target = bid(3, 'N');
      why = limited && !gf ? `Game in notrump: ≈${atMin}–${atMax} combined, no major fit` : `Game in notrump: ≈${Math.round(total)} combined, no major fit`;
    }
  } else if (inviteValues && !alreadyInvited && !pInvited) {
    if (fit && isLegal(a, bid(3, fit)) && curLevelIdx < bidIndex(3, fit)) {
      target = bid(3, fit);
      why = limited
        ? `Invitational raise: ${SUIT_SYMBOL[fit]} fit, ≈${atMin}–${atMax} combined, game only if partner is maximum`
        : `Invitational raise: ${SUIT_SYMBOL[fit]} fit, ≈${Math.round(total)} combined`;
    } else if (!fit && isLegal(a, bid(2, 'N'))) {
      target = bid(2, 'N');
      why = limited
        ? `Invitational: ≈${atMin}–${atMax} combined, game only if partner is maximum`
        : 'Invitational: about 23–24 combined, no fit';
    }
  }

  if (!target) {
    // part score
    if (fit) {
      target = cheapest(a, fit);
      const trumps = suitLength(hand, fit) + P.len[fit][0];
      const safeLevel = Math.max(2, Math.min(3, trumps - 6));
      if (target && target.type === 'bid' && target.level > safeLevel) target = null;
      if (ourContract && ourContract.strain === fit) target = null;
      why = `Part score in our ${SUIT_SYMBOL[fit]} fit`;
    } else if (ourContract) {
      target = null;
      why = `No game: about ${Math.round(total)} points between you, short of the 25 or so a game needs, so stop in a part score`;
    }
  }

  // --- turn the target into a legal call ---
  if (target && ourContract && callKey(target) === callKey(ourContract)) target = null;
  if (target && ourContract && target.type === 'bid' && ourContract.strain === target.strain && ourContract.level >= target.level) target = null;
  if (target && ourContract && bidIndex(ourContract.level, ourContract.strain) >= bidIndex(3, 'N') && target.type === 'bid' && target.level < 6 && !(target.level === 4 && target.strain === 'N')) {
    // already at game level: only move with a better game in a major fit
    const isBetterGame = fit && MAJORS.includes(fit) && ourContract.strain === 'N' && target.strain === fit;
    if (!isBetterGame) target = null;
  }

  if (target && isLegal(a, target)) return decision(target, why, 'captain', 'auctions', target.type === 'bid' && target.level === 4 && target.strain === 'N' ? 'ASK' : undefined);

  if (oppOwns && lb) {
    // competing over their bid
    if (fit) {
      const trumps = suitLength(hand, fit) + P.len[fit][0];
      const c = cheapest(a, fit);
      if (c && c.type === 'bid' && c.level <= trumps - 6) return decision(c, `Compete: ${trumps} trumps between you, and the Law of Total Tricks says it is safe to bid to the ${trumps - 6}-level (trumps minus 6) — don’t sell out cheaply`, 'captain', 'competitive-responses');
    }
    if (total >= 24 && isLegal(a, DBL) && !h.some((c) => c.i > lb.index && c.call.type === 'double')) {
      return decision(DBL, `Penalty double: about ${Math.round(total)} points between you is most of the deck, so they should go down — no fit of our own to bid on`, 'captain', 'competitive-responses');
    }
    const noRoom = fit
      ? `your ${SUIT_SYMBOL[fit]} fit isn’t long enough to compete at this level`
      : 'no 8-card fit has turned up';
    return pass(
      `Let them play it: about ${Math.round(total)} points between you and ${noRoom}, so bidding on risks going down. Doubling them for penalty needs about 24+ between you`,
    );
  }

  if (pForcing || (gf && ourContract && bidIndex(ourContract.level, ourContract.strain) < bidIndex(3, 'N') && !(fit && ourContract.strain === fit && ourContract.level >= (MAJORS.includes(fit) ? 4 : 5)))) {
    // must bid something
    const prefs: (Call | null)[] = [];
    if (fit) prefs.push(cheapest(a, fit));
    const pFirst = ours.find((c) => c.seat === pard && c.call.type === 'bid' && c.call.strain !== 'N');
    if (pFirst && pFirst.call.type === 'bid' && pFirst.call.strain !== 'N' && suitLength(hand, pFirst.call.strain) >= 3) prefs.push(cheapest(a, pFirst.call.strain));
    const longest = SUITS.reduce((x, y) => (suitLength(hand, y) > suitLength(hand, x) ? y : x));
    if (suitLength(hand, longest) >= 6) prefs.push(cheapest(a, longest));
    const nt = cheapest(a, 'N');
    if (!unstopped.length && nt && nt.type === 'bid' && nt.level <= 3) prefs.push(nt);
    if (pFirst && pFirst.call.type === 'bid' && pFirst.call.strain !== 'N') prefs.push(cheapest(a, pFirst.call.strain));
    prefs.push(cheapest(a, longest));
    for (const c of prefs) if (c && isLegal(a, c) && c.type === 'bid' && c.level <= 5 && !(c.level === 4 && c.strain === 'N')) return decision(
          c,
          gf
            ? 'Game forcing: you are committed to game, so keep describing your hand rather than stopping short'
            : 'Partner’s bid is forcing, so you must bid again: make the most descriptive cheap bid',
          'captain',
          'auctions',
        );
  }
  return pass(why || 'Nothing more to say: partner’s last bid was not forcing and there is no game to aim for, so pass');
}

// ---------- Public API ----------

export function decide(a: Auction, hand: Hand, opts: BidOptions = {}): Decision {
  const n = a.calls.length;
  const is4N = (c: Call | undefined) => !!c && c.type === 'bid' && c.level === 4 && c.strain === 'N';
  // RKCB only matters right after partner's 4NT or when reading the reply to mine
  if (is4N(a.calls[n - 2]) || is4N(a.calls[n - 4])) {
    // a 4NT inside a Gerber sequence is a reply or a sign-off, not Blackwood
    const g = candidateCalls(a, hand, opts)[0];
    if (g?.rule.convention === 'gerber') return { call: g.call, meaning: g.meaning, forcing: g.rule.forcing, rule: g.rule, source: 'rule', skill: g.rule.skill };
    const r = rkcb(a, hand, history(a, opts), opts);
    if (r) return r;
  }
  const c = candidateCalls(a, hand, opts)[0];
  if (c) return { call: c.call, meaning: c.meaning, forcing: c.rule.forcing, rule: c.rule, source: 'rule', skill: c.rule.skill };
  return captain(a, hand, history(a, opts), opts);
}

export interface AuctionStep {
  seat: Seat;
  call: Call;
  decision: Decision;
}

/** Let robots bid every seat (or continue an auction) to completion. */
export function runAuction(
  deal: Record<Seat, Hand>,
  start: Auction,
  opts: BidOptions = {},
  maxCalls = 40,
): { auction: Auction; steps: AuctionStep[] } {
  const a: Auction = { dealer: start.dealer, calls: [...start.calls] };
  const steps: AuctionStep[] = [];
  while (!isComplete(a) && a.calls.length < maxCalls) {
    const seat = nextToCall(a);
    const d = decide(a, deal[seat], opts);
    const call = isLegal(a, d.call) ? d.call : PASS;
    steps.push({ seat, call, decision: d });
    a.calls.push(call);
  }
  while (!isComplete(a)) a.calls.push(PASS);
  return { auction: a, steps };
}
