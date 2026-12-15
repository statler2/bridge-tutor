// "Why?" (what each bid in this spot needs, next to your hand's facts) and "Read more"
// (a short note on the topic, shown after a wrong answer).
import { useMemo } from 'react';
import { type Hand, SUITS, SUIT_SYMBOL, hcp, isBalanced, suitLength } from '../engine/cards';
import { type Auction, type Call, callKey } from '../engine/auction';
import { contextOptions } from '../engine/bidder';
import { noteFor } from '../content/notes';
import { CONVENTION_BY_ID } from '../content/conventions';
import type { Rule } from '../engine/system/types';
import { CallText, Rich } from './components/Cards';

/** Hand facts in plain words: points, suit lengths and shape. */
function handFacts(hand: Hand): string {
  const lens = SUITS.map((s) => `${suitLength(hand, s)}${SUIT_SYMBOL[s]}`).join(' ');
  return `${hcp(hand)} HCP · ${lens} · ${isBalanced(hand) ? 'balanced' : 'unbalanced'}`;
}

/** The convention's common name, when a rule belongs to one (e.g. "Strong 2♣"). */
const conventionName = (r: Rule) => (r.convention === 'core' ? null : (CONVENTION_BY_ID[r.convention]?.name ?? null));

interface Row {
  key: string;
  call: Call | null;
  lines: { meaning: string; convention: string | null; fits: boolean; fallback: boolean }[];
  book: boolean;
  yours: boolean;
}

export function WhyPanel({ auction, hand, answer, mine }: { auction: Auction; hand: Hand; answer: Call; mine?: Call | null }) {
  const opts = useMemo(() => contextOptions(auction, hand), [auction, hand]);
  const book = callKey(answer);
  const yours = mine ? callKey(mine) : null;
  // one row per call (a call can have more than one meaning here, e.g. two kinds of double)
  const rows = useMemo(() => {
    const byCall = new Map<string, Row>();
    opts.forEach((o, i) => {
      const k = o.call ? callKey(o.call) : `?${i}`;
      const isBook = k === book;
      if (isBook && !o.fits) return; // the book row shows only the meaning that applies
      if (!isBook && o.rule.priority <= 5 && k !== yours) return;
      let row = byCall.get(k);
      if (!row) byCall.set(k, (row = { key: k, call: o.call, lines: [], book: isBook, yours: k === yours }));
      if (isBook && row.lines.length) return;
      if (row.lines.some((l) => l.meaning === o.meaning)) return;
      row.lines.push({ meaning: o.meaning, convention: conventionName(o.rule), fits: o.fits, fallback: o.rule.priority <= 5 });
    });
    const all = [...byCall.values()];
    const fitsAny = (r: Row) => r.lines.some((l) => l.fits);
    // the book answer, then your bid, then other bids your hand allows, then a few it doesn't
    return [
      ...all.filter((r) => r.book),
      ...all.filter((r) => !r.book && r.yours),
      ...all.filter((r) => !r.book && !r.yours && fitsAny(r)),
      ...all.filter((r) => !r.book && !r.yours && !fitsAny(r)).slice(0, 5),
    ];
  }, [opts, book, yours]);
  if (!rows.length) return null;
  return (
    <details className="why">
      <summary>Why? What each bid here needs</summary>
      <p className="why-hand">
        <strong>Your hand:</strong> <Rich text={handFacts(hand)} />
      </p>
      <ul className="why-list">
        {rows.map((r) => (
          <li key={r.key} className={r.book ? 'book' : ''}>
            <span className="why-call">{r.call ? <CallText call={r.call} /> : '·'}</span>
            <span>
              {r.book && <strong>Book answer: </strong>}
              {!r.book && r.yours && <strong>Your bid: </strong>}
              {r.lines.map((l, i) => (
                <span key={i} className="why-line">
                  {i > 0 && <em> or </em>}
                  {l.convention && <span className="chip conv">{l.convention}</span>} <Rich text={l.meaning} />
                  {!r.book && (
                    <span className={`why-verdict ${l.fits ? 'fits' : ''}`}>
                      {!l.fits
                        ? ' — your hand doesn’t meet this.'
                        : l.fallback
                          ? ' — the fallback when nothing better fits.'
                          : ' — your hand qualifies too, but the book answer ranks higher.'}
                    </span>
                  )}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">The book answer is the highest-ranked bid whose requirements your hand meets. Labels name the convention a bid belongs to.</p>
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
