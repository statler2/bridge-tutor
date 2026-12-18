// The bidding system is data: a list of rules. Each rule says "in this auction
// context, with a hand like this, make this call — and here is what it means".
// The same rules drive the robots, grade the user, and explain calls.
import type { Hand, Seat, Suit } from '../cards';
import type { Call } from '../auction';

export type Forcing = 'GF' | 'F1' | 'INV' | 'NF' | 'SO' | 'RELAY' | 'ASK';

export const FORCING_LABEL: Record<Forcing, string> = {
  GF: 'game forcing',
  F1: 'forcing one round',
  INV: 'invitational',
  NF: 'non-forcing',
  SO: 'sign-off',
  RELAY: 'relay (partner must complete)',
  ASK: 'asking bid',
};

/** Variables bound while matching a context pattern, e.g. M -> 'S'. */
export type Bindings = Record<string, Suit>;

export interface RuleCtx {
  b: Bindings;
  seat: Seat;
  /** This seat passed before anyone opened (a "passed hand"). */
  passed?: boolean;
  /** Partner passed before anyone opened. */
  partnerPassed?: boolean;
  /** The context key being matched, e.g. "T:1C 2H P" (for `when` checks on levels). */
  key?: string;
}

export interface Rule {
  id: string;
  /** Convention tag — rules for disabled conventions are skipped. 'core' is always on. */
  convention: string;
  /**
   * Natural meaning that an optional convention replaces: the rule is skipped while that
   * convention is on (e.g. limit minor raises are off when inverted minors are on).
   */
  off?: string;
  /** Skill id used by the adaptive engine. */
  skill: string;
  /**
   * Auction patterns (any may match). Format: "W:" (we opened) / "T:" (they opened) /
   * "-" (no bid yet; leading passes ignored) followed by space-separated tokens.
   * Tokens: P, X, XX, 1C, 2N … ; suit variables: M (major), m (minor), x (any suit),
   * O (other major vs M), and Y/Z (any suit, must differ from earlier bound vars);
   * "*" = any single call. "-" key matches an empty auction.
   */
  after: string[];
  /** Auction condition beyond the pattern (e.g. "partner is a passed hand"); checked before the hand. */
  when?: (ctx: RuleCtx) => boolean;
  /** Hand requirement. */
  hand: (h: Hand, ctx: RuleCtx) => boolean;
  /** Call to make (may depend on bindings or hand). */
  call: (h: Hand, ctx: RuleCtx) => Call;
  /** Human-readable meaning, may use {M} etc. */
  meaning: string;
  /**
   * The catch for this bid, shown in "Read more" when a general principle could mislead
   * (e.g. "fast arrival shows a minimum", but 3NT after a 2/1 shows 18–19). May use {M} etc.
   */
  nuance?: string;
  forcing?: Forcing;
  /** Higher wins when several rules match. */
  priority: number;
}
