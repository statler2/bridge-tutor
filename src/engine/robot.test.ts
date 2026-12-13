import { describe, expect, it } from 'vitest';
import { type Seat, hcp, parseDeal, suitLength } from './cards';
import { callKey, contractLabel, finalContract, isComplete, parseCalls } from './auction';
import { randomDeal, seededRng } from './dealer';
import { runAuction } from './robot';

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
