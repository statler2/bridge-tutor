export interface Skill {
  id: string;
  name: string;
  group: 'Openings' | 'Uncontested' | 'Core system' | 'Notrump' | 'Slam' | 'Competitive' | 'Evaluation' | 'Card play' | 'Conventions';
  blurb: string;
  /** Optional convention this skill belongs to: practised only while it is switched on. */
  convention?: string;
}

export const SKILLS: Skill[] = [
  { id: 'openings', name: 'Opening bids', group: 'Openings', blurb: 'Choosing the right opening, Rule of 20, which minor.' },
  { id: 'notrump-openings', name: '1NT / 2NT openings', group: 'Openings', blurb: '15–17 and 20–21 balanced, 5-card majors in 1NT.' },
  { id: 'weak-twos', name: 'Weak twos', group: 'Openings', blurb: 'Opening requirements and the 2NT feature ask.' },
  { id: 'preempts', name: 'Preempts', group: 'Openings', blurb: 'Three-level openings.' },
  { id: 'strong-2c', name: 'Strong 2♣', group: 'Openings', blurb: '2♦ waiting, positive responses, opener’s rebids.' },
  { id: 'responses-1m', name: 'Responding to 1♣/1♦', group: 'Uncontested', blurb: 'Up the line, bypassing diamonds, notrump ranges.' },
  { id: 'responses-1M', name: 'Responding to 1♥/1♠', group: 'Uncontested', blurb: 'New suits, when to pass.' },
  { id: 'major-raises', name: 'Major-suit raises', group: 'Uncontested', blurb: 'Simple, limit and preemptive raises.' },
  { id: 'forcing-1nt', name: 'Forcing 1NT', group: 'Core system', convention: 'forcing-1nt', blurb: 'Responder’s 1NT and opener’s obligatory rebid.' },
  { id: 'two-over-one', name: '2/1 game force', group: 'Core system', convention: 'two-over-one', blurb: 'When a 2-level response forces to game — and when it doesn’t.' },
  { id: 'two-over-one-rebids', name: 'Rebids after 2/1', group: 'Core system', convention: 'two-over-one', blurb: 'Fast arrival, waiting bids, slow-shows-strength.' },
  { id: 'sayc-two-level', name: 'Two-level responses (SAYC)', group: 'Core system', convention: 'sayc', blurb: '11+ and forcing one round; the non-forcing 1NT.' },
  { id: 'sayc-rebids', name: 'Opener’s rebids (SAYC)', group: 'Core system', convention: 'sayc', blurb: 'Showing minimum, medium or maximum after a two-level or 1NT response.' },
  { id: 'jacoby-2nt', name: 'Jacoby 2NT', group: 'Core system', blurb: 'The game-forcing raise and opener’s replies.' },
  { id: 'splinters', name: 'Splinters', group: 'Core system', blurb: 'Showing shortness with support; re-evaluating opposite.' },
  { id: 'auctions', name: 'Whole auctions', group: 'Core system', blurb: 'Bidding complete deals with a robot partner: placing the contract, forcing auctions, slam.' },
  { id: 'notrump-responses', name: 'Stayman & transfers', group: 'Notrump', blurb: 'Stayman, Jacoby, Texas, super-accepts, quantitative 4NT.' },
  { id: 'rkcb', name: 'RKCB 1430', group: 'Slam', blurb: 'Key-card responses, queen ask, king ask.' },
  { id: 'overcalls', name: 'Overcalls', group: 'Competitive', blurb: 'Simple, weak jump and 1NT overcalls.' },
  { id: 'takeout-doubles', name: 'Takeout doubles', group: 'Competitive', blurb: 'Doubling and advancing.' },
  { id: 'negative-doubles', name: 'Negative doubles', group: 'Competitive', blurb: 'Responder’s double after an overcall.' },
  { id: 'competitive-responses', name: 'Responding in competition', group: 'Competitive', blurb: 'Raises and notrump after interference.' },
  { id: 'dont', name: 'DONT', group: 'Competitive', blurb: 'Interfering over their 1NT, and advancing.' },
  { id: 'hand-evaluation', name: 'Hand evaluation', group: 'Evaluation', blurb: 'HCP, losing-trick count, support points.' },
  { id: 'opening-leads', name: 'Opening leads', group: 'Card play', blurb: 'Choosing the suit and the card against suit and notrump contracts.' },
  { id: 'declarer-technique', name: 'Declarer technique', group: 'Card play', blurb: 'Finesses, entries, ruffing, safety plays, endplays and squeezes.' },
  { id: 'declarer-play', name: 'Playing a hand', group: 'Card play', blurb: 'Whole deals as declarer against robot defenders.' },
  { id: 'nmf', name: 'New minor forcing', group: 'Conventions', convention: 'nmf', blurb: 'Responder’s artificial 2♣/2♦ after opener’s 1NT rebid.' },
  { id: 'fourth-suit', name: 'Fourth suit forcing', group: 'Conventions', convention: 'fourth-suit', blurb: 'Bidding the last suit to create a game force.' },
  { id: 'michaels', name: 'Michaels cue bid', group: 'Conventions', convention: 'michaels', blurb: 'Cue-bidding their suit to show two suits.' },
  { id: 'unusual-2nt', name: 'Unusual 2NT', group: 'Conventions', convention: 'unusual-2nt', blurb: 'A jump to 2NT showing the two lowest unbid suits.' },
  { id: 'lebensohl', name: 'Lebensohl', group: 'Conventions', convention: 'lebensohl', blurb: 'Responding after they overcall your 1NT.' },
  { id: 'support-doubles', name: 'Support doubles', group: 'Conventions', convention: 'support-doubles', blurb: 'Opener’s double showing exactly three-card support.' },
  { id: 'gerber', name: 'Gerber', group: 'Conventions', convention: 'gerber', blurb: '4♣ asking for aces over notrump.' },
  { id: 'inverted-minors', name: 'Inverted minors', group: 'Conventions', convention: 'inverted-minors', blurb: 'Strong single raises and weak jump raises of a minor.' },
  { id: 'drury', name: 'Drury', group: 'Conventions', convention: 'drury', blurb: 'A passed hand’s 2♣ showing a limit raise.' },
  { id: 'cue-raise', name: 'Cue-bid raises', group: 'Conventions', convention: 'cue-raise', blurb: 'Cue-bidding their suit to show a good raise.' },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
