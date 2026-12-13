// The state of a hand being played, derived from the cards played so far.
import { type Card, type Deal, type Seat, type Strain, SEATS, nextSeat, partnerOf, sameCard, sameSide } from '../cards';
import { type PlayPosition, legalCards, trickWinner } from './dds';

export interface Played {
  seat: Seat;
  card: Card;
}

export interface PlayState {
  deal: Deal; // the full original deal
  trump: Strain;
  declarer: Seat;
  /** who leads first (default: declarer's left-hand opponent; puzzle endings may differ) */
  leader?: Seat;
  played: Played[];
}

export interface Trick {
  leader: Seat;
  cards: Played[];
  winner?: Seat;
}

export function startPlay(deal: Deal, trump: Strain, declarer: Seat): PlayState {
  return { deal, trump, declarer, played: [] };
}

export const dummyOf = (st: PlayState) => partnerOf(st.declarer);
export const openingLeader = (st: PlayState) => st.leader ?? nextSeat(st.declarer);

/** Completed tricks plus the current (possibly empty) one. */
export function tricksOf(st: PlayState): { done: Trick[]; current: Trick } {
  const done: Trick[] = [];
  let leader = openingLeader(st);
  let cur: Played[] = [];
  for (const p of st.played) {
    cur.push(p);
    if (cur.length === 4) {
      const winner = trickWinner(
        cur.map((x) => x.card),
        leader,
        st.trump,
      );
      done.push({ leader, cards: cur, winner });
      leader = winner;
      cur = [];
    }
  }
  return { done, current: { leader, cards: cur } };
}

export function remaining(st: PlayState): Deal {
  const out = {} as Deal;
  for (const s of SEATS) out[s] = st.deal[s].filter((c) => !st.played.some((p) => p.seat === s && sameCard(p.card, c)));
  return out;
}

export function toMove(st: PlayState): Seat {
  const { current } = tricksOf(st);
  return nextSeat(current.leader, current.cards.length);
}

export function isOver(st: PlayState): boolean {
  return st.played.length === st.deal.N.length * 4;
}

export function legalFor(st: PlayState): Card[] {
  const { current } = tricksOf(st);
  return legalCards(remaining(st)[toMove(st)], current.cards.map((p) => p.card));
}

export function play(st: PlayState, card: Card): PlayState {
  const seat = toMove(st);
  if (!legalFor(st).some((c) => sameCard(c, card))) throw new Error(`illegal card for ${seat}`);
  return { ...st, played: [...st.played, { seat, card }] };
}

/** Tricks won so far by declarer's side and by the defence. */
export function score(st: PlayState): { declarer: number; defence: number } {
  let d = 0;
  let e = 0;
  for (const t of tricksOf(st).done) {
    if (sameSide(t.winner!, st.declarer)) d++;
    else e++;
  }
  return { declarer: d, defence: e };
}

export function positionOf(st: PlayState): PlayPosition {
  const { current } = tricksOf(st);
  return { hands: remaining(st), trump: st.trump, leader: current.leader, trick: current.cards.map((p) => p.card) };
}

/** Undo back to (and including) the last card played by one of `seats`. */
export function undoTo(st: PlayState, seats: Seat[]): PlayState {
  for (let i = st.played.length - 1; i >= 0; i--) if (seats.includes(st.played[i].seat)) return { ...st, played: st.played.slice(0, i) };
  return st;
}

/** Suits a seat has shown out of (failed to follow). */
export function voidsShown(st: PlayState, seat: Seat): Set<string> {
  const v = new Set<string>();
  for (const t of [...tricksOf(st).done, tricksOf(st).current]) {
    if (!t.cards.length) continue;
    const led = t.cards[0].card.suit;
    for (const p of t.cards) if (p.seat === seat && p.card.suit !== led) v.add(led);
  }
  return v;
}
