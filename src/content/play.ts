// Card-play items: opening leads, declarer puzzles and whole hands against robot defenders.
// Lead and whole-hand items need the double-dummy solver, so in the app they are built in
// the play worker (engine/play/tasks.ts); they are plain data so they can cross over.
import { type Card, type Deal, type Seat, type Strain, hcp, parseDeal, rankChar } from '../engine/cards';
import { type Auction, type Contract, finalContract, parseCalls } from '../engine/auction';
import { generateDeal, seededRng } from '../engine/dealer';
import { runAuction } from '../engine/robot';
import { ddAnalyse, ddContractTricks } from '../engine/play/dds';
import { standardLead } from '../engine/play/leads';
import { type Played } from '../engine/play/game';
import { PUZZLES } from './puzzles';

export interface LeadItem {
  kind: 'lead';
  id: string;
  skill: string;
  difficulty: number;
  deal: Deal;
  auction: Auction;
  contract: Contract;
  /** the textbook lead and why */
  standard: { card: Card; reason: string };
  /** defensive tricks after each possible lead (double dummy) */
  results: { card: Card; defence: number }[];
  /** defensive tricks needed to beat the contract */
  setting: number;
}

export interface PlayItem {
  kind: 'play';
  id: string;
  skill: string;
  difficulty: number;
  mode: 'puzzle' | 'hand';
  deal: Deal;
  trump: Strain;
  declarer: Seat;
  /** who leads to the first trick */
  leader: Seat;
  /** contract text for display */
  contractText: string;
  contract: Contract | null;
  auction: Auction | null;
  /** cards already played when the problem starts (e.g. the opening lead) */
  start: Played[];
  /** declarer's side must take this many of the tricks from the start position */
  target: number;
  /** most tricks double dummy from the start position */
  ddTricks: number;
  title?: string;
  intro?: string;
  hint?: string;
  solution?: string;
}

// ---------- Opening leads ----------

/** South on lead: East declares after a robot auction. */
export function generateLeadItem(seed: number): LeadItem | null {
  const rng = seededRng(seed);
  for (let attempt = 0; attempt < 12; attempt++) {
    const deal = generateDeal(
      { deal: (d) => hcp(d.E) + hcp(d.W) >= 23 && hcp(d.E) + hcp(d.W) <= 31 && hcp(d.S) >= 5 },
      { rng, maxTries: 20000 },
    );
    if (!deal) continue;
    const dealer: Seat = rng() < 0.5 ? 'E' : 'W';
    const { auction } = runAuction(deal, { dealer, calls: [] });
    const contract = finalContract(auction);
    if (!contract || contract.declarer !== 'E' || contract.level + 6 > 12) continue;
    if (contract.level < 2 && contract.strain !== 'N') continue;
    const results = ddAnalyse({ hands: deal, trump: contract.strain, leader: 'S', trick: [] }).map((v) => ({ card: v.card, defence: v.ns }));
    const best = Math.max(...results.map((r) => r.defence));
    const std = standardLead(deal.S, contract, auction, 'S');
    const stdResult = results.find((r) => r.card.suit === std.card.suit && r.card.rank === std.card.rank)!;
    // a fair problem: the textbook lead is (one of) the best, and leading another suit can cost
    if (stdResult.defence < best) continue;
    const worse = results.some((r) => r.card.suit !== std.card.suit && r.defence < best);
    if (!worse) continue;
    const setting = 13 - (contract.level + 6) + 1;
    return {
      kind: 'lead',
      id: `lead:${seed}`,
      skill: 'opening-leads',
      difficulty: 1000 + (contract.strain === 'N' ? 50 : 0) + (results.filter((r) => r.defence === best).length <= 2 ? 100 : 0),
      deal,
      auction,
      contract,
      standard: { card: std.card, reason: std.reason },
      results,
      setting,
    };
  }
  return null;
}

// ---------- Whole hands ----------

/** South declares a robot-bid contract; robots defend. */
export function generateHandItem(seed: number): PlayItem | null {
  const rng = seededRng(seed);
  for (let attempt = 0; attempt < 12; attempt++) {
    const deal = generateDeal({ deal: (d) => hcp(d.N) + hcp(d.S) >= 22 && hcp(d.S) >= hcp(d.N) }, { rng, maxTries: 20000 });
    if (!deal) continue;
    const dealer: Seat = rng() < 0.5 ? 'S' : 'N';
    const { auction } = runAuction(deal, { dealer, calls: [] });
    const contract = finalContract(auction);
    if (!contract || contract.declarer !== 'S') continue;
    const need = contract.level + 6;
    const dd = ddContractTricks(deal, contract.strain, 'S');
    // makeable, but not with tricks to spare
    if (dd < need || dd > need + 1) continue;
    const label = `${contract.level}${{ S: '♠', H: '♥', D: '♦', C: '♣', N: 'NT' }[contract.strain]}${contract.doubled ? 'X' : ''}`;
    return {
      kind: 'play',
      id: `hand:${seed}`,
      skill: 'declarer-play',
      difficulty: 1100 + (contract.level >= 4 ? 50 : 0) + (contract.level >= 6 ? 100 : 0),
      mode: 'hand',
      deal,
      trump: contract.strain,
      declarer: 'S',
      leader: 'W',
      contractText: label,
      contract,
      auction,
      start: [],
      target: need,
      ddTricks: dd,
    };
  }
  return null;
}

// ---------- Puzzles ----------

export function puzzleItem(id: string): PlayItem | null {
  const p = PUZZLES.find((x) => x.id === id);
  if (!p) return null;
  const deal = parseDeal(p.deal);
  const start: Played[] = [];
  const leader: Seat = p.leader ?? 'W';
  if (p.lead) {
    const card = deal[leader].find((c) => c.suit + rankChar(c.rank) === p.lead);
    if (!card) throw new Error(`puzzle ${p.id}: lead ${p.lead} not in ${leader}'s hand`);
    start.push({ seat: leader, card });
  }
  const tricks = deal.N.length;
  return {
    kind: 'play',
    id: `pz:${p.id}`,
    skill: 'declarer-technique',
    difficulty: p.difficulty,
    mode: 'puzzle',
    deal,
    trump: p.trump,
    declarer: 'S',
    leader,
    contractText: p.contract,
    contract: null,
    auction: p.auction ? { dealer: p.dealer ?? 'S', calls: parseCalls(p.auction) } : null,
    start,
    target: p.need,
    ddTricks: p.need,
    title: p.title,
    intro: p.intro + (tricks < 13 ? ` (${tricks}-card ending.)` : ''),
    hint: p.hint,
    solution: p.solution,
  };
}

export function isPlayHeavy(id: string): boolean {
  return /^(lead|hand):/.test(id);
}

