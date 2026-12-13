import { useState } from 'react';
import type { Item } from '../content/items';
import { meaningOf } from '../content/items';
import { SKILL_BY_ID } from '../content/skills';
import { type Call, sameCall } from '../engine/auction';
import { hcp, pattern } from '../engine/cards';
import { AuctionTable, BiddingBox, CallText, HandView, Rich } from './components/Cards';
import { AuctionPlay, ExplainView, SpotView } from './AuctionViews';
import { LeadView, PlayView } from './PlayViews';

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
        {answered && (
          <div className={`feedback ${answered.correct ? 'ok' : 'bad'}`}>
            <strong>{answered.correct ? 'Correct.' : 'Not quite.'}</strong> <Rich text={item.explain} />
          </div>
        )}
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
      {answered && (
        <div className={`feedback ${answered.correct ? 'ok' : 'bad'}`}>
          <p>
            <strong>{answered.correct ? 'Correct: ' : 'System call: '}</strong>
            <CallText call={item.answer} /> — <Rich text={item.meaning} />
            {item.forcing && <em> ({item.forcing})</em>}
          </p>
          {!answered.correct && chosen && (
            <p>
              You bid <CallText call={chosen} />
              {alt ? (
                <>
                  , which the system also allows here (<Rich text={alt.meaning} />) but ranks lower.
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
          <p className="facts">
            Your hand: {hcp(item.hand)} HCP, {pattern(item.hand).join('-')} shape.
          </p>
        </div>
      )}
      {next}
    </div>
  );
}
