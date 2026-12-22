import { useState } from 'react';
import type { Item } from '../content/items';
import { meaningOf } from '../content/items';
import { SKILL_BY_ID } from '../content/skills';
import { SYSTEM_NAME, baseSystem } from '../content/conventions';
import { useStore } from '../state/store';
import { type Call, sameCall } from '../engine/auction';
import { hcp, pattern } from '../engine/cards';
import { AuctionTable, BiddingBox, CallText, DontKnow, HandView, Rich } from './components/Cards';
import { AuctionPlay, ExplainView, SpotView } from './AuctionViews';
import { LeadView, PlayView } from './PlayViews';
import { ReadMore, WhyPanel } from './Explainers';

export interface Outcome {
  correct: boolean;
}

/** Renders one practice item and reports the outcome once the user moves on. */
export function ItemView({ item, onDone }: { item: Item; onDone: (o: Outcome) => void }) {
  if (item.kind === 'auction') return <AuctionPlay item={item} onDone={onDone} />;
  if (item.kind === 'explain') return <ExplainView item={item} onDone={onDone} />;
  if (item.kind === 'spot') return <SpotView item={item} onDone={onDone} />;
  if (item.kind === 'lead') return <LeadView item={item} onDone={onDone} />;
  if (item.kind === 'play') return <PlayView item={item} onDone={onDone} />;
  return <SimpleItem item={item} onDone={onDone} />;
}

function SimpleItem({ item, onDone }: { item: Exclude<Item, { kind: 'auction' | 'explain' | 'spot' | 'lead' | 'play' }>; onDone: (o: Outcome) => void }) {
  const system = SYSTEM_NAME[baseSystem(useStore((s) => s.conventions))];
  const [answered, setAnswered] = useState<{ correct: boolean; choice: number | Call } | null>(null);
  const skill = SKILL_BY_ID[item.skill]?.name ?? item.skill;

  const next = answered && (
    <button className="primary next" onClick={() => onDone({ correct: answered.correct })}>
      Continue
    </button>
  );

  if (item.kind === 'quiz' || item.kind === 'eval') {
    const choose = (i: number) => !answered && setAnswered({ correct: i === item.answer, choice: i });
    return (
      <div className="item">
        <div className="tag">{skill}</div>
        {item.kind === 'quiz' && item.auction && <div className="auction-line"><Rich text={item.auction} /></div>}
        {item.kind === 'eval' && <HandView hand={item.hand} />}
        <p className="question">
          <Rich text={item.question} />
        </p>
        <div className="options">
          {item.options.map((o, i) => {
            let cls = 'option';
            if (answered) {
              if (i === item.answer) cls += ' right';
              else if (i === answered.choice) cls += ' wrong';
            }
            return (
              <button key={i} className={cls} onClick={() => choose(i)}>
                <Rich text={o} />
              </button>
            );
          })}
        </div>
        {!answered && <DontKnow onClick={() => setAnswered({ correct: false, choice: -1 })} />}
        {answered && (
          <div className={`feedback ${answered.correct ? 'ok' : 'bad'}`}>
            <strong>{answered.correct ? 'Correct.' : answered.choice === -1 ? 'Here’s the answer.' : 'Not quite.'}</strong> <Rich text={item.explain} />
          </div>
        )}
        {answered && !answered.correct && <ReadMore skill={item.skill} />}
        {next}
      </div>
    );
  }

  // ---- call item ----
  const onCall = (c: Call) => {
    if (answered) return;
    const correct = sameCall(c, item.answer);
    setAnswered({ correct, choice: c });
  };
  const chosen = answered && typeof answered.choice !== 'number' ? (answered.choice as Call) : null;
  const theirMeaning = chosen && !answered!.correct ? meaningOf(item.auction, chosen) : null;
  const alt = chosen && item.alternatives.find((a) => sameCall(a.call, chosen));

  return (
    <div className="item">
      <div className="tag">{skill}</div>
      <p className="question">
        <Rich text={item.prompt} />
      </p>
      <AuctionTable auction={item.auction} pending={!answered} />
      <HandView hand={item.hand} />
      {!answered && <BiddingBox auction={item.auction} onCall={onCall} />}
      {!answered && <DontKnow onClick={() => setAnswered({ correct: false, choice: -1 })} />}
      {answered && (
        <div className={`feedback ${answered.correct ? 'ok' : 'bad'}`}>
          <p>
            <strong>{answered.correct ? 'Correct: ' : 'Book answer: '}</strong>
            <CallText call={item.answer} /> — {item.convention && <span className="chip conv">{item.convention}</span>} <Rich text={item.meaning} />
            {item.forcing && !item.meaning.toLowerCase().includes(item.forcing) && <em> ({item.forcing})</em>}
          </p>
          {!answered.correct && chosen && (
            <p>
              You bid <CallText call={chosen} />
              {alt ? (
                <>
                  . That is also playable here (<Rich text={alt.meaning} />), but the book answer above is the stronger choice.
                </>
              ) : theirMeaning ? (
                <>
                  , which would show: <Rich text={theirMeaning} />.
                </>
              ) : (
                '.'
              )}
            </p>
          )}
          {!answered.correct && (
            <p className="muted small">
              The book answer is what standard {system} bids with this hand, using the conventions switched on in your convention card.
            </p>
          )}
          <p className="facts">
            Your hand: {hcp(item.hand)} HCP, {pattern(item.hand).join('-')} shape.
          </p>
        </div>
      )}
      {answered && <WhyPanel auction={item.auction} hand={item.hand} answer={item.answer} mine={chosen} />}
      {answered && !answered.correct && <ReadMore skill={item.skill} nuance={item.nuance} />}
      {next}
    </div>
  );
}
