import { type Hand, type Seat, type Strain, SUITS, SUIT_SYMBOL, hcp, nextSeat, rankChar, suitCards } from '../../engine/cards';
import { type Auction, type Call, STRAINS, bid, callLabel, isLegal, DBL, PASS, RDBL } from '../../engine/auction';
import { useState } from 'react';

const red = (s: Strain) => s === 'H' || s === 'D';

export function SuitSym({ s }: { s: Strain }) {
  return <span className={red(s) ? 'red' : 'black'}>{SUIT_SYMBOL[s]}</span>;
}

/** Render text containing ♠♥♦♣ with suit colours. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/([♠♥♦♣])/);
  return (
    <>
      {parts.map((p, i) =>
        p === '♥' || p === '♦' ? (
          <span key={i} className="red">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function HandView({ hand, showHcp = false }: { hand: Hand; showHcp?: boolean }) {
  return (
    <div className="hand">
      {SUITS.map((s) => {
        const cards = suitCards(hand, s);
        return (
          <div className="suit-row" key={s}>
            <span className={`suit-sym ${red(s) ? 'red' : 'black'}`}>{SUIT_SYMBOL[s]}</span>
            <span className="ranks">{cards.length ? cards.map((c) => (c.rank === 10 ? '10' : rankChar(c.rank))).join(' ') : '—'}</span>
          </div>
        );
      })}
      {showHcp && <div className="hand-meta">{hcp(hand)} HCP</div>}
    </div>
  );
}

export function CallText({ call }: { call: Call }) {
  if (call.type !== 'bid') return <span className="call-word">{callLabel(call)}</span>;
  return (
    <span className="call-bid">
      {call.level}
      {call.strain === 'N' ? 'NT' : <SuitSym s={call.strain} />}
    </span>
  );
}

const TABLE_ORDER: Seat[] = ['W', 'N', 'E', 'S'];

export function AuctionTable({ auction, me = 'S', pending = true }: { auction: Auction; me?: Seat; pending?: boolean }) {
  const offset = TABLE_ORDER.indexOf(auction.dealer);
  const cells: (Call | null | 'q')[] = [...Array(offset).fill(null), ...auction.calls];
  if (pending) cells.push('q');
  const rows: (Call | null | 'q')[][] = [];
  for (let i = 0; i < cells.length; i += 4) rows.push(cells.slice(i, i + 4));
  return (
    <table className="auction">
      <thead>
        <tr>
          {TABLE_ORDER.map((s) => (
            <th key={s} className={s === me ? 'me' : ''}>
              {s === me ? 'You' : s === nextSeat(me, 2) ? 'Partner' : s === nextSeat(me) ? 'LHO' : 'RHO'}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {[0, 1, 2, 3].map((j) => (
              <td key={j}>{r[j] === 'q' ? <span className="q">?</span> : r[j] ? <CallText call={r[j] as Call} /> : ''}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BiddingBox({ auction, onCall, disabled }: { auction: Auction; onCall: (c: Call) => void; disabled?: boolean }) {
  const [level, setLevel] = useState<number | null>(null);
  const minLegalLevel = [1, 2, 3, 4, 5, 6, 7].find((l) => STRAINS.some((s) => isLegal(auction, bid(l, s)))) ?? 8;
  return (
    <div className={`bidbox ${disabled ? 'disabled' : ''}`}>
      <div className="levels">
        {[1, 2, 3, 4, 5, 6, 7].map((l) => (
          <button key={l} className={level === l ? 'sel' : ''} disabled={disabled || l < minLegalLevel} onClick={() => setLevel(l)}>
            {l}
          </button>
        ))}
      </div>
      <div className="strains">
        {STRAINS.map((s) => {
          const ok = level !== null && isLegal(auction, bid(level, s));
          return (
            <button
              key={s}
              disabled={disabled || !ok}
              onClick={() => {
                onCall(bid(level!, s));
                setLevel(null);
              }}
            >
              {s === 'N' ? 'NT' : <SuitSym s={s} />}
            </button>
          );
        })}
      </div>
      <div className="specials">
        <button className="pass" disabled={disabled} onClick={() => onCall(PASS)}>
          Pass
        </button>
        <button className="dbl" disabled={disabled || !isLegal(auction, DBL)} onClick={() => onCall(DBL)}>
          Dbl
        </button>
        <button className="rdbl" disabled={disabled || !isLegal(auction, RDBL)} onClick={() => onCall(RDBL)}>
          Rdbl
        </button>
      </div>
    </div>
  );
}
