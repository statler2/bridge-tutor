import { describe, expect, it } from 'vitest';
import { hcp, isBalanced, losingTricks, parseDeal, parseHand, suitLength } from './cards';
import {
  type Auction,
  callKey,
  contractLabel,
  finalContract,
  isComplete,
  isLegal,
  parseCall,
  parseCalls,
  scoreContract,
} from './auction';
import { chooseCall, contextKey, matchPattern } from './bidder';
import { generateDeal, seededRng } from './dealer';

const auc = (s: string, dealer: Auction['dealer'] = 'N'): Auction => ({ dealer, calls: s ? parseCalls(s) : [] });
const sys = (h: string, calls = '', dealer: Auction['dealer'] = 'N') =>
  callKey(chooseCall(auc(calls, dealer), parseHand(h)).call);

describe('cards', () => {
  it('counts HCP, shape and losers', () => {
    const h = parseHand('AKJ5.Q72.T93.K84');
    expect(hcp(h)).toBe(13);
    expect(isBalanced(h)).toBe(true);
    expect(suitLength(h, 'S')).toBe(4);
    expect(losingTricks(parseHand('AKQ.AKQ.AKQ.AKQJ'))).toBe(0);
    expect(losingTricks(parseHand('AK52.Q72.T93.K84'))).toBe(8);
  });
  it('parses deals', () => {
    const d = parseDeal('N:AKJ5.Q72.T93.K84 Q83.KJ5.AJ84.Q73 T962.T84.K7.AJ62 74.A963.Q652.T95');
    expect(hcp(d.E)).toBe(13);
    expect(d.W.length).toBe(13);
  });
});

describe('auction', () => {
  it('checks legality', () => {
    const a = auc('1S P');
    expect(isLegal(a, parseCall('1H'))).toBe(false);
    expect(isLegal(a, parseCall('2C'))).toBe(true);
    expect(isLegal(a, parseCall('X'))).toBe(false); // can't double partner
    expect(isLegal(auc('1S'), parseCall('X'))).toBe(true);
    expect(isLegal(auc('1S X'), parseCall('XX'))).toBe(true);
  });
  it('resolves the declarer', () => {
    const a = auc('1H P 2C P 2H P 4H P P P');
    expect(isComplete(a)).toBe(true);
    expect(contractLabel(finalContract(a))).toBe('4♥ by N');
  });
  it('scores', () => {
    expect(scoreContract({ level: 4, strain: 'S', declarer: 'N', doubled: 0 }, 10, false)).toBe(420);
    expect(scoreContract({ level: 3, strain: 'N', declarer: 'N', doubled: 0 }, 10, true)).toBe(630);
    expect(scoreContract({ level: 4, strain: 'S', declarer: 'N', doubled: 1 }, 8, true)).toBe(-500);
    expect(scoreContract({ level: 6, strain: 'H', declarer: 'N', doubled: 0 }, 12, false)).toBe(980);
  });
});

describe('pattern matching', () => {
  it('binds variables', () => {
    expect(matchPattern('W:1M P', 'W:1S P')).toEqual([{ M: 'S' }]);
    expect(matchPattern('W:1M P', 'W:1D P')).toEqual([]);
    expect(matchPattern('W:1M P 2Y P', 'W:1H P 2C P')).toEqual([{ M: 'H', Y: 'C' }]);
    expect(contextKey(auc('P P 1S P'))).toBe('W:1S P');
    expect(contextKey(auc('P 1S'))).toBe('T:1S');
  });
});

describe('system: openings', () => {
  it('opens per Standard American', () => {
    expect(sys('AKJ5.Q72.T93.K84')).toBe('1C'); // 13, 4-3-3-3 with 3-3 minors → 1C
    expect(sys('AQJ5.KQ7.KT9.Q84')).toBe('1N'); // 16 balanced
    expect(sys('AKJ54.Q72.T9.K84')).toBe('1S');
    expect(sys('AK54.Q7.QT93.Q84')).toBe('1D'); // 4-4 minors → 1D
    expect(sys('KQJ954.72.T93.84')).toBe('2S'); // weak two
    expect(sys('AKQ5.AKJ7.KQ9.A4')).toBe('2C');
    expect(sys('AK5.KQ7.AJ93.K54')).toBe('2N'); // 20 balanced → 2NT
    expect(sys('A5.Q72.T932.K843')).toBe('P');
  });
});

describe('system: 2/1 responses', () => {
  it('2/1 picks clubs with 4-4 minors', () => {
    expect(sys('K4.A7.KQ93.Q8432', '1S P')).toBe('2C');
    expect(sys('K4.A72.KQ93.Q842', '1S P')).toBe('2C');
  });
  it('raises', () => {
    expect(sys('KJ84.A72.Q93.842', '1S P')).toBe('3S'); // 10, 4 trumps → limit
    expect(sys('KJ84.A72.KQ3.842', '1S P')).toBe('2N'); // Jacoby
    expect(sys('KJ84.A7.KQ932.8', '1S P')).toBe('4C'); // splinter
    expect(sys('K84.Q72.J932.842', '1S P')).toBe('2S');
    expect(sys('84.Q72.KJ32.Q842', '1S P')).toBe('1N'); // forcing 1NT
  });
  it('opener rebids after a 2/1', () => {
    expect(sys('AKJ54.Q72.T9.K84', '1S P 2C P')).toBe('2N');
    expect(sys('AKJ542.Q72.T9.K8', '1S P 2C P')).toBe('2S');
    expect(sys('AKJ54.KQ72.T9.84', '1S P 2C P')).toBe('2H');
    expect(sys('AKJ54.Q2.T9.K842', '1S P 2C P')).toBe('3C');
  });
});

describe('system: notrump', () => {
  it('uses Stayman and transfers', () => {
    expect(sys('KJ84.A72.Q932.84', '1N P')).toBe('2C');
    expect(sys('KJ842.72.Q93.842', '1N P')).toBe('2H');
    expect(sys('842.KJ842.93.842', '1N P')).toBe('2D');
    expect(sys('8.KQJ842.A93.842', '1N P')).toBe('4D'); // Texas
    expect(sys('K84.A72.Q93.J842', '1N P')).toBe('3N');
    expect(sys('KQ4.A72.KQ3.QJ42', '1N P')).toBe('4N');
  });
  it('opener answers Stayman', () => {
    expect(sys('AQ84.KJ72.K3.Q84', '1N P 2C P')).toBe('2H');
    expect(sys('AQ84.KJ7.K3.Q842', '1N P 2C P')).toBe('2S');
    expect(sys('AQ8.KJ7.K93.Q842', '1N P 2C P')).toBe('2D');
  });
});

describe('system: competition', () => {
  it('negative doubles', () => {
    expect(sys('KJ84.72.Q932.842', '1C 1H')).toBe('X');
    expect(sys('KJ842.72.Q93.842', '1C 1H')).toBe('1S');
    expect(sys('84.KJ72.Q932.842', '1D 1S')).toBe('X');
  });
  it('takeout doubles and overcalls', () => {
    expect(sys('KJ84.AQ72.K932.8', '1C', 'E')).toBe('X');
    expect(sys('KJ8.AQJ72.932.84', '1C', 'E')).toBe('1H');
    expect(sys('KQ84.AJ7.K93.Q84', '1H', 'E')).toBe('1N');
  });
  it('DONT', () => {
    expect(sys('KJ842.KQT97.3.84', '1N', 'E')).toBe('2H');
    expect(sys('K2.QT9732.93.K84', '1N', 'E')).toBe('X');
    expect(sys('K2.QT97.3.KJ984', '1N', 'E')).toBe('2C');
  });
});

describe('dealer', () => {
  it('respects constraints', () => {
    const rng = seededRng(42);
    for (let i = 0; i < 20; i++) {
      const d = generateDeal({ N: (h) => hcp(h) >= 15 && hcp(h) <= 17 && isBalanced(h) }, { rng })!;
      expect(hcp(d.N)).toBeGreaterThanOrEqual(15);
      expect(isBalanced(d.N)).toBe(true);
      const all = [...d.N, ...d.E, ...d.S, ...d.W].map((c) => c.suit + c.rank);
      expect(new Set(all).size).toBe(52);
    }
  });
});
