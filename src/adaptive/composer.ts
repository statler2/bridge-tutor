// Builds a session: due reviews first, then the weakest skills at ~75% success,
// format slots (whole auction, explain, spot-the-error), and one stretch item.
// Items are *planned* here and built lazily, because robot auctions take a moment.
import { type Item, SCENARIOS, generateCallItem, generateEvalItem, itemFromId, quizItem } from '../content/items';
import { generateAuctionItem, generateExplainItem, generateSpotItem } from '../content/auctions';
import { QUIZ } from '../content/quiz';
import { SKILLS } from '../content/skills';
import { START_RATING, type SkillRating, targetDifficulty } from './rating';
import { type SrsCard, dueCards } from './srs';

export interface Planned {
  /** format label shown while building */
  label: string;
  build: () => Item | null;
}

export interface ComposeInput {
  ratings: Record<string, SkillRating>;
  srs: Record<string, SrsCard>;
  seen: Record<string, number>; // item id -> last seen ms
  size?: number;
  placement?: boolean;
  rng?: () => number;
}

const rating = (ratings: Record<string, SkillRating>, skill: string) => ratings[skill]?.r ?? START_RATING;
const seed = (rng: () => number) => Math.floor(rng() * 1e9);

/** Need score: low rating and little evidence → more likely to be practised. */
function skillWeights(ratings: Record<string, SkillRating>): { id: string; w: number }[] {
  const rs = SKILLS.map((s) => rating(ratings, s.id));
  const avg = rs.reduce((a, b) => a + b, 0) / rs.length;
  return SKILLS.filter((s) => s.id !== 'auctions').map((s) => {
    const r = ratings[s.id];
    const gap = Math.max(0, avg - (r?.r ?? START_RATING)) / 100;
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

/** One quick item for a skill near a target difficulty. */
export function itemForSkill(skill: string, difficulty: number, seen: Record<string, number>, rng: () => number): Item | null {
  const options: { make: () => Item | null; d: number }[] = [];
  for (const q of QUIZ) {
    if (q.skill !== skill) continue;
    const recency = seen[q.id] ? (Date.now() - seen[q.id]) / 86_400_000 : 99;
    if (recency < 3) continue;
    options.push({ make: () => quizItem(q), d: q.difficulty });
  }
  for (const sc of SCENARIOS) {
    if (sc.skill !== skill) continue;
    options.push({ make: () => generateCallItem(sc, seed(rng)), d: sc.difficulty + 50 });
  }
  if (skill === 'hand-evaluation') options.push({ make: () => generateEvalItem(seed(rng)), d: 900 });
  if (!options.length) return null;
  const scored = options.map((o) => ({ ...o, w: 1 / (1 + Math.abs(o.d - difficulty) / 120) }));
  for (let i = 0; i < 4; i++) {
    const item = pickWeighted(scored, rng).make();
    if (item) return item;
  }
  return null;
}

const LABEL: Record<string, string> = {
  auction: 'Dealing a hand to bid…',
  explain: 'Building an auction…',
  spot: 'Building an auction…',
};

export function composeSession(input: ComposeInput): Planned[] {
  const rng = input.rng ?? Math.random;
  const size = input.size ?? 8;
  const plan: Planned[] = [];
  const quick = (make: () => Item | null): Planned => ({ label: '', build: make });

  if (input.placement) {
    const order = [...SKILLS].filter((s) => s.id !== 'auctions').sort(() => rng() - 0.5);
    // skills without quick items (e.g. preempts) fall through to the next skill in the shuffle
    let k = 0;
    for (let n = 0; n < size - 2; n++)
      plan.push(
        quick(() => {
          while (k < order.length) {
            const it = itemForSkill(order[k++].id, 1100, input.seen, rng);
            if (it) return it;
          }
          return itemForSkill('openings', 1100, input.seen, rng);
        }),
      );
    plan.splice(4, 0, { label: LABEL.explain, build: () => generateExplainItem(seed(rng)) });
    plan.push({ label: LABEL.auction, build: () => generateAuctionItem(seed(rng), 'game') });
    return plan;
  }

  // 1. up to two due reviews
  for (const card of dueCards(input.srs).slice(0, 2)) {
    const heavy = /^(auc-|exp:|spot:)/.test(card.id);
    plan.push({ label: heavy ? LABEL.auction : '', build: () => itemFromId(card.id) });
  }

  // 2. format slots
  const formats: Planned[] = [
    { label: LABEL.auction, build: () => generateAuctionItem(seed(rng)) },
    rng() < 0.5
      ? { label: LABEL.explain, build: () => generateExplainItem(seed(rng)) }
      : { label: LABEL.spot, build: () => generateSpotItem(seed(rng)) },
  ];

  // 3. skill-targeted quick items; the last one is a stretch
  const weights = skillWeights(input.ratings);
  const quickCount = Math.max(1, size - plan.length - formats.length);
  for (let i = 0; i < quickCount; i++) {
    const s = pickWeighted(weights, rng);
    const stretch = i === quickCount - 1;
    const d = targetDifficulty(rating(input.ratings, s.id), stretch ? 0.55 : 0.75);
    plan.push(quick(() => itemForSkill(s.id, d, input.seen, rng)));
  }
  // interleave the format slots so they don't bunch up
  plan.splice(Math.min(plan.length, 3), 0, formats[1]);
  plan.push(formats[0]);
  return plan.slice(0, Math.max(size, plan.length));
}
