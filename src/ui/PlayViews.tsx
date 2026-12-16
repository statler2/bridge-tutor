// Card-play items: opening leads, declarer puzzles and whole hands against robot defenders.
// All solving runs in the play worker (engine/play/client.ts), so the UI stays responsive.
import { ReadMore } from './Explainers';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Card, type Deal, type Hand, type Seat, SEAT_NAME, SUITS, SUIT_SYMBOL, cardLabel, rankChar, sameCard, sameSide, suitCards } from '../engine/cards';
import type { LeadItem, PlayItem } from '../content/play';
import { SKILL_BY_ID } from '../content/skills';
import { run } from '../engine/play/client';
import type { CardValue } from '../engine/play/dds';
import { type PlayState, isOver, legalFor, play, positionOf, remaining, score, toMove, tricksOf, undoTo } from '../engine/play/game';
import { AuctionTable, HandView, Rich, SuitSym } from './components/Cards';
import type { Outcome } from './ItemView';

const rankText = (r: number) => (r === 10 ? '10' : rankChar(r));
const cardText = (c: Card) => `${SUIT_SYMBOL[c.suit]}${rankText(c.rank)}`;
const isRed = (c: Card) => c.suit === 'H' || c.suit === 'D';

function CardFace({ card, dim }: { card: Card; dim?: boolean }) {
  return (
    <span className={`card-face ${isRed(card) ? 'red' : 'black'} ${dim ? 'dim' : ''}`}>
      <span>{rankText(card.rank)}</span>
      <span>{SUIT_SYMBOL[card.suit]}</span>
    </span>
  );
}

/** A hand laid out by suit, with each card a button when it can be played. */
function TapHand({
  hand,
  playable,
  onPlay,
  marks,
}: {
  hand: Hand;
  playable?: Card[];
  onPlay?: (c: Card) => void;
  marks?: (c: Card) => string;
}) {
  return (
    <div className="hand tap-hand">
      {SUITS.map((s) => {
        const cards = suitCards(hand, s);
        return (
          <div className="suit-row" key={s}>
            <span className={`suit-sym ${s === 'H' || s === 'D' ? 'red' : 'black'}`}>{SUIT_SYMBOL[s]}</span>
            <span className="ranks">
              {cards.length
                ? cards.map((c) => {
                    const can = !!onPlay && !!playable?.some((p) => sameCard(p, c));
                    return (
                      <button
                        key={c.rank}
                        className={`pc ${can ? 'can' : ''} ${marks?.(c) ?? ''}`}
                        disabled={!can}
                        onClick={() => can && onPlay!(c)}
                        aria-label={cardLabel(c)}
                      >
                        {rankText(c.rank)}
                      </button>
                    );
                  })
                : '—'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** The four hands as a compass diagram. */
export function DealDiagram({ deal, labels }: { deal: Deal; labels?: Partial<Record<Seat, string>> }) {
  const box = (s: Seat) => (
    <div className={`dd-${s}`}>
      <div className="hand-label">{labels?.[s] ?? SEAT_NAME[s]}</div>
      <HandView hand={deal[s]} />
    </div>
  );
  return (
    <div className="deal-diagram">
      {box('N')}
      {box('W')}
      {box('E')}
      {box('S')}
    </div>
  );
}

// ---------------------------------------------------------------------------------------
// Opening leads

export function LeadView({ item, onDone }: { item: LeadItem; onDone: (o: Outcome) => void }) {
  const [chosen, setChosen] = useState<Card | null>(null);
  const [showAll, setShowAll] = useState(false);
  const best = Math.max(...item.results.map((r) => r.defence));
  const valueOf = (c: Card) => item.results.find((r) => sameCard(r.card, c))!.defence;
  const correct = chosen ? valueOf(chosen) === best : false;
  const c = item.contract;
  const contractText = `${c.level}${SUIT_SYMBOL[c.strain]}${c.doubled === 2 ? 'XX' : c.doubled ? 'X' : ''}`;
  // one entry per suit: each distinct result in it
  const bySuit = SUITS.map((s) => ({
    s,
    cards: item.results.filter((r) => r.card.suit === s).sort((a, b) => b.card.rank - a.card.rank),
  })).filter((x) => x.cards.length);

  return (
    <div className="item">
      <div className="tag">{SKILL_BY_ID[item.skill]?.name ?? item.skill}</div>
      <p className="question">
        <Rich text={`East declares ${contractText}. You are on lead — choose your card.`} />
      </p>
      <AuctionTable auction={item.auction} pending={false} />
      <TapHand
        hand={item.deal.S}
        playable={chosen ? [] : item.deal.S}
        onPlay={chosen ? undefined : setChosen}
        marks={(card) => (chosen && sameCard(card, chosen) ? (correct ? 'right' : 'wrong') : '')}
      />
      {chosen && (
        <div className={`feedback ${correct ? 'ok' : 'bad'}`}>
          <p>
            <strong>{correct ? 'Good lead. ' : 'Not the best lead. '}</strong>
            <Rich
              text={`After ${cardText(chosen)} the defence takes ${valueOf(chosen)} trick${valueOf(chosen) === 1 ? '' : 's'} with best play (${item.setting} beat${item.setting === 1 ? 's' : ''} it); the best lead${item.results.filter((r) => r.defence === best).length > 1 ? 's take' : ' takes'} ${best}.`}
            />
          </p>
          <p>
            <strong>Textbook: </strong>
            <Rich text={item.standard.reason} />
          </p>
          <div className="lead-table">
            {bySuit.map(({ s, cards }) => (
              <div key={s} className="lead-row">
                <SuitSym s={s} />
                {cards.map((r) => (
                  <span key={r.card.rank} className={`lead-cell ${r.defence === best ? 'best' : r.defence >= item.setting ? 'sets' : ''}`}>
                    {rankText(r.card.rank)}
                    <sub>{r.defence}</sub>
                  </span>
                ))}
              </div>
            ))}
            <p className="muted small">Defensive tricks after each lead, double dummy. Green = best.</p>
          </div>
          <button className="link" onClick={() => setShowAll((x) => !x)}>
            {showAll ? 'Hide' : 'Show'} all four hands
          </button>
          {showAll && <DealDiagram deal={item.deal} labels={{ S: 'You (South)', E: 'East (declarer)' }} />}
        </div>
      )}
      {chosen && !correct && <ReadMore skill={item.skill} />}
      {chosen && (
        <button className="primary next" onClick={() => onDone({ correct })}>
          Continue
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------
// Declarer play: puzzles (double-dummy defenders) and whole hands (robot defenders)

interface Review {
  /** index into played → DD tricks lost by that NS card (0 = fine), for NS cards with a real choice */
  cost: Record<number, number>;
  done: boolean;
}

export function PlayView({ item, onDone }: { item: PlayItem; onDone: (o: Outcome) => void }) {
  const initial = useMemo<PlayState>(
    () => ({ deal: item.deal, trump: item.trump, declarer: item.declarer, leader: item.leader, played: item.start }),
    [item],
  );
  const [st, setSt] = useState<PlayState>(initial);
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState<CardValue[] | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [helped, setHelped] = useState(false); // used undo or a hint
  const [attempts, setAttempts] = useState(1);
  const [firstResult, setFirstResult] = useState<boolean | null>(null);
  const [claimed, setClaimed] = useState<number | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [showDeal, setShowDeal] = useState(false);
  const token = useRef(0);
  const puzzle = item.mode === 'puzzle';
  const skill = SKILL_BY_ID[item.skill]?.name ?? item.skill;

  const total = item.deal.N.length;
  const sc = score(st);
  const declTricks = sc.declarer + (claimed ?? 0);
  const defTricks = sc.defence + (claimed !== null ? total - sc.declarer - sc.defence - claimed : 0);
  const over = isOver(st) || claimed !== null;
  // puzzles stop as soon as the outcome is settled
  const settled = puzzle && (sc.declarer >= item.target || sc.defence > total - item.target);
  const finished = over || settled;
  const success = declTricks >= item.target;
  const mover = toMove(st);
  const userTurn = !finished && (mover === 'N' || mover === 'S');

  // robot defenders
  useEffect(() => {
    if (finished || userTurn) return;
    const my = ++token.current;
    setThinking(true);
    const startedAt = performance.now();
    const job = puzzle ? run('ddDefend', st) : run('defend', st, item.contract!, item.auction);
    job
      .then((card) => {
        const wait = Math.max(0, (tricksOf(st).current.cards.length === 0 ? 650 : 400) - (performance.now() - startedAt));
        setTimeout(() => {
          if (token.current !== my) return;
          setThinking(false);
          setSt((s) => (s === st ? play(s, card) : s));
        }, wait);
      })
      .catch((e) => {
        console.error(e);
        if (token.current === my) setThinking(false);
      });
    return () => {
      token.current++;
    };
  }, [st, finished, userTurn, puzzle, item]);

  // record the first attempt's result
  useEffect(() => {
    if (finished && firstResult === null) setFirstResult(success && !helped);
  }, [finished, firstResult, success, helped]);

  const userPlay = (c: Card) => {
    if (!userTurn) return;
    setHint(null);
    setSt(play(st, c));
  };

  const doUndo = () => {
    token.current++;
    setThinking(false);
    setHint(null);
    setHelped(true);
    setSt((s) => {
      const back = undoTo(s, ['N', 'S']);
      return back.played.length < item.start.length ? s : back;
    });
  };

  const doHint = () => {
    if (hintBusy) return;
    setHintBusy(true);
    setHelped(true);
    run('analyse', positionOf(st))
      .then((v) => setHint(v))
      .catch(console.error)
      .finally(() => setHintBusy(false));
  };

  const doClaim = () => {
    token.current++;
    setThinking(false);
    // the solver counts the trick in progress too
    run('solve', positionOf(st)).then(setClaimed).catch(console.error);
  };

  const retry = () => {
    token.current++;
    setThinking(false);
    setHint(null);
    setClaimed(null);
    setReview(null);
    setAttempts((a) => a + 1);
    setSt(initial);
  };

  // trick-by-trick review: the double-dummy cost of each declarer-side card
  const startReview = async () => {
    const cost: Record<number, number> = {};
    setReview({ cost, done: false });
    for (let i = item.start.length; i < st.played.length; i++) {
      const p = st.played[i];
      if (p.seat !== 'N' && p.seat !== 'S') continue;
      const before: PlayState = { ...st, played: st.played.slice(0, i) };
      if (legalFor(before).length < 2) continue;
      const vals = await run('analyse', positionOf(before));
      const best = Math.max(...vals.map((v) => v.ns));
      const mine = vals.find((v) => sameCard(v.card, p.card))!.ns;
      cost[i] = best - mine;
      setReview({ cost: { ...cost }, done: false });
    }
    setReview({ cost: { ...cost }, done: true });
  };

  const rest = remaining(st);
  const { done, current } = tricksOf(st);
  const shown = current.cards.length ? current.cards : done.length ? done[done.length - 1].cards : [];
  const shownIsOld = !current.cards.length;
  const legal = userTurn ? legalFor(st) : [];
  const hintBest = hint ? Math.max(...hint.map((h) => h.ns)) : null;
  const hintMark = (c: Card) => (hint && hint.some((h) => h.ns === hintBest && sameCard(h.card, c)) ? 'hint' : '');
  const reveal = finished;
  const lastTrickWinner = done.length && shownIsOld ? done[done.length - 1].winner : undefined;

  const seatBox = (s: Seat) => (
    <div className={`opp opp-${s} ${mover === s && !finished ? 'to-move' : ''}`}>
      <div className="hand-label">
        {SEAT_NAME[s]}
        {mover === s && thinking ? ' …' : ''}
      </div>
      {reveal && rest[s].length ? <HandView hand={rest[s]} /> : <div className="opp-count">{rest[s].length} cards</div>}
    </div>
  );

  const trickSpot = (s: Seat) => {
    const p = shown.find((x) => x.seat === s);
    return <div className={`spot spot-${s} ${lastTrickWinner === s ? 'won' : ''}`}>{p && <CardFace card={p.card} dim={shownIsOld} />}</div>;
  };

  return (
    <div className="item play">
      <div className="tag">{skill}</div>
      {item.title && <h3 className="puzzle-title">{item.title}</h3>}
      <div className="play-head">
        <span>
          <Rich text={`${item.contractText} by South`} />
        </span>
        <span className="tally">
          You {declTricks} · Them {defTricks} · need {item.target}
        </span>
      </div>
      {item.intro && (
        <p className="intro">
          <Rich text={item.intro} />
        </p>
      )}
      {item.auction && !puzzle && (
        <details className="auction-details">
          <summary>Auction</summary>
          <AuctionTable auction={item.auction} pending={false} />
        </details>
      )}

      <div className="table">
        <div className="seat-N">
          <div className="hand-label">North (dummy){mover === 'N' && userTurn ? ' — your play' : ''}</div>
          <TapHand hand={rest.N} playable={mover === 'N' ? legal : []} onPlay={userPlay} marks={mover === 'N' ? hintMark : undefined} />
        </div>
        <div className="mid">
          {seatBox('W')}
          <div className="trick">
            {trickSpot('N')}
            {trickSpot('W')}
            {trickSpot('E')}
            {trickSpot('S')}
          </div>
          {seatBox('E')}
        </div>
        <div className="seat-S">
          <div className="hand-label">South (you){mover === 'S' && userTurn ? ' — your play' : ''}</div>
          <TapHand hand={rest.S} playable={mover === 'S' ? legal : []} onPlay={userPlay} marks={mover === 'S' ? hintMark : undefined} />
        </div>
      </div>

      {!finished && (
        <div className="play-tools">
          {(puzzle ? !!item.hint : true) && (
            <button onClick={puzzle ? () => setShowHelp(true) : doHint} disabled={hintBusy || (!puzzle && !userTurn)}>
              {hintBusy ? 'Thinking…' : 'Hint'}
            </button>
          )}
          <button onClick={doUndo} disabled={!st.played.some((p, i) => i >= item.start.length && (p.seat === 'N' || p.seat === 'S'))}>
            Undo
          </button>
          {!puzzle && (
            <button onClick={doClaim} disabled={st.played.length - item.start.length < 4}>
              Claim
            </button>
          )}
        </div>
      )}
      {!finished && showHelp && item.hint && (
        <div className="feedback">
          <Rich text={item.hint} />
        </div>
      )}
      {hint && !finished && (
        <div className="feedback">
          <Rich
            text={`Best double dummy: ${hint
              .filter((h) => h.ns === hintBest)
              .map((h) => cardText(h.card))
              .join(' ')} (marked). Hints and undo mean this hand counts as practice.`}
          />
        </div>
      )}

      {finished && (
        <div className={`feedback ${success ? 'ok' : 'bad'}`}>
          <p>
            <strong>{success ? (puzzle ? 'Solved. ' : 'Made it. ') : puzzle ? 'Not this time. ' : 'Down. '}</strong>
            {claimed !== null && `You claimed: ${claimed} more trick${claimed === 1 ? '' : 's'} with best play from here. `}
            {puzzle
              ? `You needed ${item.target} trick${item.target === 1 ? '' : 's'} and took ${declTricks}${settled && !over ? ' (settled)' : ''}.`
              : `${declTricks} tricks; ${item.contractText.replace(/X+$/, '')} needs ${item.target}. Double dummy the contract makes ${item.ddTricks}.`}
            {helped && success ? ' (With help — it counts as practice.)' : ''}
            {attempts > 1 && firstResult === false ? ' Retries are practice; the first attempt is what counts.' : ''}
          </p>
          {puzzle && item.solution && showSolution && (
            <p>
              <Rich text={item.solution} />
            </p>
          )}
          <div className="link-row">
            {puzzle && item.solution && !showSolution && (
              <button className="link" onClick={() => setShowSolution(true)}>
                Show the solution
              </button>
            )}
            {!puzzle && !review && (
              <button className="link" onClick={startReview}>
                Review my play
              </button>
            )}
            <button className="link" onClick={() => setShowDeal((x) => !x)}>
              {showDeal ? 'Hide' : 'Show'} the full deal
            </button>
          </div>
          {review && <ReviewList st={st} startIndex={item.start.length} review={review} />}
          {showDeal && <DealDiagram deal={item.deal} labels={{ S: 'South (you)', N: 'North (dummy)' }} />}
        </div>
      )}
      {finished && (
        <div className="play-tools">
          {puzzle && !success && <button onClick={retry}>Try again</button>}
          <button className="primary next" onClick={() => onDone({ correct: firstResult ?? (success && !helped) })}>
            Continue
          </button>
        </div>
      )}
    </div>
  );
}

function ReviewList({ st, startIndex, review }: { st: PlayState; startIndex: number; review: Review }) {
  const { done, current } = tricksOf(st);
  const tricks = current.cards.length ? [...done, current] : done;
  const mistakes = Object.values(review.cost).filter((c) => c > 0).length;
  return (
    <div className="review">
      <p className="muted small">
        {review.done
          ? mistakes
            ? `${mistakes} card${mistakes > 1 ? 's' : ''} cost a trick or more against best defence (marked red, with the cost).`
            : 'Every card you played kept the maximum number of tricks double dummy.'
          : 'Analysing…'}
      </p>
      {tricks.map((t, k) => (
        <div className="review-trick" key={k}>
          <span className="muted">{k + 1}.</span>
          {t.cards.map((p, j) => {
            const i = k * 4 + j;
            const cost = review.cost[i];
            const ns = p.seat === 'N' || p.seat === 'S';
            return (
              <span key={i} className={`rv ${ns ? 'ns' : ''} ${cost > 0 ? 'bad' : ''} ${i < startIndex ? 'pre' : ''}`}>
                <small>{p.seat}</small>
                <Rich text={cardText(p.card)} />
                {cost > 0 && <sup>−{cost}</sup>}
              </span>
            );
          })}
          {t.winner && <span className="muted small">→ {t.winner}{sameSide(t.winner, st.declarer) ? ' ✓' : ''}</span>}
        </div>
      ))}
    </div>
  );
}
