// Declarer puzzles, written by hand. North and South are given in full; the defenders only
// by their key cards (the rest is dealt by build-puzzles.ts and checked double dummy).
// Hands are "spades.hearts.diamonds.clubs"; cards in lines are suit letter + rank ("HK", "D2").
// South is always declarer. `need` = tricks North-South must take from the start position.
import type { Seat, Strain, Suit } from '../src/engine/cards';

export interface Spec {
  id: string;
  title: string;
  theme: 'finesse' | 'entries' | 'ruffing' | 'hold-up' | 'counting' | 'safety' | 'elimination' | 'squeeze' | 'trumps';
  difficulty: number;
  contract: string;
  trump: Strain;
  N: string;
  S: string;
  W?: string;
  E?: string;
  /** endings: the cards the defenders' unspecified cards come from */
  pool?: string;
  wLen?: Partial<Record<Suit, [number, number]>>;
  eLen?: Partial<Record<Suit, [number, number]>>;
  leader?: Seat;
  lead?: string;
  need: number;
  /** declarer may make more than `need` double dummy */
  loose?: boolean;
  trap?: string[];
  key?: string[];
  tries?: number;
  intro: string;
  hint: string;
  solution: string;
}

/** The same puzzle with the suits renamed (e.g. 'HSCD' maps ♠→♥, ♥→♠, ♦→♣, ♣→♦). */
export function variant(spec: Spec, map: string, id: string, difficulty = spec.difficulty): Spec {
  const from = 'SHDC';
  const sym: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const to = (x: string) => map[from.indexOf(x)];
  const hand = (h?: string) => {
    if (!h) return h;
    const parts = h.split('.');
    const out = ['', '', '', ''];
    parts.forEach((p, i) => (out[from.indexOf(to(from[i]))] = p));
    return out.join('.');
  };
  const card = (c: string) => {
    const m = /^([~^]?)([SHDC])(.+)$/.exec(c);
    return m ? m[1] + to(m[2]) + m[3] : c;
  };
  const word: Record<string, string> = { S: 'spade', H: 'heart', D: 'diamond', C: 'club' };
  const text = (t: string) =>
    t
      .replace(/[♠♥♦♣]/g, (x) => sym[to('SHDC'['♠♥♦♣'.indexOf(x)])])
      .replace(/\b([Ss]pade|[Hh]eart|[Dd]iamond|[Cc]lub)/g, (w) => {
        const k = 'SHDC'['shdc'.indexOf(w[0].toLowerCase())];
        const r = word[to(k)];
        return w[0] === w[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r;
      });
  const lim = (l?: Partial<Record<Suit, [number, number]>>) =>
    l && (Object.fromEntries(Object.entries(l).map(([k, v]) => [to(k), v])) as Partial<Record<Suit, [number, number]>>);
  return {
    ...spec,
    id,
    difficulty,
    trump: spec.trump === 'N' ? 'N' : (to(spec.trump) as Strain),
    contract: text(spec.contract),
    N: hand(spec.N)!,
    S: hand(spec.S)!,
    W: hand(spec.W),
    E: hand(spec.E),
    pool: hand(spec.pool),
    wLen: lim(spec.wLen),
    eLen: lim(spec.eLen),
    lead: spec.lead && card(spec.lead),
    trap: spec.trap?.map(card),
    key: spec.key?.map(card),
    title: text(spec.title),
    intro: text(spec.intro),
    hint: text(spec.hint),
    solution: text(spec.solution),
  };
}

const BASE: Spec[] = [
  // ---------------- Finesses ----------------
  {
    id: 'fin-toward',
    title: 'Lead toward the tenace',
    theme: 'finesse',
    difficulty: 950,
    contract: '3NT',
    trump: 'N',
    N: '875.A962.AJT4.63',
    S: 'AQ4.KQJ.Q932.A92',
    W: '..K65.KQJT7',
    lead: 'CK',
    need: 9,
    loose: true,
    trap: ['C3', 'CA', 'D2', 'DA', 'DJ', 'D3'],
    intro: 'West leads the ♣K against 3NT. You have eight top tricks; diamonds must provide the rest without letting West in.',
    hint: 'West has the long clubs. Which way round should you play diamonds so that a lost trick, if any, goes to East?',
    solution:
      'Win the ♣A and lead a low diamond from hand toward dummy’s ♦A-J-10. When West plays low, finesse: with the ♦K on your left you never lose a diamond trick. Cashing the ♦A first, or leading the jack from dummy, lets West win the king and cash clubs.',
  },
  {
    id: 'fin-double',
    title: 'Twice through the king and jack',
    theme: 'finesse',
    difficulty: 1150,
    contract: '6♠',
    trump: 'S',
    N: '9876.K43.AQT.K82',
    S: 'AKQJT.A62.432.A7',
    W: '..KJ5.QJT',
    lead: 'CQ',
    need: 12,
    intro: 'West leads the ♣Q against 6♠. You have a heart loser, so diamonds must produce three tricks.',
    hint: 'With A-Q-10 opposite three small, which card do you finesse first?',
    solution:
      'Draw trumps, then lead a diamond toward dummy and finesse the ten. When it holds, come back to hand with a trump and finesse the queen. Two finesses against West’s K-J give you three diamond tricks; finessing the queen first gives up a trick to the jack.',
  },
  {
    id: 'fin-drop',
    title: 'Eight ever, nine never',
    theme: 'finesse',
    difficulty: 1050,
    contract: '4♠',
    trump: 'S',
    N: '7654.A62.K83.A92',
    S: 'AKJ32.K54.A72.83',
    W: 'Q9..QJT9.',
    E: 'T8...',
    lead: 'DQ',
    need: 10,
    trap: ['D3', 'DA', 'H4', 'HA', 'S4', 'SJ'],
    intro: 'You have a heart, a diamond and a club to lose. Nine trumps are missing the queen. How do you play them?',
    hint: 'Nine cards missing the queen: finesse or drop?',
    solution:
      'With nine trumps, play for the drop: cash the ace and king. Here the queen is doubleton and falls. Finessing the jack loses to West’s queen and you go down. (With eight cards, finesse; with nine, play for the drop.)',
  },
  {
    id: 'fin-ruffing',
    title: 'The ruffing finesse',
    theme: 'finesse',
    difficulty: 1200,
    contract: '6♠',
    trump: 'S',
    N: 'T84.A62.K53.AQJT',
    S: 'AKQJ92.743.A62.5',
    W: '.KQJ..',
    E: '...K',
    eLen: { C: [2, 5] },
    lead: 'HK',
    need: 12,
    trap: ['HA', 'H3', 'S4', 'SA', 'C5', 'CQ'],
    intro: 'West leads the ♥K and dummy’s ace takes it. You have two hearts and a diamond to lose: dummy’s clubs must take care of two of them.',
    hint: 'You are void in clubs after one round. Does the ♣K need to be on your left?',
    solution:
      'Cash the ♣A, then lead the ♣Q from dummy. If East covers with the king, ruff, and the J-10 are winners; if East plays low, throw a heart. Either way you discard two losers. A normal finesse of the queen loses to East’s king.',
  },
  {
    id: 'fin-kx',
    title: 'Lead toward the king',
    theme: 'finesse',
    difficulty: 900,
    contract: '4♥',
    trump: 'H',
    N: '852.T76.K3.K9732',
    S: '73.AKQJ92.A82.54',
    W: 'AK...A',
    lead: 'SA',
    need: 10,
    trap: ['^CK'],
    intro: 'The defenders take two spade tricks and switch. You can ruff a diamond in dummy, so the clubs decide the contract.',
    hint: 'Leading the king from dummy can never win. Where must the ace be, and which way do you lead?',
    solution:
      'Lead a club from your hand toward dummy’s king. If West has the ace (here he does), the king scores whenever he plays low, and you lose only one club. Leading the king from dummy loses it to the ace.',
  },

  // ---------------- Entries ----------------
  {
    id: 'ent-overtake',
    title: 'Overtake to reach the long suit',
    theme: 'entries',
    difficulty: 1050,
    contract: 'NT ending',
    trump: 'N',
    N: '2.-.AQJT.-',
    S: '-.-.K.5432',
    W: 'AKQ.-.-.AK',
    E: 'J9.-.-.QJT',
    leader: 'S',
    need: 4,
    trap: ['DK', 'DT'],
    key: ['DK', 'DA'],
    intro: 'You are on lead with a singleton ♦K. Dummy has the A-Q-J-10 and no other entry. You need four tricks.',
    hint: 'Is your king worth more than an entry?',
    solution:
      'Lead the ♦K and overtake with dummy’s ace. Dummy is now on lead and the Q-J-10 take the next three tricks: four in all. If you let the king win, you are stuck in hand with nothing but losing clubs.',
  },
  {
    id: 'ent-keep',
    title: 'Win in the right hand',
    theme: 'entries',
    difficulty: 1050,
    contract: '3NT',
    trump: 'N',
    N: '72.A4.KQJT9.8532',
    S: 'AK3.K652.32.AKQ4',
    W: '.QJT98.A65.',
    lead: 'HQ',
    need: 9,
    loose: true,
    trap: ['HA'],
    key: ['H4', 'HK'],
    intro: 'West leads the ♥Q. Dummy’s diamonds will provide the tricks you need once the ace is gone, but dummy has only one side entry.',
    hint: 'Which heart honour do you need later?',
    solution:
      'Win the first trick with the ♥K in hand, keeping dummy’s ♥A as an entry. Then drive out the ♦A; whenever the defenders hold up, the ♥A brings you back to dummy’s winners. Winning with dummy’s ace strands the diamonds if West ducks.',
  },
  {
    id: 'ent-duck',
    title: 'Duck to keep in touch',
    theme: 'entries',
    difficulty: 1100,
    contract: '3NT',
    trump: 'N',
    N: '74.953.84.AK5432',
    S: 'AK3.AK42.AK72.76',
    W: 'QJT98...QJ9',
    E: '...T8',
    lead: 'SQ',
    need: 9,
    loose: true,
    trap: ['S4', 'SA', 'C6', 'CA', 'CK', 'C7'],
    intro: 'Dummy’s clubs are your source of tricks, but dummy has no entry outside the suit.',
    hint: 'You can afford to lose one club. When is the best time to lose it?',
    solution:
      'Duck the first round of clubs completely. Next time you lead a club, your last one takes you to the A-K and dummy’s remaining clubs run. Cashing the ace and king first leaves you giving up the third round with no way back to dummy.',
  },

  // ---------------- Ruffing ----------------
  {
    id: 'ruf-first',
    title: 'Ruff before you draw trumps',
    theme: 'ruffing',
    difficulty: 950,
    contract: '4♠',
    trump: 'S',
    N: '932.642.7.AQ8532',
    S: 'AKQJT4.A73.K52.4',
    W: '.KQJ..',
    E: '...K',
    lead: 'HK',
    need: 10,
    loose: true,
    trap: ['H2', 'HA', 'SA', 'S2', 'SK', 'S3'],
    intro: 'You have two heart losers and three diamonds in hand. Dummy has a singleton diamond — and only three trumps.',
    hint: 'If you draw trumps first, what will dummy ruff with?',
    solution:
      'Lead diamonds before trumps: give up a diamond and ruff the other two in dummy. Drawing trumps first uses up dummy’s three trumps, and two small diamonds become losers.',
  },
  {
    id: 'ruf-discard',
    title: 'Take your discard first',
    theme: 'ruffing',
    difficulty: 1000,
    contract: '4♥',
    trump: 'H',
    N: 'A43.875.AKQ2.743',
    S: '72.KQJT96.4.A852',
    W: '...KQJ',
    lead: 'CK',
    need: 10,
    trap: ['C3', 'CA', 'HK'],
    intro: 'West leads the ♣K and you win the ace. You must lose the ♥A, a spade — and how many clubs?',
    hint: 'What happens if you lead trumps and they win the ace?',
    solution:
      'Before touching trumps, cash dummy’s ♦A-K-Q and throw two clubs. Then drive out the ♥A. If you lead trumps first, the defenders win the ace and cash two club tricks to go with their spade.',
  },
  {
    id: 'ruf-establish',
    title: 'Set up dummy’s long suit',
    theme: 'ruffing',
    difficulty: 1150,
    contract: '6♠',
    trump: 'S',
    N: 'T93.K43.A6543.K2',
    S: 'AKQJ54.A62.2.A43',
    W: '.QJT9..',
    eLen: { H: [1, 3] },
    lead: 'HQ',
    need: 12,
    trap: ['H3', 'HA', 'SA', 'S3', 'SK', 'S9', 'SQ', 'ST'],
    intro: 'Twelve tricks needs one more than you can count. Dummy’s fifth diamond is the answer, if you keep enough entries.',
    hint: 'Ruff diamonds in hand while dummy still has trumps to get back with.',
    solution:
      'Win the ♥A, play ♦A and ruff a diamond, cross to dummy with a trump and ruff another. With diamonds 4-3, one more ruff sets up the long diamond; draw the last trump ending in dummy and cash it for your heart discard. Drawing all of dummy’s trumps first leaves no way to use the diamonds.',
  },
  {
    id: 'ruf-crossruff',
    title: 'Cash your side winners, then crossruff',
    theme: 'ruffing',
    difficulty: 1200,
    contract: '6♥',
    trump: 'H',
    N: '-.QJT8.A32.AK7652',
    S: 'A8765.AK94.7654.-',
    W: '..KQJ9.',
    lead: 'D9',
    need: 12,
    loose: true,
    trap: ['*', '*', '*', '*', '^S5'],
    intro: 'Each hand is short in the other’s long suit: a crossruff. In what order?',
    hint: 'Before the defenders can discard, cash the winners you need.',
    solution:
      'Win the ♦A, cash the ♣A-K (throwing diamonds) and the ♠A, then ruff spades in dummy and clubs in hand with high trumps. If you start ruffing first, a defender discards his clubs or spades and later ruffs one of your winners.',
  },

  // ---------------- Hold-up ----------------
  {
    id: 'hold-twice',
    title: 'Hold up twice',
    theme: 'hold-up',
    difficulty: 950,
    contract: '3NT',
    trump: 'N',
    N: '742.86.KQJT9.AK3',
    S: 'AK5.A53.432.Q842',
    W: '.KQJT9..',
    E: '.742.A.',
    lead: 'HK',
    need: 9,
    loose: true,
    trap: ['H6', 'HA'],
    intro: 'West leads the ♥K. You must knock out the ♦A to make your contract. Who has it, and what can you do about it?',
    hint: 'Count West’s hearts from the lead. How many does East have?',
    solution:
      'Duck the first two hearts and win the third. East, with only three hearts, has none left when he wins the ♦A, and West’s long hearts never score. Win the first heart and East returns one when he gets in.',
  },
  {
    id: 'cnt-suit',
    title: 'Which suit to set up?',
    theme: 'counting',
    difficulty: 1100,
    contract: '3NT',
    trump: 'N',
    N: '863.AQ5.QJT98.42',
    S: 'A42.K82.3.KQJT95',
    W: 'KQJT9..AK.',
    E: '...A',
    wLen: { S: [5, 5] },
    eLen: { D: [0, 0] },
    lead: 'SK',
    need: 9,
    loose: true,
    trap: ['^D3'],
    intro: 'Both minors could give you tricks. You have one spade stopper. Which suit do you play?',
    hint: 'Count how many times each suit loses the lead.',
    solution:
      'Hold up the ♠A if you like, then knock out the ♣A: clubs lose the lead once and give five tricks with ♠A and three hearts — nine. Diamonds would lose the lead twice, and West, who holds both top diamonds, would cash his spades.',
  },

  // ---------------- Safety ----------------
  {
    id: 'saf-kq10',
    title: 'Cash the right honour first',
    theme: 'safety',
    difficulty: 1150,
    contract: '6♠',
    trump: 'S',
    N: 'A932.Q54.K53.K43',
    S: 'KQT54.AK3.A42.A2',
    W: 'J876...QJT',
    lead: 'CQ',
    need: 12,
    trap: ['C3', 'CA', 'S4', 'SA'],
    key: ['C3', 'CA', 'SK'],
    intro: 'You can afford no trump loser. The suit is K-Q-10-x-x opposite A-9-x-x.',
    hint: 'If one defender has all four trumps, which one can you pick up — and does it depend on which top card you cash first?',
    solution:
      'Cash the ♠K (an honour from the hand with two). If East shows out, West has J-8-7-6 and you can finesse twice through him with dummy’s A-9. If West shows out you could pick East up with your Q-10 instead. Cashing the ace first leaves no way to pick up West’s jack.',
  },

  // ---------------- Endings: squeezes, throw-ins, trump technique ----------------
  {
    id: 'sq-simple',
    title: 'A simple squeeze',
    theme: 'squeeze',
    difficulty: 1300,
    contract: 'NT ending',
    trump: 'N',
    N: 'AJ.J.-.-',
    S: '2.2.-.A',
    W: 'Q3.Q.-.-',
    E: '-.-.876.-',
    leader: 'S',
    need: 3,
    trap: ['S2'],
    intro: 'Three cards left and you need all three tricks. West holds the ♠Q and the ♥Q.',
    hint: 'West has to find a discard. Make him do it before dummy has to.',
    solution:
      'Cash the ♣A. West must throw a spade (then dummy’s ♠A drops the queen and the ♠J wins) or the ♥Q (then dummy’s ♥J is good). Dummy discards after West, keeping whichever card has become a winner. Playing spades first gives up the squeeze.',
  },
  {
    id: 'eli-throwin',
    title: 'Make them lead it',
    theme: 'elimination',
    difficulty: 1150,
    contract: '♠ ending',
    trump: 'S',
    N: '5.2.-.AQ',
    S: '6.3.-.32',
    W: '-.7.876.-',
    E: '-.A.-.KJ4',
    leader: 'S',
    need: 3,
    trap: ['C2', 'CQ'],
    intro: 'Spades are trumps. You need three of the last four tricks. The ♣K is surely with East, behind dummy’s A-Q.',
    hint: 'Who must lead clubs for the queen to score?',
    solution:
      'Exit with your heart. East wins the ace and has only clubs left: whatever he leads, dummy’s A-Q take two tricks, and a trump makes the third. The club finesse would lose to East’s king.',
  },
  {
    id: 'eli-strip',
    title: 'Strip and throw in',
    theme: 'elimination',
    difficulty: 1250,
    contract: '4♠',
    trump: 'S',
    N: 'T9862.K63.K43.42',
    S: 'AKQJ5.A74.A52.K3',
    W: '3...AQ',
    lead: 'S3',
    need: 10,
    trap: ['^C4'],
    intro: 'West leads a trump. You have a heart, a diamond and two clubs to lose if you must play clubs yourself.',
    hint: 'Remove hearts and diamonds from both hands first. Then who will lead clubs?',
    solution:
      'Draw trumps, cash the ♥A-K and ♦A-K, and exit with the third heart or diamond. Whoever wins must lead a club (giving your king a trick) or a red card, which you ruff in one hand while throwing a club from the other. Leading clubs yourself loses two tricks to West’s A-Q.',
  },
  {
    id: 'trm-coup',
    title: 'The trump coup',
    theme: 'trumps',
    difficulty: 1300,
    contract: '♠ ending',
    trump: 'S',
    N: '-.-.32.A',
    S: 'AQ.-.-.2',
    W: '-.-.KQ.3',
    E: 'K4.-.-.5',
    leader: 'S',
    need: 3,
    trap: ['SA'],
    intro: 'Spades are trumps. East has K-4 behind your A-Q and you have no trump to lead toward them. You need all three tricks.',
    hint: 'You can’t finesse, but East can be made to play first.',
    solution:
      'Cross to dummy’s ♣A and lead a diamond. East has only trumps: if he ruffs low you over-ruff with the queen, and if he ruffs with the king you over-ruff with the ace. Either way your A-Q take the last two tricks (a trump coup). Cashing the ace first gives East his king.',
  },
  {
    id: 'trm-draw',
    title: 'Draw trumps first',
    theme: 'trumps',
    difficulty: 850,
    contract: '4♠',
    trump: 'S',
    N: '9432.543.K42.A54',
    S: 'KQJT5.AK2.AQ3.32',
    W: '.QJT..',
    E: 'A8...',
    eLen: { D: [2, 2] },
    lead: 'HQ',
    need: 10,
    trap: ['H3', 'HA', 'DA', 'D2', 'DQ', 'D4', 'D3', 'DK'],
    intro: 'You have a spade, a heart and a club to lose. Nothing else — as long as nobody ruffs your winners.',
    hint: 'What are you afraid of if you cash diamonds now?',
    solution:
      'Knock out the ♠A and draw trumps before cashing side winners. Cashing three rounds of diamonds first lets East, with a doubleton, ruff the third one.',
  },

  {
    id: 'fin-kq',
    title: 'Twice toward the K-Q',
    theme: 'finesse',
    difficulty: 1000,
    contract: '4♥',
    trump: 'H',
    N: 'KQ3.T9.K54.A8742',
    S: '752.AKQJ4.A32.Q3',
    W: 'A..QJT9.',
    lead: 'DQ',
    need: 10,
    loose: true,
    trap: ['^SK'],
    intro: 'You have K-Q-3 in dummy opposite three small spades. How do you hold your spade losers to one?',
    hint: 'If West has the ace, how often can you make him play before dummy?',
    solution:
      'Lead spades from your hand toward dummy twice. With the ace on your left, the king and queen both score unless West takes his ace on air. Leading the king from dummy lets the ace capture it, and you lose two spades.',
  },
  {
    id: 'cnt-nofinesse',
    title: 'Count before you finesse',
    theme: 'counting',
    difficulty: 1050,
    contract: '3NT',
    trump: 'N',
    N: '864.A74.KQJT9.A2',
    S: 'AK5.K63.82.QJ954',
    W: '.QJT98..K',
    E: '..A.',
    wLen: { H: [5, 5] },
    lead: 'HQ',
    need: 9,
    loose: true,
    trap: ['^C2'],
    intro: 'West leads the ♥Q. The club finesse is tempting — but do you need it?',
    hint: 'Count your tricks if you simply knock out the ♦A. Who can hurt you?',
    solution:
      'Hold up a heart, then drive out the ♦A: two spades, two hearts, four diamonds and the ♣A make nine. East, who has the ♦A, has no heart left to return. The club finesse loses to West’s king, and West runs his hearts.',
  },
];

const byId = (id: string) => BASE.find((x) => x.id === id)!;

export const SPECS: Spec[] = [
  ...BASE,
  // the same techniques in other suits, for spaced practice
  variant(byId('fin-toward'), 'DCSH', 'fin-toward-2', 1000),
  variant(byId('hold-twice'), 'CDHS', 'hold-twice-2', 1000),
  variant(byId('ent-duck'), 'HSCD', 'ent-duck-2', 1150),
  variant(byId('ent-keep'), 'DCHS', 'ent-keep-2', 1100),
  variant(byId('ruf-first'), 'HSCD', 'ruf-first-2', 1000),
  variant(byId('ruf-discard'), 'SHCD', 'ruf-discard-2', 1050),
  variant(byId('trm-draw'), 'HSDC', 'trm-draw-2', 900),
  variant(byId('fin-kx'), 'CDHS', 'fin-kx-2', 950),
  variant(byId('fin-drop'), 'HSCD', 'fin-drop-2', 1100),
  variant(byId('eli-throwin'), 'HSCD', 'eli-throwin-2', 1200),
  variant(byId('sq-simple'), 'DCSH', 'sq-simple-2', 1300),
  variant(byId('trm-coup'), 'HSCD', 'trm-coup-2', 1300),
  variant(byId('fin-ruffing'), 'HSCD', 'fin-ruffing-2', 1200),
  variant(byId('cnt-nofinesse'), 'HSCD', 'cnt-nofinesse-2', 1100),
  variant(byId('saf-kq10'), 'HSCD', 'saf-kq10-2', 1200),
  variant(byId('fin-kq'), 'SHCD', 'fin-kq-2', 1050),
];
