// Textbook opening leads: which suit, then which card. Used by the robot defenders for
// their opening lead, and to explain the "standard" lead in opening-lead problems.
import { type Card, type Hand, type Seat, type Suit, SUITS, cardLabel, partnerOf, suitCards } from '../cards';
import type { Auction, Contract } from '../auction';
import { picture } from '../robot';

export interface LeadChoice {
  card: Card;
  reason: string;
  /** suits in preference order, best first */
  suitOrder: Suit[];
}

const isHonour = (r: number) => r >= 11;

/** The card to lead from a suit, with the name of the rule. */
export function cardFromSuit(cards: Card[], notrump: boolean, partnersSuit: boolean): { card: Card; rule: string } {
  const c = [...cards].sort((a, b) => b.rank - a.rank);
  const r = c.map((x) => x.rank);
  if (c.length === 1) return { card: c[0], rule: 'singleton' };
  if (c.length === 2) return { card: c[0], rule: 'top of a doubleton' };
  // sequences headed by an honour
  const touching = (i: number) => r[i] - r[i + 1] === 1;
  const seq3 = isHonour(r[0]) && touching(0) && touching(1);
  const broken = isHonour(r[0]) && touching(0) && r[1] - r[2] === 2; // KQT, QJ9
  const interior = isHonour(r[1]) && r[0] - r[1] >= 2 && touching(1) && r[1] - r[2] <= 2 && r[0] >= 13; // AJT, KJT
  if (!notrump && r[0] === 14 && r[1] === 13) return { card: c[0], rule: 'ace from ace-king' };
  if (seq3 || broken) return { card: c[0], rule: 'top of a sequence' };
  if (notrump && interior && r[1] >= 11) return { card: c[1], rule: 'top of an interior sequence' };
  if (!notrump && isHonour(r[0]) && touching(0) && r[0] <= 13) return { card: c[0], rule: 'top of touching honours' };
  const honour = r.some((x) => x >= 11);
  if (c.length === 3) {
    if (honour) return { card: c[2], rule: partnersSuit ? 'low from three to an honour in partner’s suit' : 'low from three to an honour' };
    return { card: c[0], rule: 'top of nothing' };
  }
  if (!honour && !notrump) return { card: c[0], rule: 'top of nothing' };
  return { card: c[3], rule: 'fourth highest' };
}

function bidSuits(auction: Auction | null, seat: Seat): Set<Suit> {
  const out = new Set<Suit>();
  if (!auction) return out;
  const p = picture(auction, seat);
  for (const s of SUITS) if (p.len[s][0] >= 4) out.add(s);
  return out;
}

/** Textbook lead for `leader` against `contract` (declarer = contract.declarer). */
export function standardLead(hand: Hand, contract: Contract, auction: Auction | null, leader: Seat): LeadChoice {
  const nt = contract.strain === 'N';
  const trump = nt ? null : (contract.strain as Suit);
  const partner = bidSuits(auction, partnerOf(leader));
  const theirs = new Set([...bidSuits(auction, contract.declarer), ...bidSuits(auction, partnerOf(contract.declarer))]);
  const myTrumps = trump ? suitCards(hand, trump).length : 0;
  const scored = SUITS.filter((s) => suitCards(hand, s).length > 0).map((s) => {
    const cards = suitCards(hand, s);
    const r = cards.map((c) => c.rank);
    const len = cards.length;
    const has = (x: number) => r.includes(x);
    let sc = 0;
    const why: string[] = [];
    if (partner.has(s) && s !== trump) {
      sc += 45;
      why.push('partner bid it');
    }
    if (theirs.has(s) && s !== trump) {
      sc -= 30;
      why.push('the opponents bid it');
    }
    const seq = r.length >= 2 && isHonour(r[0]) && r[0] - r[1] === 1;
    const seq3 = seq && r.length >= 3 && (r[1] - r[2] === 1 || r[1] - r[2] === 2);
    if (nt) {
      sc += (len - 3) * 9;
      if (seq3) sc += 20;
      if (len <= 3 && !partner.has(s)) sc -= 12;
      if (len >= 4) why.push('your longest suit');
      if (seq3) why.push('a strong sequence');
    } else if (s === trump) {
      sc -= 15;
      if (len <= 1) sc -= 10;
    } else {
      if (has(14) && has(13)) {
        sc += 35;
        why.push('ace-king');
      } else if (seq) {
        sc += 25;
        why.push('touching honours');
      } else if (has(14)) {
        sc -= 30; // don't underlead an ace
      } else if (has(13) && len >= 2) sc -= 10;
      else if (has(12) && len >= 2) sc -= 5;
      if (len === 1 && myTrumps >= 1 && myTrumps <= 3) {
        sc += 22;
        why.push('a singleton, hoping for a ruff');
      }
      if (len === 2 && !isHonour(r[0])) sc += 4;
      if (len >= 3 && r.every((x) => x <= 9)) sc += 6;
    }
    return { s, sc, why };
  });
  scored.sort((a, b) => b.sc - a.sc || SUITS.indexOf(a.s) - SUITS.indexOf(b.s));
  const best = scored[0];
  const { card, rule } = cardFromSuit(suitCards(hand, best.s), nt, partner.has(best.s));
  const reason = `${cardLabel(card)}: ${rule}${best.why.length ? ` — ${best.why.join(', ')}` : ''}.`;
  return { card, reason, suitOrder: scored.map((x) => x.s) };
}
