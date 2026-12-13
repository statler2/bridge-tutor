// Constrained deal generator: rejection sampling with seeded RNG.
import { type Card, type Deal, type Hand, type Seat, SEATS, fullDeck, sortHand } from './cards';

export type Rng = () => number;

/** mulberry32 — small, fast, seedable. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function randomDeal(rng: Rng = Math.random): Deal {
  const d = shuffle(fullDeck(), rng);
  return {
    N: sortHand(d.slice(0, 13)),
    E: sortHand(d.slice(13, 26)),
    S: sortHand(d.slice(26, 39)),
    W: sortHand(d.slice(39, 52)),
  };
}

export type HandPredicate = (h: Hand) => boolean;
export type DealConstraints = Partial<Record<Seat, HandPredicate>> & { deal?: (d: Deal) => boolean };

/**
 * Generate a deal satisfying the constraints. Fixed hands are kept as-is and the
 * remaining cards are shuffled among the other seats.
 */
export function generateDeal(
  constraints: DealConstraints,
  opts: { rng?: Rng; fixed?: Partial<Record<Seat, Hand>>; maxTries?: number } = {},
): Deal | null {
  const rng = opts.rng ?? Math.random;
  const fixed = opts.fixed ?? {};
  const used = new Set<string>();
  for (const h of Object.values(fixed)) for (const c of h!) used.add(c.suit + c.rank);
  const pool: Card[] = fullDeck().filter((c) => !used.has(c.suit + c.rank));
  const free = SEATS.filter((s) => !fixed[s]);
  const max = opts.maxTries ?? 200000;
  for (let t = 0; t < max; t++) {
    const p = shuffle(pool, rng);
    const deal = { ...fixed } as Deal;
    free.forEach((s, i) => (deal[s] = sortHand(p.slice(i * 13, i * 13 + 13))));
    let ok = true;
    for (const s of SEATS) {
      const pred = constraints[s];
      if (pred && !pred(deal[s])) {
        ok = false;
        break;
      }
    }
    if (ok && constraints.deal && !constraints.deal(deal)) ok = false;
    if (ok) return deal;
  }
  return null;
}
