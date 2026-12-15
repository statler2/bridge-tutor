// Rule matcher: given an auction and a hand, find the system's call(s).
import { type Hand, type Seat, type Suit, SUIT_SYMBOL, SUIT_NAME, sameSide } from './cards';
import { type Auction, type Call, PASS, callKey, isLegal, nextToCall, seatOfCall } from './auction';
import type { Bindings, Rule, RuleCtx } from './system/types';
import { ALL_RULES, BASELINE_CONVENTIONS } from './system';
import { seededRng, shuffle } from './dealer';
import { fullDeck, sortHand } from './cards';

/** Build the context key for the next caller, e.g. "W:1S P" */
export function contextKey(a: Auction, seat: Seat = nextToCall(a)): string {
  const first = a.calls.findIndex((c) => c.type !== 'pass');
  if (first < 0) return '-';
  const openerSeat = seatOfCall(a, first);
  const side = sameSide(openerSeat, seat) ? 'W' : 'T';
  return side + ':' + a.calls.slice(first).map(callKey).join(' ');
}

const SUIT_VARS = new Set(['M', 'm', 'x', 'O', 'Y', 'Z']);
const MAJORS: Suit[] = ['H', 'S'];
const MINORS: Suit[] = ['C', 'D'];
const ALLS: Suit[] = ['S', 'H', 'D', 'C'];

function candidates(v: string, b: Bindings): Suit[] {
  switch (v) {
    case 'M':
      return MAJORS;
    case 'm':
      return MINORS;
    case 'O':
      return b.M ? MAJORS.filter((s) => s !== b.M) : MAJORS;
    default:
      return ALLS.filter((s) => !Object.values(b).includes(s));
  }
}

/** Match one pattern against a key; returns all binding sets that work. */
export function matchPattern(pattern: string, key: string): Bindings[] {
  if (pattern === '-' || key === '-') return pattern === key ? [{}] : [];
  const [ps, pRest] = pattern.split(':');
  const [ks, kRest] = key.split(':');
  if (ps !== ks) return [];
  const pt = pRest.trim().split(/\s+/);
  const kt = kRest.trim().split(/\s+/);
  if (pt.length !== kt.length) return [];
  let results: Bindings[] = [{}];
  for (let i = 0; i < pt.length; i++) {
    const p = pt[i];
    const k = kt[i];
    const next: Bindings[] = [];
    for (const b of results) {
      if (p === '*' || p === k) {
        next.push(b);
        continue;
      }
      const m = /^([1-7])(.)$/.exec(p);
      const km = /^([1-7])(.)$/.exec(k);
      if (!m || !km || m[1] !== km[1] || !SUIT_VARS.has(m[2])) continue;
      const v = m[2];
      const s = km[2] as Suit;
      if (s === ('N' as Suit)) continue;
      if (b[v]) {
        if (b[v] === s) next.push(b);
        continue;
      }
      if (candidates(v, b).includes(s)) next.push({ ...b, [v]: s });
    }
    results = next;
    if (!results.length) break;
  }
  return results;
}

export function fillMeaning(text: string, b: Bindings): string {
  return text.replace(/\{(\w)(:name)?\}/g, (_, v: string, name?: string) => {
    const s = b[v];
    if (!s) return v;
    return name ? SUIT_NAME[s] : SUIT_SYMBOL[s];
  });
}

export interface Candidate {
  rule: Rule;
  call: Call;
  ctx: RuleCtx;
  meaning: string;
}

export interface BidOptions {
  conventions?: Set<string>;
}

// The conventions the robots and the grader play. The app syncs this from the user's
// settings (main thread and play worker); tests can pass `opts.conventions` instead.
let active: Set<string> = new Set(BASELINE_CONVENTIONS);
let activeKey = [...active].sort().join(',');

export function setActiveConventions(list: readonly string[]): void {
  active = new Set(list);
  activeKey = [...active].sort().join(',');
}
export const activeConventions = (): string[] => [...active];
/** Changes whenever the active set does (robot inference caches are keyed by it). */
export const conventionsKey = (): string => activeKey;

export function isEnabled(rule: Rule, opts: BidOptions = {}): boolean {
  const set = opts.conventions ?? active;
  if (rule.off && set.has(rule.off)) return false;
  return rule.convention === 'core' || set.has(rule.convention);
}
const enabled = isEnabled;

/** Did `seat` (or its partner) pass before anyone opened the bidding? */
function passedFlags(a: Auction, seat: Seat): { passed: boolean; partnerPassed: boolean } {
  let passed = false;
  let partnerPassed = false;
  for (let i = 0; i < a.calls.length && a.calls[i].type === 'pass'; i++) {
    const s = seatOfCall(a, i);
    if (s === seat) passed = true;
    else if (sameSide(s, seat)) partnerPassed = true;
  }
  return { passed, partnerPassed };
}

const contextCache = new Map<string, { rule: Rule; b: Bindings }[]>();

/** Rules (with bindings) whose auction pattern matches a context key — cached. */
export function rulesForContext(key: string): { rule: Rule; b: Bindings }[] {
  let hit = contextCache.get(key);
  if (!hit) {
    hit = [];
    for (const rule of ALL_RULES) for (const pat of rule.after) for (const b of matchPattern(pat, key)) hit.push({ rule, b });
    hit.sort((x, y) => y.rule.priority - x.rule.priority);
    contextCache.set(key, hit);
  }
  return hit;
}

/** All rules whose context and hand match, best first. */
export function candidateCalls(a: Auction, hand: Hand, opts: BidOptions = {}): Candidate[] {
  const seat = nextToCall(a);
  const key = contextKey(a, seat);
  const out: Candidate[] = [];
  const seen = new Set<string>();
  const flags = { ...passedFlags(a, seat), key };
  for (const { rule, b } of rulesForContext(key)) {
    if (!enabled(rule, opts)) continue;
    const ctx = { b, seat, ...flags };
    if (rule.when && !rule.when(ctx)) continue;
    if (!rule.hand(hand, ctx)) continue;
    const call = rule.call(hand, ctx);
    if (!isLegal(a, call)) continue;
    const k = callKey(call);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ rule, call, ctx, meaning: fillMeaning(rule.meaning, b) });
  }
  return out;
}

export interface BidResult {
  call: Call;
  rule: Rule | null;
  meaning: string;
  /** true when the system has no rule here and we fell back to a heuristic */
  fallback: boolean;
}

export function chooseCall(a: Auction, hand: Hand, opts: BidOptions = {}): BidResult {
  const c = candidateCalls(a, hand, opts)[0];
  if (c) return { call: c.call, rule: c.rule, meaning: c.meaning, fallback: false };
  return { call: PASS, rule: null, meaning: 'No system rule applies — pass.', fallback: true };
}

/**
 * Explain a call that was made: which rules in this context produce it (ignoring the hand).
 * Used for "what does partner's bid show?".
 */
export function explainCall(a: Auction, call: Call, opts: BidOptions = {}): { meaning: string; rule: Rule }[] {
  const key = contextKey(a);
  const out: { meaning: string; rule: Rule }[] = [];
  const target = callKey(call);
  const seat = nextToCall(a);
  const flags = { ...passedFlags(a, seat), key };
  for (const rule of ALL_RULES) {
    if (!enabled(rule, opts)) continue;
    for (const pat of rule.after) {
      for (const b of matchPattern(pat, key)) {
        if (rule.when && !rule.when({ b, seat, ...flags })) continue;
        // Probe the call function with a dummy hand to see what it would bid; rules whose
        // call depends on the hand are tested via their static description.
        let probe: Call | null = null;
        try {
          probe = rule.call([], { b, seat: nextToCall(a) });
        } catch {
          probe = null;
        }
        if (probe && callKey(probe) === target) out.push({ meaning: fillMeaning(rule.meaning, b), rule });
      }
    }
  }
  return out;
}

export interface ContextOption {
  rule: Rule;
  /** The call, when it can be worked out (always, for rules that fit the hand). */
  call: Call | null;
  meaning: string;
  /** Does this hand meet the rule's requirements? */
  fits: boolean;
}

/**
 * Every system option in this spot (enabled rules whose auction pattern matches), with
 * whether the hand qualifies. Used to explain "why this bid and not that one".
 */
export function contextOptions(a: Auction, hand: Hand, opts: BidOptions = {}): ContextOption[] {
  const seat = nextToCall(a);
  const key = contextKey(a, seat);
  const flags = { ...passedFlags(a, seat), key };
  const out: ContextOption[] = [];
  const seen = new Set<string>();
  for (const { rule, b } of rulesForContext(key)) {
    if (!enabled(rule, opts)) continue;
    const ctx = { b, seat, ...flags };
    if (rule.when && !rule.when(ctx)) continue;
    const fits = rule.hand(hand, ctx);
    // the call this rule makes, tried with the user's hand first (so a suit-choosing rule names
    // their suit), then with no hand (fixed calls)
    const tryCall = (h: Hand): Call | null => {
      try {
        const c = rule.call(h, ctx);
        if (!c || (c.type === 'bid' && !c.strain) || !isLegal(a, c)) return null;
        return c;
      } catch {
        return null;
      }
    };
    let call = tryCall(hand) ?? (fits ? null : tryCall([]));
    if (fits && !call) continue;
    // the call depends on the hand: find it from a sample hand that fits the rule
    if (!call) call = sampleCall(a, rule, ctx);
    const meaning = fillMeaning(rule.meaning, b);
    const k = meaning + '|' + (call ? callKey(call) : '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ rule, call, meaning, fits });
  }
  return out;
}

/** The call a rule makes for some (seeded, random) hand that fits it, if one turns up quickly. */
function sampleCall(a: Auction, rule: Rule, ctx: RuleCtx): Call | null {
  const rng = seededRng(7);
  for (let i = 0; i < 400; i++) {
    const h = sortHand(shuffle(fullDeck(), rng).slice(0, 13));
    if (!rule.hand(h, ctx)) continue;
    try {
      const c = rule.call(h, ctx);
      return isLegal(a, c) ? c : null;
    } catch {
      return null;
    }
  }
  return null;
}
