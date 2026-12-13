// Minimal spaced repetition for missed items: 1 → 3 → 7 → 16 → 35 days; a miss resets.

export interface SrsCard {
  id: string;
  due: number; // epoch ms
  interval: number; // days
  lapses: number;
}

const DAY = 86_400_000;
const LADDER = [1, 3, 7, 16, 35];

export function scheduleMiss(card: SrsCard | undefined, id: string, now = Date.now()): SrsCard {
  return { id, due: now + LADDER[0] * DAY, interval: LADDER[0], lapses: (card?.lapses ?? 0) + 1 };
}

/** Correct on review: move up the ladder; graduate (null) after the top rung. */
export function scheduleHit(card: SrsCard, now = Date.now()): SrsCard | null {
  const i = LADDER.indexOf(card.interval);
  if (i < 0 || i === LADDER.length - 1) return null;
  const next = LADDER[i + 1];
  return { ...card, due: now + next * DAY, interval: next };
}

export function dueCards(cards: Record<string, SrsCard>, now = Date.now()): SrsCard[] {
  return Object.values(cards)
    .filter((c) => c.due <= now)
    .sort((a, b) => a.due - b.due);
}
