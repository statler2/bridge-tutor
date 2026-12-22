import { useMemo, useState } from 'react';
import type { AuctionItem, ExplainItem, SpotItem } from '../content/auctions';
import { roleName } from '../content/auctions';
import { SKILL_BY_ID } from '../content/skills';
import type { Hand } from '../engine/cards';
import { SYSTEM_SHORT, baseSystem } from '../content/conventions';
import { useStore } from '../state/store';
import { type Auction, type Call, callLabel, contractLabel, finalContract, isComplete, nextToCall, sameCall } from '../engine/auction';
import { decide } from '../engine/robot';
import { ReadMore, WhyPanel } from './Explainers';
import { meaningOf } from '../content/items';
import { AuctionTable, BiddingBox, CallText, DontKnow, HandView, Rich, TwoHands } from './components/Cards';

type Done = (o: { correct: boolean }) => void;

// ---------- Whole auction ----------

interface Turn {
  index: number;
  mine: Call;
  system: Call;
  meaning: string;
  /** The auction before this call, for explaining the spot afterwards. */
  prefix: Auction;
  skill: string;
}

function robotsUntilSouth(a: Auction, item: AuctionItem): Auction {
  const next: Auction = { dealer: a.dealer, calls: [...a.calls] };
  while (!isComplete(next) && nextToCall(next) !== 'S' && next.calls.length < 48) {
    const seat = nextToCall(next);
    next.calls.push(decide(next, item.deal[seat]).call);
  }
  return next;
}

export function AuctionPlay({ item, onDone }: { item: AuctionItem; onDone: Done }) {
  const system = SYSTEM_SHORT[baseSystem(useStore((s) => s.conventions))];
  const [auction, setAuction] = useState<Auction>(() => robotsUntilSouth({ dealer: item.dealer, calls: [] }, item));
  const [turns, setTurns] = useState<Turn[]>([]);
  const [last, setLast] = useState<Turn | null>(null);
  const finished = isComplete(auction);

  const onCall = (c: Call) => {
    const sys = decide(auction, item.deal.S);
    const t: Turn = { index: auction.calls.length, mine: c, system: sys.call, meaning: sys.meaning, prefix: auction, skill: sys.skill };
    setTurns((x) => [...x, t]);
    setLast(t);
    setAuction(robotsUntilSouth({ dealer: auction.dealer, calls: [...auction.calls, c] }, item));
  };

  const systemAuction: Auction = { dealer: item.dealer, calls: item.system.map((s) => s.call) };
  const mine = finished ? finalContract(auction) : null;
  const sys = finalContract(systemAuction);
  const sameContract =
    (!mine && !sys) || (!!mine && !!sys && mine.level === sys.level && mine.strain === sys.strain && (mine.declarer === 'N' || mine.declarer === 'S') === (sys.declarer === 'N' || sys.declarer === 'S'));
  const allMatch = turns.every((t) => sameCall(t.mine, t.system));
  const correct = sameContract || allMatch;
  const missedSkills = [...new Set(turns.filter((t) => !sameCall(t.mine, t.system)).map((t) => t.skill))];
  const marks: Record<number, string> = {};
  if (finished) for (const t of turns) marks[t.index] = sameCall(t.mine, t.system) ? 'right' : 'wrong';

  return (
    <div className="item">
      <div className="tag">Whole auction</div>
      <p className="question">{item.prompt}</p>
      <AuctionTable auction={auction} pending={!finished} marks={marks} />
      {!finished && (
        <>
          <div className="robot-note">
            {last && !sameCall(last.mine, last.system) ? (
              <>
                The book bid here was <CallText call={last.system} /> — <Rich text={last.meaning} />
              </>
            ) : last ? (
              '✓ Same as the book bid.'
            ) : (
              ''
            )}
          </div>
          <HandView hand={item.deal.S} />
          <BiddingBox auction={auction} onCall={onCall} />
        </>
      )}
      {finished && (
        <>
          <TwoHands top={item.deal.N} bottom={item.deal.S} />
          <div className={`feedback ${correct ? 'ok' : 'bad'}`}>
            <p>
              <strong>You reached {contractLabel(mine)}.</strong> Bidding by the book (standard {system}) reaches {contractLabel(sys)}.
            </p>
            <div className="call-log">
              {turns.map((t, i) => (
                <TurnRow key={i} turn={t} hand={item.deal.S} />
              ))}
            </div>
          </div>
          {missedSkills.map((s) => (
            <ReadMore key={s} skill={s} />
          ))}
          <details className="sys-auction">
            <summary>The auction bid by the book</summary>
            <AuctionTable auction={systemAuction} pending={false} />
          </details>
          <button className="primary next" onClick={() => onDone({ correct })}>
            Continue
          </button>
        </>
      )}
    </div>
  );
}

/** One of your calls: a tick, or the book call with the learning point and what yours would have shown. */
function TurnRow({ turn: t, hand }: { turn: Turn; hand: Hand }) {
  const ok = sameCall(t.mine, t.system);
  const yours = useMemo(() => (ok ? null : meaningOf(t.prefix, t.mine)), [ok, t]);
  return (
    <div className="row">
      <span className={`mark ${ok ? 'ok' : 'bad'}`}>{ok ? '✓' : '✗'}</span>
      <div className="turn-body">
        {ok ? (
          <>
            You <CallText call={t.mine} /> — <Rich text={t.meaning} />
          </>
        ) : (
          <>
            You <CallText call={t.mine} /> · book <CallText call={t.system} />
            <span className="learn">
              <strong>Learning point:</strong> <Rich text={t.meaning} />
            </span>
            {yours && (
              <span className="learn">
                <strong>
                  Your <CallText call={t.mine} /> would show:
                </strong>{' '}
                <Rich text={yours} />
              </span>
            )}
            <WhyPanel auction={t.prefix} hand={hand} answer={t.system} mine={t.mine} />
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Explain the auction ----------

export function ExplainView({ item, onDone }: { item: ExplainItem; onDone: Done }) {
  const [choice, setChoice] = useState<number | null>(null);
  const marks = useMemo(() => ({ [item.auction.calls.length - 1]: 'hl' }), [item]);
  const correct = choice === item.answer;
  return (
    <div className="item">
      <div className="tag">Explain the auction · {SKILL_BY_ID[item.skill]?.name ?? item.skill}</div>
      <AuctionTable auction={item.auction} pending={false} marks={marks} />
      <HandView hand={item.deal.S} />
      <p className="question">
        <Rich text={item.question} />
      </p>
      <div className="options">
        {item.options.map((o, i) => {
          let cls = 'option';
          if (choice !== null) {
            if (i === item.answer) cls += ' right';
            else if (i === choice) cls += ' wrong';
          }
          return (
            <button key={i} className={cls} onClick={() => choice === null && setChoice(i)}>
              <Rich text={o} />
            </button>
          );
        })}
      </div>
      {choice === null && <DontKnow onClick={() => setChoice(-1)} />}
      {choice !== null && (
        <>
          <div className={`feedback ${correct ? 'ok' : 'bad'}`}>
            <strong>{correct ? 'Correct.' : choice === -1 ? 'Here’s the answer.' : 'Not quite.'}</strong> <Rich text={item.explain} />
          </div>
          {!correct && <ReadMore skill={item.skill} />}
          <button className="primary next" onClick={() => onDone({ correct })}>
            Continue
          </button>
        </>
      )}
    </div>
  );
}

// ---------- Spot the error ----------

export function SpotView({ item, onDone }: { item: SpotItem; onDone: Done }) {
  const system = SYSTEM_SHORT[baseSystem(useStore((s) => s.conventions))];
  const [pick, setPick] = useState<number | null>(null);
  const seatOf = (i: number) => (['N', 'E', 'S', 'W'] as const)[(['N', 'E', 'S', 'W'].indexOf(item.auction.dealer) + i) % 4];
  const ours = (i: number) => seatOf(i) === 'N' || seatOf(i) === 'S';
  const correct = pick === item.errorIndex;
  const marks: Record<number, string> = {};
  if (pick !== null) {
    marks[item.errorIndex] = 'wrong';
    if (!correct && pick >= 0) marks[pick] = 'hl';
  }
  const wrongCall = item.auction.calls[item.errorIndex];
  const who = roleName(seatOf(item.errorIndex));
  return (
    <div className="item">
      <div className="tag">Spot the error · {SKILL_BY_ID[item.skill]?.name ?? item.skill}</div>
      <p className="question">One call by your side breaks standard {system} agreements. Tap it.</p>
      <TwoHands top={item.deal.N} bottom={item.deal.S} />
      <AuctionTable
        auction={item.auction}
        pending={false}
        marks={marks}
        onCellClick={pick === null ? setPick : undefined}
        clickable={ours}
      />
      {pick === null && <DontKnow onClick={() => setPick(-1)} />}
      {pick !== null && (
        <>
          <div className={`feedback ${correct ? 'ok' : 'bad'}`}>
            <p>
              <strong>{correct ? 'Found it.' : pick === -1 ? 'Here it is.' : 'Not that one.'}</strong> The error is {who} {callLabel(wrongCall)}, which would show:{' '}
              <Rich text={item.wrongMeaning} />.
            </p>
            <p>
              Book bid: <CallText call={item.correct} /> — <Rich text={item.correctMeaning} />.
            </p>
            <p className="facts">
              This auction ended in {contractLabel(finalContract(item.auction))}; bidding by the book reaches {item.systemContract}.
            </p>
          </div>
          {!correct && <ReadMore skill={item.skill} />}
          <button className="primary next" onClick={() => onDone({ correct })}>
            Continue
          </button>
        </>
      )}
    </div>
  );
}
