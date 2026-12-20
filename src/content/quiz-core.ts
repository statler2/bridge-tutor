// More concept questions for the core system, added where the pool was thin: skills with
// few or no written questions, and the top of the rating scale (1350+). Each explanation
// gives the general rule and, where it matters, when it doesn't apply.
import type { QuizItem } from './quiz';

export const CORE_QUIZ: QuizItem[] = [
  // ---------- Opening bids ----------
  {
    id: 'q-open-44-minors',
    skill: 'openings',
    difficulty: 900,
    question: 'You are the dealer with ♠K4 ♥A72 ♦KJ85 ♣Q963 (13 HCP). What do you open?',
    options: ['1♣', '1♦', '1NT', 'Pass'],
    answer: 1,
    explain:
      'With no five-card major, open your longer minor; with four cards in each minor, open 1♦. 1NT needs 15–17. The exception is 3-3 in the minors, where you open 1♣.',
  },
  {
    id: 'q-open-33-minors',
    skill: 'openings',
    difficulty: 950,
    question: 'You are the dealer with ♠AQ74 ♥K83 ♦Q72 ♣J94 (12 HCP). What do you open?',
    options: ['1♠', '1♣', '1♦', 'Pass'],
    answer: 1,
    explain:
      'A major opening promises five cards, so four spades is not enough for 1♠. With no five-card major and three cards in each minor, open 1♣. You will show the spades later if partner bids hearts or notrump.',
  },
  {
    id: 'q-open-55-black',
    skill: 'openings',
    difficulty: 1250,
    question: 'You are the dealer with ♠AKJ85 ♥4 ♦72 ♣KQ1063 (13 HCP). What do you open?',
    options: ['1♣', '1♠', '2♣', '1NT'],
    answer: 1,
    explain:
      'With two five-card suits, open the higher-ranking one, then bid the other (and bid it again if you can) to show 5-5. Opening 1♣ with 5-5 leaves you no good way to show the spades. The rule is “longer suit first; with equal length, the higher one”, which is why 4-4 in the minors is an exception (open 1♦).',
  },
  {
    id: 'q-open-third-seat',
    skill: 'openings',
    difficulty: 1300,
    question: 'Partner and the opponent on your right have passed. You hold ♠AQJ84 ♥73 ♦K52 ♣874 (10 HCP). Your call?',
    options: ['Pass', '1♠', '2♠', '1NT'],
    answer: 1,
    explain:
      'In third seat you may open a little light with a good suit: partner has already passed, so there is no game to miss, and 1♠ makes it harder for the opponents and tells partner what to lead. In first or second seat this hand is a pass (Rule of 20 gives 10 + 5 + 3 = 18). 2♠ would be a weak two, which needs six cards.',
  },
  {
    id: 'q-open-rule-15',
    skill: 'openings',
    difficulty: 1450,
    question: 'Three passes to you. You hold ♠4 ♥KQ1053 ♦AJ842 ♣72 (10 HCP). Your call?',
    options: ['1♥', 'Pass', '2♥', '1♦'],
    answer: 1,
    explain:
      'In fourth seat, a pass ends the deal, so open only when you expect to win the partscore battle. The Rule of 15: HCP plus your number of spades should reach 15. Here 10 + 1 = 11, so pass: the opponents probably hold the spades and would outbid you. In first or second seat the same hand opens 1♥ under the Rule of 20 (10 + 5 + 5).',
  },
  // ---------- Notrump openings ----------
  {
    id: 'q-2nt-range',
    skill: 'notrump-openings',
    difficulty: 850,
    question: 'What does a 2NT opening show?',
    options: ['15–17 balanced', '18–19 balanced', '20–21 balanced', 'A weak hand with both minors'],
    answer: 2,
    explain: '2NT is 20–21 balanced. 15–17 opens 1NT, 18–19 opens a suit and jumps to 2NT next time, and 22+ balanced starts with 2♣.',
  },
  {
    id: 'q-nt-18-19',
    skill: 'notrump-openings',
    difficulty: 1050,
    question: 'You are the dealer with ♠KQ4 ♥AJ7 ♦KQ83 ♣K92 (18 HCP, balanced). What do you open?',
    options: ['1NT', '2NT', '1♦', '2♣'],
    answer: 2,
    explain:
      '18–19 balanced is too strong for 1NT and too weak for 2NT, so open a suit (here 1♦) and jump in notrump next time: 1♦ – 1♠ – 2NT shows 18–19. If partner responds 1NT, raise to 3NT.',
  },
  {
    id: 'q-nt-22-24',
    skill: 'notrump-openings',
    difficulty: 1150,
    question: 'You are the dealer with ♠AK4 ♥KQJ ♦AQ73 ♣KJ5 (23 HCP, balanced). What do you open?',
    options: ['2NT', '3NT', '2♣, then 2NT', '1♦'],
    answer: 2,
    explain:
      'Balanced hands above 2NT range start with 2♣. After 2♣ – 2♦, a 2NT rebid shows 22–24, and partner’s Stayman and transfers work as over a 2NT opening. A 3NT opening is not used for a strong balanced hand.',
  },
  {
    id: 'q-nt-singleton',
    skill: 'notrump-openings',
    difficulty: 1300,
    question: 'You are the dealer with ♠A ♥KJ84 ♦KQ73 ♣QJ94 (16 HCP). What do you open?',
    options: ['1NT, since 16 is in range', '1♦: a singleton makes the hand unbalanced', '2NT', '1♥'],
    answer: 1,
    explain:
      '1NT promises a balanced hand: no singleton or void (4-3-3-3, 4-4-3-2 or 5-3-3-2). With 4-4-4-1 open a minor; with a singleton spade, 1♦ leaves an easy 2♣ rebid over 1♠. Some experienced players open 1NT with a singleton ace or king, but it is a deviation, not the book answer. 1♥ would promise five.',
  },
  // ---------- Weak twos ----------
  {
    id: 'q-wt-which',
    skill: 'weak-twos',
    difficulty: 950,
    question: 'First seat, nobody vulnerable. Which hand is a sound 2♠ opening?',
    options: [
      '♠KQJ974 ♥82 ♦743 ♣52 (6 HCP)',
      '♠Q87542 ♥A4 ♦KQ3 ♣5 (11 HCP)',
      '♠KJ8643 ♥Q974 ♦5 ♣82 (6 HCP)',
      '♠AQ1075 ♥K82 ♦63 ♣742 (9 HCP)',
    ],
    answer: 0,
    explain:
      'A weak two wants 5–10 HCP and a good six-card suit, with the strength in the suit. The 11-count is too strong (open 1♠). The hand with four hearts may miss a heart fit, and the last hand has only five spades. Third seat is the exception: there, many players open a weak two on a good five-card suit.',
  },
  {
    id: 'q-wt-raise',
    skill: 'weak-twos',
    difficulty: 1200,
    auction: '2♥ – (Pass) – ?',
    question: 'Nobody vulnerable. You hold ♠8 ♥K942 ♦J8653 ♣Q72 (6 HCP). Your call?',
    options: ['Pass', '3♥', '4♥', '2NT'],
    answer: 2,
    explain:
      'A raise of a weak two is preemptive, not invitational, so you raise as far as your fit allows. You have ten hearts between you, so bid 4♥ to take bidding space from the opponents, who surely have a game or slam of their own. Partner will not play you for strength. Vulnerable, against opponents who are not, be a level more careful.',
  },
  {
    id: 'q-wt-feature-min',
    skill: 'weak-twos',
    difficulty: 1300,
    auction: '2♠ – (Pass) – 2NT – (Pass)',
    question: 'You opened 2♠ with ♠QJ9874 ♥83 ♦K62 ♣74 (6 HCP). Partner asks with 2NT. Your reply?',
    options: ['3♦, showing the king', '3♠', '3NT', '4♠'],
    answer: 1,
    explain:
      'You show a feature (an outside ace or king) only with a maximum. With a minimum, rebid 3♠ and let partner decide. Here 6 HCP is a minimum, so the ♦K stays hidden.',
  },
  // ---------- Preempts ----------
  {
    id: 'q-pre-meaning',
    skill: 'preempts',
    difficulty: 850,
    question: 'What does a 3♣ opening show?',
    options: ['A strong hand with clubs', 'A good seven-card club suit and a weak hand', 'Asks partner for aces', 'Both minors'],
    answer: 1,
    explain:
      'A three-level opening is weak by design: a good seven-card suit and about 5–10 HCP. Its job is to use up the opponents’ bidding space. With an eight-card suit you may open at the four level.',
  },
  {
    id: 'q-pre-hand',
    skill: 'preempts',
    difficulty: 1000,
    question: 'First seat, nobody vulnerable. You hold ♠KQJ8742 ♥5 ♦863 ♣92 (6 HCP). Your call?',
    options: ['1♠', '2♠', '3♠', '4♠'],
    answer: 2,
    explain:
      'A good seven-card suit and a weak hand: open 3♠. It is not enough to open 1♠, and 2♠ shows six cards. With an eighth spade (or a very shapely hand), 4♠ would be right.',
  },
  {
    id: 'q-pre-new-suit',
    skill: 'preempts',
    difficulty: 1100,
    auction: '3♦ – (Pass) – 3♠',
    question: 'Partner opened 3♦ and you bid 3♠. What does 3♠ mean?',
    options: ['A sign-off: partner must pass', 'Forcing for one round: five+ spades, asking partner to raise or bid on', 'A cue bid agreeing diamonds', 'Asks for aces'],
    answer: 1,
    explain:
      'After a preempt, a new suit by responder is forcing for one round. Opener raises with three spades (or a doubleton honour), otherwise rebids the suit or bids notrump with a stopper. A raise of partner’s suit, by contrast, is never forcing.',
  },
  {
    id: 'q-pre-misfit',
    skill: 'preempts',
    difficulty: 1300,
    auction: '3♥ – (Pass) – ?',
    question: 'Nobody vulnerable. You hold ♠AK54 ♥3 ♦AQ72 ♣K864 (16 HCP). Your call?',
    options: ['Pass', '3NT', '4♥', '3♠'],
    answer: 0,
    explain:
      'Opposite a preempt, count tricks, not points. Partner’s hearts will not run in 3NT when you hold a singleton and partner has no side entry, and 4♥ needs more than a singleton. Pass and take the plus score. With a heart fit, or a long running suit of your own, bidding game is right.',
  },
  // ---------- Strong 2♣ ----------
  {
    id: 'q-2c-positive',
    skill: 'strong-2c',
    difficulty: 1050,
    auction: '2♣ – (Pass) – ?',
    question: 'You hold ♠KQJ75 ♥84 ♦A62 ♣973 (10 HCP). Your response?',
    options: ['2♦', '2♠', '3♠', '2NT'],
    answer: 1,
    explain:
      'With 8+ HCP and a good five-card suit, make a positive response in your suit: 2♠. It forces to game and tells partner at once where your values are, which helps slam bidding. With a poor suit or fewer values, bid the waiting 2♦.',
  },
  {
    id: 'q-2c-2nt-raise',
    skill: 'strong-2c',
    difficulty: 1150,
    auction: '2♣ – (Pass) – 2♦ – (Pass) – 2NT – (Pass)',
    question: 'You hold ♠J84 ♥Q63 ♦9752 ♣863 (3 HCP). Partner shows 22–24 balanced. Your call?',
    options: ['Pass', '3♣ (Stayman)', '3NT', '3♦'],
    answer: 2,
    explain:
      '22–24 plus your 3 makes 25–27: enough for game, so bid 3NT. 2NT is the one rebid after 2♣ that you may pass, but only with almost nothing (0–2). With a four-card major you would start with Stayman.',
  },
  // ---------- Responding to 1♣/1♦ ----------
  {
    id: 'q-r1m-44-majors',
    skill: 'responses-1m',
    difficulty: 900,
    auction: '1♣ – (Pass) – ?',
    question: 'You hold ♠KJ84 ♥Q973 ♦85 ♣K42 (9 HCP). Your response?',
    options: ['1♠', '1♥', '1NT', '2♣'],
    answer: 1,
    explain:
      'With four cards in both majors, bid them “up the line”: 1♥ first. If opener has four spades, they bid 1♠ next and the fit is found. With five spades and four hearts, bid the longer suit (1♠) first instead.',
  },
  {
    id: 'q-r1m-weak-major',
    skill: 'responses-1m',
    difficulty: 950,
    auction: '1♦ – (Pass) – ?',
    question: 'You hold ♠KJ74 ♥83 ♦Q6 ♣J9532 (7 HCP). Your response?',
    options: ['1♠', '2♣', '1NT', 'Pass'],
    answer: 0,
    explain:
      'A new suit at the two level needs about 10+ points, so 2♣ is too strong. Show the four-card major at the one level: 1♠ needs only 6. 1NT would deny a four-card major.',
  },
  {
    id: 'q-r1m-strong-diamonds',
    skill: 'responses-1m',
    difficulty: 1250,
    auction: '1♣ – (Pass) – ?',
    question: 'You hold ♠AQ84 ♥72 ♦KJ963 ♣Q4 (12 HCP). Your response?',
    options: ['1♦', '1♠', '2♦', '3NT'],
    answer: 0,
    explain:
      'With a weak hand you skip a diamond suit to show a major, because you may get only one bid. With opening values you will bid again, so bid naturally: longer suit first (1♦), then spades. A jump to 2♦ would be a strong (or, by agreement, weak) jump shift, and 3NT denies a four-card major.',
  },
  // ---------- Responding to 1♥/1♠ ----------
  {
    id: 'q-r1M-pass',
    skill: 'responses-1M',
    difficulty: 850,
    auction: '1♠ – (Pass) – ?',
    question: 'You hold ♠72 ♥Q843 ♦J9652 ♣84 (3 HCP). Your response?',
    options: ['1NT', 'Pass', '2♦', '2♠'],
    answer: 1,
    explain:
      'With 0–5 points, pass: game is very unlikely, and any bid makes partner play you for values. The exception is a fit with shape, such as five trumps and a singleton, where a preemptive raise can pay.',
  },
  {
    id: 'q-r1H-1S',
    skill: 'responses-1M',
    difficulty: 900,
    auction: '1♥ – (Pass) – ?',
    question: 'You hold ♠KJ84 ♥72 ♦Q853 ♣K62 (9 HCP). Your response?',
    options: ['1♠', '1NT', '2♦', 'Pass'],
    answer: 0,
    explain:
      'Over 1♥, show a four-card spade suit at the one level: 1♠ promises 4+ spades and 6+ points, and is forcing. 1NT would deny four spades, and 2♦ needs game values in 2/1.',
  },
  {
    id: 'q-r1S-weak-hearts',
    skill: 'responses-1M',
    difficulty: 1150,
    auction: '1♠ – (Pass) – ?',
    question: 'You hold ♠4 ♥KQJ974 ♦J83 ♣742 (7 HCP). Your response?',
    options: ['2♥', '1NT', '3♥', 'Pass'],
    answer: 1,
    explain:
      'In 2/1, 2♥ over 1♠ is game forcing, which this hand is not. Bid a forcing 1NT, then bid 2♥ next time: 1♠ – 1NT – 2♣ – 2♥ shows a long heart suit and a weak hand, and opener should usually pass.',
  },
  // ---------- Major-suit raises ----------
  {
    id: 'q-mr-limit',
    skill: 'major-raises',
    difficulty: 900,
    auction: '1♥ – (Pass) – ?',
    question: 'You hold ♠K83 ♥Q954 ♦A72 ♣J63 (10 HCP). Your response?',
    options: ['2♥', '3♥', '4♥', '2NT'],
    answer: 1,
    explain:
      'Four-card support and 10–12 points is a limit raise: 3♥. Opener passes with a minimum and bids game with more. With only three trumps and 10–12, bid a forcing 1NT and then jump in hearts.',
  },
  {
    id: 'q-mr-dummy-points',
    skill: 'major-raises',
    difficulty: 1050,
    auction: '1♠ – (Pass) – ?',
    question: 'You hold ♠K973 ♥4 ♦A863 ♣J842 (8 HCP). Your response?',
    options: ['2♠', '3♠', '4♠', '1NT'],
    answer: 1,
    explain:
      'Once you have a fit, shortness is worth points: with four trumps, add 3 for a singleton. 8 HCP + 3 = 11 dummy points, a limit raise (3♠). With only three trumps, count a singleton as 2.',
  },
  {
    id: 'q-mr-preemptive',
    skill: 'major-raises',
    difficulty: 1150,
    auction: '1♥ – (Pass) – ?',
    question: 'You hold ♠4 ♥KJ863 ♦Q9742 ♣83 (6 HCP). Your response?',
    options: ['2♥', '3♥', '4♥', '1NT'],
    answer: 2,
    explain:
      'A direct raise to game is preemptive: five+ trumps, shape and few high cards. It takes the opponents’ bidding space before they find their spade fit. With 13+ and four trumps, you would use Jacoby 2NT or a splinter instead, so 4♥ never shows a strong hand.',
  },
  // ---------- Responding in competition ----------
  {
    id: 'q-cr-raise',
    skill: 'competitive-responses',
    difficulty: 950,
    auction: '1♠ – (2♦) – ?',
    question: 'You hold ♠K84 ♥Q73 ♦852 ♣Q964 (7 HCP). Your call?',
    options: ['Pass', '2♠', 'Double', '2NT'],
    answer: 1,
    explain:
      'With three-card support and 6–9, raise even after the overcall: 2♠ tells partner about the fit and makes life harder for the opponents. Passing hands them the auction. Double would show the unbid suits, and 2NT shows more strength and a diamond stopper.',
  },
  {
    id: 'q-cr-free-1S',
    skill: 'competitive-responses',
    difficulty: 1000,
    auction: '1♦ – (1♥) – ?',
    question: 'You hold ♠AK8743 ♥52 ♦74 ♣Q63 (9 HCP). Your call?',
    options: ['Double', '1♠', '2♠', 'Pass'],
    answer: 1,
    explain:
      'After a 1♥ overcall, 1♠ promises five+ spades and is forcing; the negative double shows exactly four. 2♠ would be a weak jump shift in most methods. So bid 1♠ with a long suit and keep the double for four-card hands.',
  },
  {
    id: 'q-cr-1nt',
    skill: 'competitive-responses',
    difficulty: 1050,
    auction: '1♦ – (1♠) – ?',
    question: 'You hold ♠KJ7 ♥Q84 ♦983 ♣Q1052 (8 HCP). Your call?',
    options: ['Double', '1NT', '2♦', 'Pass'],
    answer: 1,
    explain:
      '1NT after an overcall shows about 8–10, balanced, with a stopper in their suit, which is exactly this hand. A negative double here would promise four hearts. With no stopper and this shape you would pass or raise the minor.',
  },
  {
    id: 'q-cr-law',
    skill: 'competitive-responses',
    difficulty: 1500,
    auction: '1♠ – (2♥) – 2♠ – (3♥)',
    question: 'You opened 1♠ with ♠AQ9643 ♥5 ♦K84 ♣K72 (12 HCP). Partner raised. Your call?',
    options: ['Pass', 'Double', '3♠', '4♠'],
    answer: 2,
    explain:
      'The Law of Total Tricks: in a competitive partscore, it is usually safe to bid to the level of your number of trumps. Partner’s raise shows three, you have six, so nine trumps: compete to 3♠. 4♠ would need extra strength (partner’s raise shows 6–9). The law is a guide: shade it down with flat hands and wasted honours in their suit.',
  },
  // ---------- Overcalls ----------
  {
    id: 'q-ov-one-level',
    skill: 'overcalls',
    difficulty: 900,
    auction: '(1♣) – ?',
    question: 'You hold ♠KQJ84 ♥73 ♦Q82 ♣964 (8 HCP). Your call?',
    options: ['Pass', '1♠', 'Double', '2♠'],
    answer: 1,
    explain:
      'A one-level overcall needs a good five-card suit and about 8–17 HCP: 1♠ competes and tells partner what to lead. Suit quality matters more than points at the one level. 2♠ would be a weak jump overcall with six cards.',
  },
  {
    id: 'q-ov-weak-jump',
    skill: 'overcalls',
    difficulty: 1000,
    auction: '(1♦) – ?',
    question: 'You hold ♠KQ10964 ♥73 ♦82 ♣J43 (6 HCP). Your call?',
    options: ['Pass', '1♠', '2♠', 'Double'],
    answer: 2,
    explain:
      'A jump overcall is weak, like a weak two: a good six-card suit and 5–10 HCP. 2♠ takes away the opponents’ room. With the same suit and 11+, you would overcall 1♠ instead.',
  },
  {
    id: 'q-ov-1nt',
    skill: 'overcalls',
    difficulty: 1050,
    auction: '(1♥) – ?',
    question: 'You hold ♠AQ4 ♥KJ8 ♦K973 ♣QJ5 (16 HCP). Your call?',
    options: ['Double', '1NT', '2♦', 'Pass'],
    answer: 1,
    explain:
      'A 1NT overcall shows 15–18 balanced with a stopper in their suit, and partner can use the same system as over a 1NT opening. Double would suggest spades, and you have only three. With 19+, double first and then bid notrump.',
  },
  {
    id: 'q-ov-two-level',
    skill: 'overcalls',
    difficulty: 1150,
    auction: '(1♠) – ?',
    question: 'You hold ♠K4 ♥Q7 ♦KJ642 ♣J853 (10 HCP). Your call?',
    options: ['2♦', 'Pass', 'Double', '1NT'],
    answer: 1,
    explain:
      'A two-level overcall needs a good suit and about 11–17 HCP: you are a level higher and easier to punish. KJxxx with scattered values is a pass. Double would ask partner to bid hearts, and 1NT needs 15–18.',
  },
  {
    id: 'q-ov-strong',
    skill: 'overcalls',
    difficulty: 1400,
    auction: '(1♣) – ?',
    question: 'You hold ♠AKQ974 ♥AK5 ♦K82 ♣4 (19 HCP). Your call?',
    options: ['1♠', '2♠', 'Double, then bid spades', '4♠'],
    answer: 2,
    explain:
      'An overcall tops out at about 17, so with 18+ you double first and bid your suit next: that shows a hand too strong to overcall. 2♠ would be a weak jump overcall, and a simple 1♠ risks being passed out with game on.',
  },
  // ---------- Takeout doubles ----------
  {
    id: 'q-td-advance-jump',
    skill: 'takeout-doubles',
    difficulty: 1200,
    auction: '(1♥) – Double – (Pass) – ?',
    question: 'You hold ♠K1084 ♥73 ♦A852 ♣Q64 (9 HCP). Your call?',
    options: ['1♠', '2♠', '2♥', '3♠'],
    answer: 1,
    explain:
      'Partner forced you to bid, so a minimum 1♠ could be a hand with nothing. Jump to 2♠ to show about 9–11 points and four spades; it is invitational. With 12+, cue-bid 2♥ to force.',
  },
  {
    id: 'q-td-penalty-pass',
    skill: 'takeout-doubles',
    difficulty: 1450,
    auction: '(1♦) – Double – (Pass) – ?',
    question: 'You hold ♠74 ♥632 ♦KQJ1097 ♣83 (6 HCP). Your call?',
    options: ['1♥', 'Pass', '1NT', '2♦'],
    answer: 1,
    explain:
      'Passing partner’s takeout double turns it into a penalty double. Do it only with long, strong trumps, as here: your diamonds will take several tricks, and 1♦ doubled should go down. With anything less, bid: passing because you are weak is the classic mistake.',
  },
  // ---------- Negative doubles ----------
  {
    id: 'q-nd-too-weak',
    skill: 'negative-doubles',
    difficulty: 1200,
    auction: '1♦ – (2♣) – ?',
    question: 'You hold ♠QJ84 ♥J1053 ♦72 ♣953 (4 HCP). Your call?',
    options: ['Double', '2♠', 'Pass', '2♥'],
    answer: 2,
    explain:
      'A negative double at the two level needs about 8+ points, because partner may have to bid at the three level. With 4 HCP, pass despite the majors. At the one level (after a 1♥ or 1♠ overcall) you can double with 6.',
  },
  {
    id: 'q-nd-minors',
    skill: 'negative-doubles',
    difficulty: 1400,
    auction: '1♥ – (1♠) – ?',
    question: 'You hold ♠72 ♥84 ♦AQ853 ♣K1062 (9 HCP). Your call?',
    options: ['2♦', 'Double', '1NT', 'Pass'],
    answer: 1,
    explain:
      'When both majors have been bid, a negative double shows the two minors (at least 4-4) and about 8+ points. 2♦ would show a better hand (10+), and 1NT promises a spade stopper. The general rule: the negative double shows the unbid suits.',
  },
  // ---------- Hand evaluation ----------
  {
    id: 'q-he-ltc',
    skill: 'hand-evaluation',
    difficulty: 1000,
    question: 'How many losers does ♠AK854 ♥K73 ♦Q4 ♣962 have, by losing-trick count?',
    options: ['6', '7', '8', '9'],
    answer: 2,
    explain:
      'Look at the top three cards in each suit (two in a doubleton): ♠AK8 = 1 loser, ♥K73 = 2, ♦Q4 = 2 (the A and K are missing), ♣962 = 3. Total 8, which is a typical minimum opening. The count is a guide for shapely hands with a fit, not for flat ones.',
  },
  // ---------- 2/1 core, harder ----------
  {
    id: 'q-21-slow-preference',
    skill: 'two-over-one',
    difficulty: 1350,
    auction: '1♠ – 2♦ – 2♥ – 2♠',
    question: 'What does responder’s 2♠ show?',
    options: ['A weak preference: opener may pass', 'Spade support, forcing, leaving room for slam', 'A doubleton spade only', 'A sign-off in 2♠'],
    answer: 1,
    explain:
      'After a 2/1 response the auction is forcing to game, so 2♠ cannot be passed. The cheap preference agrees spades and leaves room to explore slam; jumping to 4♠ would show a minimum with no slam interest (fast arrival).',
  },
  {
    id: 'q-f1nt-preference',
    skill: 'forcing-1nt',
    difficulty: 1350,
    auction: '1♥ – 1NT – 2♣',
    question: 'You hold ♠K1072 ♥J4 ♦Q863 ♣Q52 (8 HCP). Your call?',
    options: ['Pass', '2♥', '2♦', '2NT'],
    answer: 1,
    explain:
      'Opener’s 2♣ may be a three-card suit, so with two hearts and three clubs, give preference to 2♥: a 5-2 fit is safer than a possible 3-3 one. With four or more clubs, pass. 2NT would show 11–12.',
  },
  {
    id: 'q-jacoby-18',
    skill: 'jacoby-2nt',
    difficulty: 1400,
    auction: '1♠ – 2NT',
    question: 'You opened 1♠ with ♠AQ975 ♥K4 ♦AQ7 ♣K83 (18 HCP, no shortness). Your rebid?',
    options: ['3♠', '3NT', '4♠', '4NT'],
    answer: 0,
    explain:
      'Over Jacoby 2NT, with no singleton or void: 4♠ is a minimum, 3NT a balanced medium hand, and 3♠ shows real extras (about 18+) and slam interest. A doubleton is not shown. Bidding 4NT at once skips the description partner needs.',
  },
  {
    id: 'q-splinter-wasted',
    skill: 'splinters',
    difficulty: 1450,
    auction: '1♥ – 4♣',
    question: 'You opened 1♥ with ♠K4 ♥AQ864 ♦Q73 ♣KQ5 (16 HCP). Partner shows a club singleton or void. Your call?',
    options: ['4♥', '4NT', '4♦', '6♥'],
    answer: 0,
    explain:
      'Re-evaluate after a splinter: ♣KQ opposite a singleton are nearly worthless, so your 16 points play like 11. Sign off in 4♥. With the same strength outside clubs, slam would be close. Aces and low cards in partner’s short suit are good; kings and queens there are wasted.',
  },
  {
    id: 'q-nt-55-majors-gf',
    skill: 'notrump-responses',
    difficulty: 1400,
    auction: '1NT – (Pass) – ?',
    question: 'You hold ♠KQ1086 ♥AJ974 ♦5 ♣84 (10 HCP). How do you start?',
    options: ['2♣ (Stayman)', 'Transfer to spades, then bid 3♥', 'Transfer to hearts, then bid 2♠', '3NT'],
    answer: 1,
    explain:
      'With 5-5 in the majors and game values, transfer to spades and then bid 3♥: forcing, showing five of each. Opener picks the major. With an invitational 5-5 hand, transfer to hearts and bid 2♠ instead. Stayman would find only a four-card fit.',
  },
  {
    id: 'q-nt-xfer-invite',
    skill: 'notrump-responses',
    difficulty: 1250,
    auction: '1NT – 2♦ – 2♥',
    question: 'You transferred with ♠K84 ♥QJ863 ♦K72 ♣95 (9 HCP). Your next call?',
    options: ['Pass', '2NT', '3♥', '3NT'],
    answer: 1,
    explain:
      'Transfer, then 2NT invites game and shows exactly five hearts. Opener can pass, bid 3♥ or 4♥ with three-card support, or 3NT. 3♥ would show six hearts (invitational), and 3NT offers a choice of games with game values.',
  },
  {
    id: 'q-rkcb-count',
    skill: 'rkcb',
    difficulty: 1350,
    auction: '… 4NT – 5♣',
    question: 'Hearts are agreed and you have ten trumps together. You hold ♠A ♥AKJ84 ♦KQ7 ♣KQ32 and asked with 4NT. Partner bids 5♣ (1 or 4). Your call?',
    options: ['5♥', '6♥', '7♥', '5NT'],
    answer: 1,
    explain:
      'You hold three key cards (♠A, ♥A, ♥K), so partner cannot have four: 5♣ shows one. That leaves one key card missing: bid the small slam, 6♥. Missing two, you would sign off in 5♥; with all five, look for seven.',
  },
];
