// Builds a session: due reviews first, then the weakest skills at ~75% success,
// format slots (whole auction, explain, spot-the-error), and one stretch item.
// Items are *planned* here and built lazily, because robot auctions take a moment.
import { type Item, SCENARIOS, generateCallItem, generateEvalItem, itemFromId, quizItem } from '../content/items';
import { generateAuctionItem, generateExplainItem, generateSpotItem } from '../content/auctions';
import { QUIZ } from '../content/quiz';
import { PUZZLES } from '../content/puzzles';
import { isPlayHeavy, puzzleItem } from '../content/play';
import { run } from '../engine/play/client';
import { activeConventions } from '../engine/bidder';
import { type ConvStatus, OPTIONAL_INFO, PROBE_SIZE, type SelfRating } from '../content/conventions';
import { SKILLS } from '../content/skills';
import { START_RATING, type SkillRating, targetDifficulty } from './rating';
import { type SrsCard, dueCards } from './srs';

export interface Planned {
  /** format label shown while building */
  label: string;
  build: () => Item | null | Promise<Item | null>;
  /** built off the main thread, so it can be started early (while the previous item is shown) */
  background?: boolean;
  /** told whether the user got it right (the adaptive placement test steers by this) */
  onResult?: (correct: boolean) => void;
}

/**
 * Placement staircase: each quick question is pitched at the current estimate, which moves
 * up after a right answer and down after a wrong one, in shrinking steps.
 */
export function placementEstimate(start = START_RATING) {
  const est = { d: start, step: 180 };
  return {
    get difficulty() {
      return est.d;
    },
    record(correct: boolean) {
      est.d += correct ? est.step : -est.step;
      est.step = Math.max(50, Math.round(est.step * 0.75));
    },
  };
}

/** Card-play skills built by the play worker rather than as quick items. */
const HEAVY_SKILLS = new Set(['auctions', 'opening-leads', 'declarer-play']);

/** Build a lead or whole-hand item in the play worker. */
const buildHeavy = (id: string) => run('buildItem', id) as Promise<Item | null>;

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

/** Skills in play: optional-convention skills only while that convention is on. */
export function liveSkills(): typeof SKILLS {
  const on = new Set(activeConventions());
  return SKILLS.filter((s) => !s.convention || on.has(s.convention));
}

/** Need score: low rating and little evidence → more likely to be practised. */
function skillWeights(ratings: Record<string, SkillRating>): { id: string; w: number }[] {
  const skills = liveSkills();
  const rs = skills.map((s) => rating(ratings, s.id));
  const avg = rs.reduce((a, b) => a + b, 0) / rs.length;
  return skills.filter((s) => !HEAVY_SKILLS.has(s.id)).map((s) => {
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

/** Days a written question or puzzle rests after you've answered it, if there are others to ask. */
export const REST_DAYS = 21;

/** Marks a pick in a session's own `seen` copy: never asked again in that session. */
const IN_SESSION = Number.MAX_SAFE_INTEGER;

const ageDays = (seen: Record<string, number>, id: string) => (seen[id] ? (Date.now() - seen[id]) / 86_400_000 : Infinity);

/**
 * One quick item for a skill near a target difficulty. Written questions and puzzles
 * answered in the last REST_DAYS are left out while anything else is available; ones you
 * have never seen are preferred. Pass the session's own `seen` copy: the pick is marked in
 * it, so the same question (or the same deal type) isn't asked twice in one session.
 */
export function itemForSkill(skill: string, difficulty: number, seen: Record<string, number>, rng: () => number): Item | null {
  type Option = { key: string; make: () => Item | null; d: number; fresh: number };
  const options: Option[] = [];
  const rested: Option[] = [];
  const add = (o: Omit<Option, 'fresh'>, rest = true) => {
    if (seen[o.key] === IN_SESSION) return;
    const age = ageDays(seen, o.key);
    const opt = { ...o, fresh: age === Infinity ? 2 : 1 };
    if (rest && age < REST_DAYS) rested.push({ ...opt, d: -age }); // d reused as "oldest first" below
    else options.push(opt);
  };
  for (const q of QUIZ) if (q.skill === skill) add({ key: q.id, make: () => quizItem(q), d: q.difficulty });
  const on = new Set(activeConventions());
  for (const sc of SCENARIOS) {
    if (sc.skill !== skill) continue;
    if (sc.convention && !on.has(sc.convention)) continue;
    // a fresh deal every time, but don't repeat the same question type within a session
    add({ key: `sc:${sc.id}`, make: () => generateCallItem(sc, seed(rng)), d: sc.difficulty + 50 }, false);
  }
  if (skill === 'hand-evaluation') add({ key: 'sc:eval', make: () => generateEvalItem(seed(rng)), d: 900 }, false);
  if (skill === 'declarer-technique')
    for (const p of PUZZLES) add({ key: `pz:${p.id}`, make: () => puzzleItem(p.id), d: p.difficulty });
  const mark = (o: Option) => {
    const item = o.make();
    if (item) seen[o.key] = IN_SESSION;
    return item;
  };
  if (!options.length) {
    // everything was answered recently (in an earlier session): ask the one answered longest ago
    const oldest = rested.sort((a, b) => a.d - b.d)[0];
    return oldest ? mark(oldest) : null;
  }
  const scored = options.map((o) => ({ ...o, w: o.fresh / (1 + Math.abs(o.d - difficulty) / 120) }));
  for (let i = 0; i < 4; i++) {
    const item = mark(pickWeighted(scored, rng));
    if (item) return item;
  }
  return null;
}

const LABEL: Record<string, string> = {
  auction: 'Dealing a hand to bid…',
  explain: 'Building an auction…',
  spot: 'Building an auction…',
  lead: 'Dealing an opening-lead problem…',
  hand: 'Dealing a hand to play…',
};

/** One card-play slot: an opening lead, a declarer puzzle or a whole hand. */
function cardPlaySlot(input: ComposeInput, rng: () => number): Planned {
  const w = (id: string) => 0.5 + Math.max(0, START_RATING + 100 - rating(input.ratings, id)) / 200 + 1 / Math.sqrt((input.ratings[id]?.n ?? 0) + 1);
  const pick = pickWeighted(
    [
      { k: 'lead', w: w('opening-leads') },
      { k: 'puzzle', w: w('declarer-technique') },
      { k: 'hand', w: w('declarer-play') },
    ],
    rng,
  ).k;
  if (pick === 'puzzle') {
    const d = targetDifficulty(rating(input.ratings, 'declarer-technique'), 0.75);
    return { label: '', build: () => itemForSkill('declarer-technique', d, input.seen, rng) };
  }
  const id = `${pick}:${seed(rng)}`;
  return { label: LABEL[pick], build: () => buildHeavy(id), background: true };
}

export function composeSession(input: ComposeInput): Planned[] {
  const rng = input.rng ?? Math.random;
  // this session's own record of what it has asked, so nothing comes up twice
  input = { ...input, seen: { ...input.seen } };
  const size = input.size ?? 8;
  const plan: Planned[] = [];
  const quick = (make: () => Item | null): Planned => ({ label: '', build: make });

  if (input.placement) {
    const est = placementEstimate();
    const order = liveSkills()
      .filter((s) => s.id !== 'auctions')
      .sort(() => rng() - 0.5);
    // skills without quick items (e.g. preempts) fall through to the next skill in the shuffle
    let k = 0;
    for (let n = 0; n < size - 3; n++)
      plan.push({
        label: '',
        build: () => {
          while (k < order.length) {
            const it = itemForSkill(order[k++].id, est.difficulty, input.seen, rng);
            if (it) return it;
          }
          return itemForSkill('openings', est.difficulty, input.seen, rng);
        },
        onResult: (ok) => est.record(ok),
      });
    plan.splice(4, 0, { label: LABEL.explain, build: () => generateExplainItem(seed(rng)), onResult: (ok) => est.record(ok) });
    plan.push({ label: LABEL.auction, build: () => generateAuctionItem(seed(rng), 'game') });
    const leadId = `lead:${seed(rng)}`;
    plan.splice(7, 0, { label: LABEL.lead, build: () => buildHeavy(leadId), background: true });
    return plan;
  }

  // 1. up to two due reviews
  for (const card of dueCards(input.srs).slice(0, 2)) {
    if (isPlayHeavy(card.id)) {
      plan.push({ label: card.id.startsWith('lead') ? LABEL.lead : LABEL.hand, build: () => buildHeavy(card.id), background: true });
      continue;
    }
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
  const quickCount = Math.max(1, size - plan.length - formats.length - 1);
  for (let i = 0; i < quickCount; i++) {
    const s = pickWeighted(weights, rng);
    const stretch = i === quickCount - 1;
    plan.push(
      quick(() => {
        // if this skill has nothing left to ask in this session, practise another one
        for (let k = 0, sk = s; k < 6; k++, sk = pickWeighted(weights, rng)) {
          const d = targetDifficulty(rating(input.ratings, sk.id), stretch ? 0.55 : 0.75);
          const it = itemForSkill(sk.id, d, input.seen, rng);
          if (it) return it;
        }
        return null;
      }),
    );
  }
  // interleave the format slots so they don't bunch up
  plan.splice(Math.min(plan.length, 3), 0, formats[1]);
  plan.splice(Math.min(plan.length, 5), 0, cardPlaySlot(input, rng));
  plan.push(formats[0]);
  return plan.slice(0, Math.max(size, plan.length));
}

// ---------- Convention check and lessons ----------

/**
 * Probe questions for the convention check. A "yes" gets the harder questions (confirm
 * they really know it), a "some" the easier ones; a "no" goes straight to the lesson.
 */
export function probePlan(self: Record<string, SelfRating>, seen: Record<string, number> = {}): Planned[] {
  const plan: Planned[] = [];
  for (const c of OPTIONAL_INFO) {
    const r = self[c.id] ?? 'no';
    const n = PROBE_SIZE[r];
    if (!n || !c.skill) continue;
    const qs = QUIZ.filter((q) => q.skill === c.skill).sort((a, b) => a.difficulty - b.difficulty);
    // a "yes" draws from the harder questions, a "some" from the easier ones; within that
    // half, the ones asked longest ago (or never) come first, so a re-check rotates
    const half = Math.max(n + 1, Math.ceil((qs.length * 2) / 3));
    const pool = r === 'yes' ? qs.slice(-half) : qs.slice(0, half);
    const pick = [...pool]
      .sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0))
      .slice(0, n)
      .sort((a, b) => a.difficulty - b.difficulty);
    for (const q of pick) plan.push({ label: '', build: () => quizItem(q) });
  }
  return plan;
}

/**
 * Statuses after the check: conventions not chosen are off; chosen ones whose probe
 * questions were all right are on; the rest (new to you, or a slip) become lessons.
 */
export function probeOutcome(
  self: Record<string, SelfRating>,
  results: { skill: string; correct: boolean }[],
  chosen: readonly string[] = OPTIONAL_INFO.map((c) => c.id),
): Record<string, ConvStatus> {
  const out: Record<string, ConvStatus> = {};
  for (const c of OPTIONAL_INFO) {
    if (!chosen.includes(c.id)) {
      out[c.id] = 'off';
      continue;
    }
    const r = self[c.id] ?? 'no';
    const mine = results.filter((x) => x.skill === c.skill);
    out[c.id] = r !== 'no' && mine.length > 0 && mine.every((x) => x.correct) ? 'on' : 'learn';
  }
  return out;
}

/** A short practice set right after a lesson (the convention must already be on). */
export function lessonPractice(skill: string, seen: Record<string, number>, n = 3, rng: () => number = Math.random): Planned[] {
  seen = { ...seen };
  return Array.from({ length: n }, () => ({ label: '', build: () => itemForSkill(skill, START_RATING, seen, rng) }));
}
