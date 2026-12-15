// Whole-auction, explain-the-auction and spot-the-error items, built from robot auctions.
import { type Deal, type Seat, type Suit, SUIT_SYMBOL, hcp, nextSeat, suitLength } from '../engine/cards';
import { type Auction, type Call, callKey, callLabel, finalContract, isLegal } from '../engine/auction';
import { contextKey, fillMeaning, isEnabled, rulesForContext } from '../engine/bidder';
import { generateDeal, seededRng, shuffle } from '../engine/dealer';
import { fullDeck, sortHand } from '../engine/cards';
import { type AuctionStep, decide, runAuction } from '../engine/robot';
import { ALL_RULES } from '../engine/system';
import type { Forcing } from '../engine/system/types';

export interface AuctionItem {
  kind: 'auction';
  id: string;
  skill: string;
  difficulty: number;
  deal: Deal;
  dealer: Seat;
  /** the robots' auction with the robot sitting South — the "system" auction */
  system: AuctionStep[];
  prompt: string;
}

export interface ExplainItem {
  kind: 'explain';
  id: string;
  skill: string;
  difficulty: number;
  deal: Deal;
  auction: Auction; // up to and including the asked call
  seat: Seat;
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface SpotItem {
  kind: 'spot';
  id: string;
  skill: string;
  difficulty: number;
  deal: Deal;
  auction: Auction;
  errorIndex: number;
  correct: Call;
  correctMeaning: string;
  wrongMeaning: string;
  systemContract: string;
}

// ---------- Deal types ----------

type DealKind = 'game' | 'slam' | 'competitive' | 'partscore';

const ns = (d: Deal) => hcp(d.N) + hcp(d.S);
const majorFit = (d: Deal) => (['S', 'H'] as Suit[]).some((s) => suitLength(d.N, s) + suitLength(d.S, s) >= 8);

const DEAL_KINDS: Record<DealKind, { difficulty: number; prompt: string; test: (d: Deal) => boolean }> = {
  game: {
    difficulty: 1100,
    prompt: 'Bid the hand with your robot partner. Opponents are quiet.',
    test: (d) => ns(d) >= 24 && ns(d) <= 31 && hcp(d.E) <= 9 && hcp(d.W) <= 9,
  },
  slam: {
    difficulty: 1300,
    prompt: 'Big hands — is there a slam? Bid it with your robot partner.',
    test: (d) => ns(d) >= 31 && majorFit(d),
  },
  competitive: {
    difficulty: 1200,
    prompt: 'The opponents will compete. Bid the hand with your robot partner.',
    test: (d) => ns(d) >= 19 && ns(d) <= 27 && (hcp(d.E) >= 11 || hcp(d.W) >= 11),
  },
  partscore: {
    difficulty: 1000,
    prompt: 'A part-score deal. Find the right spot — and stop in time.',
    test: (d) => ns(d) >= 18 && ns(d) <= 23 && Math.max(hcp(d.E), hcp(d.W)) <= 11,
  },
};

const KINDS = Object.keys(DEAL_KINDS) as DealKind[];

function makeDeal(kind: DealKind, seed: number): { deal: Deal; dealer: Seat } | null {
  const rng = seededRng(seed);
  const dealer: Seat = rng() < 0.5 ? 'S' : 'N';
  const deal = generateDeal({ deal: DEAL_KINDS[kind].test }, { rng, maxTries: 20000 });
  return deal ? { deal, dealer } : null;
}

// ---------- Whole auction ----------

export function generateAuctionItem(seed: number, kind?: DealKind): AuctionItem | null {
  const k = kind ?? KINDS[seed % KINDS.length];
  for (let attempt = 0; attempt < 6; attempt++) {
    const s = seed * 7 + attempt;
    const made = makeDeal(k, s);
    if (!made) continue;
    const { steps } = runAuction(made.deal, { dealer: made.dealer, calls: [] });
    const southBids = steps.filter((x) => x.seat === 'S' && x.call.type !== 'pass').length;
    if (southBids < 1 || steps.length < 5) continue;
    return {
      kind: 'auction',
      id: `auc-${k}:${seed}`,
      skill: 'auctions',
      difficulty: DEAL_KINDS[k].difficulty + Math.min(150, (southBids - 1) * 50),
      deal: made.deal,
      dealer: made.dealer,
      system: steps,
      prompt: DEAL_KINDS[k].prompt,
    };
  }
  return null;
}

// ---------- Explain the auction ----------

const FORCING_OPTIONS = ['Forcing to game', 'Forcing for one round', 'Invitational', 'Non-forcing or sign-off'];
function forcingIndex(f?: Forcing): number {
  if (f === 'GF') return 0;
  if (f === 'F1' || f === 'RELAY' || f === 'ASK') return 1;
  if (f === 'INV') return 2;
  return 3;
}

export function roleName(seat: Seat, me: Seat = 'S'): string {
  if (seat === me) return 'your';
  if (seat === nextSeat(me, 2)) return 'partner’s';
  return seat === nextSeat(me) ? 'LHO’s' : 'RHO’s';
}

export function generateExplainItem(seed: number): ExplainItem | null {
  const rng = seededRng(seed);
  for (let attempt = 0; attempt < 8; attempt++) {
    const deal = generateDeal({ deal: (d) => ns(d) >= 20 }, { rng, maxTries: 5000 });
    if (!deal) continue;
    const dealer: Seat = (['N', 'E', 'S', 'W'] as Seat[])[Math.floor(rng() * 4)];
    const { steps } = runAuction(deal, { dealer, calls: [] });
    // candidates: rule-based, non-pass calls not made by South, beyond the opening bid
    const firstBid = steps.findIndex((s) => s.call.type !== 'pass');
    const cands = steps
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => s.seat !== 'S' && s.call.type !== 'pass' && s.decision.source === 'rule' && i > firstBid);
    if (!cands.length) continue;
    const { s, i } = cands[Math.floor(rng() * cands.length)];
    const auction: Auction = { dealer, calls: steps.slice(0, i + 1).map((x) => x.call) };
    const who = roleName(s.seat);
    const label = callLabel(s.call);
    const askForcing = !!s.decision.forcing && rng() < 0.35;
    if (askForcing) {
      return {
        kind: 'explain',
        id: `exp:${seed}`,
        skill: s.decision.skill,
        difficulty: 1150,
        deal,
        auction,
        seat: s.seat,
        question: `Is ${who} ${label} forcing?`,
        options: FORCING_OPTIONS,
        answer: forcingIndex(s.decision.forcing),
        explain: `${capital(who)} ${label}: ${s.decision.meaning}.`,
      };
    }
    // distractors: other meanings available in the same context, then same-skill meanings
    const prefix: Auction = { dealer, calls: auction.calls.slice(0, i) };
    const key = contextKey(prefix, s.seat);
    const right = s.decision.meaning;
    const pool = new Set<string>();
    for (const { rule, b } of rulesForContext(key)) {
      if (!isEnabled(rule)) continue;
      const m = fillMeaning(rule.meaning, b);
      let probe: Call | null = null;
      try {
        probe = rule.call([], { b, seat: s.seat });
      } catch {
        probe = null;
      }
      if (probe && callKey(probe) === callKey(s.call)) continue; // would also describe this call
      if (m !== right && rule.priority > 5) pool.add(m);
    }
    for (const r of shuffle(ALL_RULES, rng)) {
      if (pool.size >= 8) break;
      if (!isEnabled(r)) continue;
      if (r.skill === s.decision.skill && !/[{]/.test(r.meaning) && r.meaning !== right) pool.add(r.meaning);
    }
    const distract = shuffle([...pool], rng).slice(0, 3);
    if (distract.length < 3) continue;
    const options = shuffle([right, ...distract], rng);
    return {
      kind: 'explain',
      id: `exp:${seed}`,
      skill: s.decision.skill,
      difficulty: 1100 + (i > 4 ? 100 : 0),
      deal,
      auction,
      seat: s.seat,
      question: `What does ${who} ${label} show?`,
      options,
      answer: options.indexOf(right),
      explain: `${capital(who)} ${label}: ${right}.`,
    };
  }
  return null;
}

// ---------- Spot the error ----------

export function generateSpotItem(seed: number): SpotItem | null {
  const rng = seededRng(seed);
  for (let attempt = 0; attempt < 10; attempt++) {
    const deal = generateDeal({ deal: (d) => ns(d) >= 22 }, { rng, maxTries: 5000 });
    if (!deal) continue;
    const dealer: Seat = rng() < 0.5 ? 'N' : 'S';
    const { steps } = runAuction(deal, { dealer, calls: [] });
    const nsRuleCalls = steps
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => (s.seat === 'N' || s.seat === 'S') && s.decision.source === 'rule');
    const ordered = shuffle(nsRuleCalls, rng).sort((x, y) => Number(x.s.call.type === 'pass') - Number(y.s.call.type === 'pass'));
    for (const { s, i } of ordered) {
      const prefix: Auction = { dealer, calls: steps.slice(0, i).map((x) => x.call) };
      const hand = deal[s.seat];
      // a near miss: what the system would bid with a slightly different hand
      const others = fullDeck().filter((c) => !hand.some((h) => h.suit === c.suit && h.rank === c.rank));
      const tally = new Map<string, { call: Call; meaning: string; n: number }>();
      for (let t = 0; t < 70; t++) {
        const h2 = [...hand];
        const swaps = 1 + Math.floor(rng() * 3);
        const pool2 = shuffle(others, rng);
        for (let k = 0; k < swaps; k++) h2[Math.floor(rng() * 13)] = pool2[k];
        if (new Set(h2.map((c) => c.suit + c.rank)).size < 13) continue;
        const d = decide(prefix, sortHand(h2));
        if (d.source !== 'rule' || callKey(d.call) === callKey(s.call) || !isLegal(prefix, d.call)) continue;
        const k2 = callKey(d.call);
        const e = tally.get(k2) ?? { call: d.call, meaning: d.meaning, n: 0 };
        e.n++;
        tally.set(k2, e);
      }
      const wrongs = [...tally.values()].filter((w) => w.n >= 2).sort((a, b) => b.n - a.n);
      if (!wrongs.length) continue;
      const w = wrongs[0];
      const cont = runAuction(deal, { dealer, calls: [...prefix.calls, w.call] });
      const sys = finalContract({ dealer, calls: steps.map((x) => x.call) });
      return {
        kind: 'spot',
        id: `spot:${seed}`,
        skill: s.decision.skill,
        difficulty: 1150,
        deal,
        auction: cont.auction,
        errorIndex: i,
        correct: s.call,
        correctMeaning: s.decision.meaning,
        wrongMeaning: w.meaning,
        systemContract: sys ? `${sys.level}${SUIT_SYMBOL[sys.strain]} by ${sys.declarer}` : 'Passed out',
      };
    }
  }
  return null;
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
