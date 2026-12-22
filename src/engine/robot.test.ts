import { describe, expect, it } from 'vitest';
import { type Seat, hcp, parseDeal, parseHand, suitLength } from './cards';
import { callKey, contractLabel, finalContract, isComplete, parseCalls } from './auction';
import { randomDeal, seededRng } from './dealer';
import { decide, picture, runAuction } from './robot';
import { setActiveConventions } from './bidder';
import { activeList, systemPatch } from '../content/conventions';

describe('robot auctions', () => {
  it('bids 300 random deals to completion, legally', () => {
    const rng = seededRng(7);
    let games = 0;
    let gameChances = 0;
    const t0 = Date.now();
    for (let i = 0; i < 300; i++) {
      const deal = randomDeal(rng);
      const dealer = (['N', 'E', 'S', 'W'] as Seat[])[i % 4];
      const { auction } = runAuction(deal, { dealer, calls: [] });
      expect(isComplete(auction)).toBe(true);
      expect(auction.calls.length).toBeLessThan(40);
      const ns = hcp(deal.N) + hcp(deal.S);
      const fitS = suitLength(deal.N, 'S') + suitLength(deal.S, 'S') >= 8;
      const fitH = suitLength(deal.N, 'H') + suitLength(deal.S, 'H') >= 8;
      if (ns >= 26 && (fitS || fitH)) {
        gameChances++;
        const c = finalContract(auction);
        if (c && (c.declarer === 'N' || c.declarer === 'S') && (c.level >= 4 || (c.level === 3 && c.strain === 'N'))) games++;
      }
    }
    const ms = Date.now() - t0;
    console.log(`games ${games}/${gameChances}, ${ms}ms`);
    expect(games / gameChances).toBeGreaterThan(0.7);
  }, 120000);

  it('reaches 4♠ after a 2/1 with a fit', () => {
    const deal = parseDeal('N:AKJ54.Q72.T9.K84 862.J98.Q8742.T6 Q73.K5.AK3.QJ952 T9.AT643.J65.A73');
    const { auction } = runAuction(deal, { dealer: 'N', calls: [] });
    console.log(auction.calls.map(callKey).join(' '));
    expect(contractLabel(finalContract(auction))).toMatch(/4♠|6♠|3NT/);
  });

  it('answers RKCB 1430', () => {
    // N opened 1♠, S Jacoby, … we jump straight to the ask position
    const deal = parseDeal('N:AKJ54.AQ2.K9.K84 862.J98.Q8742.T6 Q973.K5.AQ3.AJ95 T.JT6431.JT65.73');
    const { auction } = runAuction(deal, { dealer: 'N', calls: parseCalls('1S P 2N P 3N P 4N P') });
    expect(callKey(auction.calls[8])).toBe('5D'); // ♠A ♥A ♠K = 3 key cards
    console.log(auction.calls.map(callKey).join(' '));
  });
});

describe('limited ranges (opener’s 1NT rebid shows 12–14)', () => {
  const after = (calls: string, hand: string) => {
    const d = decide({ dealer: 'N', calls: parseCalls(calls) }, parseHand(hand));
    return callKey(d.call);
  };
  it('reads the 1NT rebid from hands that opened, not from every hand', () => {
    const p = picture({ dealer: 'N', calls: parseCalls('1D P 1H P 1NT P') }, 'N');
    expect(p.hcp[0]).toBeGreaterThanOrEqual(12);
    expect(p.hcp[1]).toBeLessThanOrEqual(14);
  });
  it('passes with 10, invites with 11–12, bids game with 13', () => {
    expect(after('1D P 1H P 1NT P', 'T53.T932.A3.AQ76')).toBe('P'); // 10: 22–24 combined
    expect(after('1C P 1S P 1NT P', 'AQ53.T93.K32.Q76')).toBe('2N'); // 11
    expect(after('1C P 1S P 1NT P', 'AQ53.T93.K32.QJ6')).toBe('2N'); // 12
    expect(after('1D P 1H P 1NT P', 'T53.K932.A3.AQ76')).toBe('3N'); // 13
  });
});

describe('doubler’s rebid after a takeout double', () => {
  const after = (calls: string, hand: string) => callKey(decide({ dealer: 'N', calls: parseCalls(calls) }, parseHand(hand)).call);
  it('raises partner’s forced response with a strong fit, even when RHO competes', () => {
    // the reported hand: 18 HCP + singleton = 21 support points → invitational jump raise, not Pass
    expect(after('P 1D X P 1S 2D', 'KQ63.AK987.8.AQ4')).toBe('3S');
    expect(after('1D X P 1S P', 'KQ63.AK987.8.AQ4')).toBe('3S');
    expect(after('1D X P 1H P', 'KQ63.AK987.8.AQ4')).toBe('3H');
  });
  it('raises one level with 16–18 and bids game with 22+', () => {
    expect(after('1D X P 1S P', 'KQ63.AQ87.8.KJ54')).toBe('2S'); // 15 HCP + 3 = 18
    expect(after('1D X P 1S 2D', 'AKQ3.AK87.8.KQ54')).toBe('4S'); // 22 HCP + 3 = 25
  });
  it('passes a minimum double, with or without competition', () => {
    expect(after('1D X P 1S P', 'KQ63.AJ87.8.Q954')).toBe('P');
    expect(after('1D X P 1S 2D', 'KQ63.AJ87.8.Q954')).toBe('P');
  });
  it('shows the strong double: own suit with 18+, notrump with 18–20 balanced', () => {
    expect(after('1D X P 1S 2D', 'KQ6.AK987.8.AQ43')).toBe('2H');
    expect(after('1D X P 1S P', 'KQ5.AQ4.K87.AQ42')).toBe('1N');
  });
  it('accepts partner’s invitational jump with a fit and 14+', () => {
    expect(after('1D X P 2S P', 'KQ63.AJ87.8.Q954')).toBe('4S');
    expect(after('1D X P 2S P', 'K863.AJ87.8.Q954')).toBe('P'); // 9 HCP + 3 = 12
  });
});

describe('robot auctions in SAYC', () => {
  const sayc = () => setActiveConventions(activeList(systemPatch('sayc')));
  const restore = () => setActiveConventions(activeList({}));

  it('bids 300 random deals to completion and still finds major games', () => {
    sayc();
    try {
      const rng = seededRng(7);
      let games = 0;
      let gameChances = 0;
      const samples: string[] = [];
      for (let i = 0; i < 300; i++) {
        const deal = randomDeal(rng);
        const dealer = (['N', 'E', 'S', 'W'] as Seat[])[i % 4];
        const { auction } = runAuction(deal, { dealer, calls: [] });
        expect(isComplete(auction)).toBe(true);
        expect(auction.calls.length).toBeLessThan(40);
        const calls = auction.calls.map(callKey).join(' ');
        if (/^(P )*1[HS] P (2[CDH]|1N) /.test(calls) && samples.length < 12) samples.push(`${dealer}: ${calls} → ${contractLabel(finalContract(auction))}`);
        const ns = hcp(deal.N) + hcp(deal.S);
        const fit = suitLength(deal.N, 'S') + suitLength(deal.S, 'S') >= 8 || suitLength(deal.N, 'H') + suitLength(deal.S, 'H') >= 8;
        if (ns >= 26 && fit) {
          gameChances++;
          const c = finalContract(auction);
          if (c && (c.declarer === 'N' || c.declarer === 'S') && (c.level >= 4 || (c.level === 3 && c.strain === 'N'))) games++;
        }
      }
      console.log(`SAYC games ${games}/${gameChances}\n${samples.join('\n')}`);
      expect(games / gameChances).toBeGreaterThan(0.7);
    } finally {
      restore();
    }
  }, 120000);

  it('a two-level response is forcing one round, and 1NT is passable', () => {
    sayc();
    try {
      // 11 HCP with clubs: 2♣, not 1NT; opener with a balanced minimum rebids 2NT; responder bids on
      const deal = parseDeal('N:AKJ54.Q72.T9.K84 862.J98.Q8742.T6 Q3.K54.A83.QJ952 T97.AT63.KJ65.A7');
      const { auction } = runAuction(deal, { dealer: 'N', calls: [] });
      const calls = auction.calls.map(callKey);
      console.log(calls.join(' '));
      expect(calls.slice(0, 3)).toEqual(['1S', 'P', '2C']);
      expect(calls[4]).not.toBe('P');
      expect(calls[6]).not.toBe('P');
      // opener with a balanced minimum passes 1NT
      expect(callKey(decide({ dealer: 'N', calls: parseCalls('1H P 1N P') }, parseHand('K74.AQ865.K72.J4')).call)).toBe('P');
    } finally {
      restore();
    }
  });
});
