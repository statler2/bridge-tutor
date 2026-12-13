// Builds a session: due reviews first, then the weakest skills at ~75% success,
// one stretch item, and a mix of formats (never the same format twice in a row if avoidable).
import { type Item, SCENARIOS, generateCallItem, generateEvalItem, itemFromId, quizItem } from '../content/items';
import { QUIZ } from '../content/quiz';
import { SKILLS } from '../content/skills';
import { START_RATING, type SkillRating, targetDifficulty } from './rating';
import { type SrsCard, dueCards } from './srs';

export interface ComposeInput {
  ratings: Record<string, SkillRating>;
  srs: Record<string, SrsCard>;
  seen: Record<string, number>; // item id -> last seen ms
  size?: number;
  placement?: boolean;
  rng?: () => number;
}

const rating = (ratings: Record<string, SkillRating>, skill: string) => ratings[skill]?.r ?? START_RATING;

/** Need score: low rating and little evidence → more likely to be practised. */
function skillWeights(ratings: Record<string, SkillRating>): { id: string; w: number }[] {
  const rs = SKILLS.map((s) => rating(ratings, s.id));
  const avg = rs.reduce((a, b) => a + b, 0) / rs.length;
  return SKILLS.map((s) => {
    const r = ratings[s.id];
    const gap = Math.max(0, avg - (r?.r ?? START_RATING)) / 100; // weaker than own average
    const uncertainty = 1 / Math.sqrt((r?.n ?? 0) + 1);
    return { id: s.id, w: 0.4 + gap + uncertainty };
  });
}

function pickWeighted<T extends { w: number }>(arr: T[], rng: () => number): T {
  const total = arr.reduce((t, x) => t + x.w, 0);
  let x = rng() * total;
  for (const a of arr) {
    x -= a.w;
    if (x <= 0) return a;
  }
  return arr[arr.length - 1];
}

/** One item for a skill near a target difficulty. */
export function itemForSkill(
  skill: string,
  difficulty: number,
  seen: Record<string, number>,
  rng: () => number,
): Item | null {
  const options: { make: () => Item | null; d: number }[] = [];
  for (const q of QUIZ) {
    if (q.skill !== skill) continue;
    const recency = seen[q.id] ? (Date.now() - seen[q.id]) / 86_400_000 : 99;
    if (recency < 3) continue;
    options.push({ make: () => quizItem(q), d: q.difficulty });
  }
  for (const sc of SCENARIOS) {
    if (sc.skill !== skill) continue;
    options.push({ make: () => generateCallItem(sc, Math.floor(rng() * 1e9)), d: sc.difficulty + 50 });
  }
  if (skill === 'hand-evaluation') options.push({ make: () => generateEvalItem(Math.floor(rng() * 1e9)), d: 900 });
  if (!options.length) return null;
  // prefer items close to target difficulty, with some randomness
  const scored = options.map((o) => ({ ...o, w: 1 / (1 + Math.abs(o.d - difficulty) / 120) }));
  for (let i = 0; i < 4; i++) {
    const item = pickWeighted(scored, rng).make();
    if (item) return item;
  }
  return null;
}

export function composeSession(input: ComposeInput): Item[] {
  const rng = input.rng ?? Math.random;
  const size = input.size ?? 8;
  const out: Item[] = [];
  const used = new Set<string>();
  const add = (it: Item | null) => {
    if (!it || used.has(it.id)) return false;
    used.add(it.id);
    out.push(it);
    return true;
  };

  if (input.placement) {
    // broad sweep: one item per skill group at intermediate difficulty, adaptive later
    const order = [...SKILLS].sort(() => rng() - 0.5);
    for (const s of order) {
      if (out.length >= size) break;
      add(itemForSkill(s.id, 1100, input.seen, rng));
    }
    return out;
  }

  // 1. up to two due reviews
  for (const card of dueCards(input.srs).slice(0, 2)) add(itemFromId(card.id));

  // 2. weakest/uncertain skills at target difficulty; last slot is a stretch item
  const weights = skillWeights(input.ratings);
  let guard = 0;
  while (out.length < size && guard++ < 60) {
    const s = pickWeighted(weights, rng);
    const stretch = out.length === size - 1;
    const d = targetDifficulty(rating(input.ratings, s.id), stretch ? 0.55 : 0.75);
    const it = itemForSkill(s.id, d, input.seen, rng);
    if (!it) continue;
    const prev = out[out.length - 1];
    if (prev && prev.kind === it.kind && guard < 40 && rng() < 0.6) continue; // vary formats
    add(it);
  }
  return out;
}
