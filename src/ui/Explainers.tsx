// "Why?" (what each bid in this spot needs, next to your hand's facts) and "Read more"
// (a short note on the topic, shown after a wrong answer).
import { useMemo } from 'react';
import { type Hand, SUITS, SUIT_SYMBOL, hcp, isBalanced, suitLength } from '../engine/cards';
import { type Auction, type Call, callKey } from '../engine/auction';
import { contextOptions } from '../engine/bidder';
import { noteFor } from '../content/notes';
import { CallText, Rich } from './components/Cards';

/** Hand facts in plain words: points, suit lengths and shape. */
function handFacts(hand: Hand): string {
  const lens = SUITS.map((s) => `${suitLength(hand, s)}${SUIT_SYMBOL[s]}`).join(' ');
  return `${hcp(hand)} HCP · ${lens} · ${isBalanced(hand) ? 'balanced' : 'unbalanced'}`;
}

export function WhyPanel({ auction, hand, answer, mine }: { auction: Auction; hand: Hand; answer: Call; mine?: Call | null }) {
  const opts = useMemo(() => contextOptions(auction, hand), [auction, hand]);
  const book = callKey(answer);
  const yours = mine ? callKey(mine) : null;
  const isYours = (o: (typeof opts)[number]) => !!o.call && callKey(o.call) === yours;
  const rest = opts.filter((o) => !(o.call && callKey(o.call) === book) && (o.rule.priority > 5 || isYours(o)));
  // your bid first, then other bids your hand also allows, then a few it doesn't
  const others = [
    ...rest.filter(isYours),
    ...rest.filter((o) => !isYours(o) && o.fits),
    ...rest.filter((o) => !isYours(o) && !o.fits).slice(0, 5),
  ];
  if (!opts.length) return null;
  return (
    <details className="why">
      <summary>Why? What each bid here needs</summary>
      <p className="why-hand">
        <strong>Your hand:</strong> <Rich text={handFacts(hand)} />
      </p>
      {others.length > 0 && (
        <ul className="why-list">
          {others.map((o, i) => (
            <li key={i} className={`${o.fits ? 'fits' : ''} ${isYours(o) ? 'yours' : ''}`}>
              <span className="why-call">{o.call ? <CallText call={o.call} /> : '·'}</span>
              <span>
                {isYours(o) && <strong>Your bid: </strong>}
                <Rich text={o.meaning} />
                <span className="why-verdict">
                  {!o.fits
                    ? ' — your hand doesn’t meet this.'
                    : o.rule.priority <= 5
                      ? ' — the fallback when nothing better fits.'
                      : ' — your hand qualifies too, but the book answer ranks higher.'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">The book answer is the highest-ranked bid whose requirements your hand meets.</p>
    </details>
  );
}

export function ReadMore({ skill }: { skill: string }) {
  const note = noteFor(skill);
  if (!note) return null;
  return (
    <details className="why read-more">
      <summary>Read more: {note.title}</summary>
      <ul className="points">
        {note.points.map((p) => (
          <li key={p}>
            <Rich text={p} />
          </li>
        ))}
      </ul>
      {note.example && (
        <p>
          <strong>
            <Rich text={note.example.auction} />
          </strong>
          {' — '}
          <Rich text={note.example.text} />
        </p>
      )}
    </details>
  );
}
