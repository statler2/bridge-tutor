// Milestone 4 screens: the yes / some / no convention check, its results, lessons and the
// convention card (switch conventions on and off).
import { useState } from 'react';
import { BASELINE_INFO, type ConvStatus, CONVENTION_BY_ID, OPTIONAL_INFO, PROBE_SIZE, type SelfRating } from '../content/conventions';
import { useStore } from '../state/store';

const SELF_LABEL: Record<SelfRating, string> = { yes: 'Yes', some: 'Some', no: 'No' };
const STATUS_LABEL: Record<ConvStatus, string> = { on: 'On', off: 'Off', learn: 'To learn' };

function Topbar({ title, back }: { title: string; back: () => void }) {
  return (
    <div className="topbar">
      <button className="ghost" onClick={back}>
        ‹ Back
      </button>
      <h2>{title}</h2>
    </div>
  );
}

/** Step 1: the user says up front which conventions they know. */
export function ConventionCheck({
  back,
  start,
  skip,
  choose,
}: {
  back: () => void;
  start: (self: Record<string, SelfRating>) => void;
  skip: () => void;
  /** go straight to the convention card and pick conventions without the check */
  choose: () => void;
}) {
  const saved = useStore((s) => s.selfRatings);
  const [self, setSelf] = useState<Record<string, SelfRating>>(saved);
  const answered = OPTIONAL_INFO.filter((c) => self[c.id]).length;
  const questions = OPTIONAL_INFO.reduce((t, c) => t + (self[c.id] ? PROBE_SIZE[self[c.id]] : 0), 0);
  return (
    <div className="screen conv-check">
      <Topbar title="Your conventions" back={back} />
      <section className="card">
        <p className="lead-in">
          Do you already play these? Tap <b>Yes</b> if you know it well, <b>Some</b> if you know roughly how it works, or <b>No</b> if it’s new
          to you.
        </p>
        <p className="muted">
          I’ll check each Yes or Some with a couple of quick questions. If you get them right, the convention is switched on. If it’s
          new to you, or the questions catch you out, it becomes a short lesson.
        </p>
      </section>
      <section className="card conv-list">
        {OPTIONAL_INFO.map((c) => (
          <div className="conv-row" key={c.id}>
            <div className="conv-text">
              <span className="conv-name">{c.name}</span>
              <span className="muted">{c.blurb}</span>
            </div>
            <div className="seg" role="radiogroup" aria-label={c.name}>
              {(['yes', 'some', 'no'] as SelfRating[]).map((r) => (
                <button
                  key={r}
                  role="radio"
                  aria-checked={self[c.id] === r}
                  className={self[c.id] === r ? `sel ${r}` : ''}
                  onClick={() => setSelf((s) => ({ ...s, [c.id]: r }))}
                >
                  {SELF_LABEL[r]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <button className="primary" disabled={answered < OPTIONAL_INFO.length} onClick={() => start(self)}>
        {answered < OPTIONAL_INFO.length
          ? `Answer all ${OPTIONAL_INFO.length} (${answered} done)`
          : questions
            ? `Start check · ${questions} question${questions > 1 ? 's' : ''}`
            : 'Continue to lessons'}
      </button>
      <button className="link light" onClick={choose}>
        Skip the check and choose conventions myself
      </button>
      <button className="link light" onClick={skip}>
        Skip for now (keep just the standard system)
      </button>
    </div>
  );
}

/** Step 2: what got switched on and what becomes a lesson. */
export function ConventionResults({ openLesson, done }: { openLesson: (id: string) => void; done: () => void }) {
  const status = useStore((s) => s.conventions);
  const self = useStore((s) => s.selfRatings);
  const on = OPTIONAL_INFO.filter((c) => status[c.id] === 'on');
  const learn = OPTIONAL_INFO.filter((c) => status[c.id] === 'learn');
  return (
    <div className="screen conv-results">
      <section className="card">
        <h2>Convention check done</h2>
        {on.length > 0 && (
          <>
            <h3 className="sec">Switched on</h3>
            <ul className="plain">
              {on.map((c) => (
                <li key={c.id}>✓ {c.name}</li>
              ))}
            </ul>
            <p className="muted">These now appear in your sessions, and your robot partner plays them.</p>
          </>
        )}
        {learn.length > 0 && (
          <>
            <h3 className="sec">Lessons to do</h3>
            <ul className="plain">
              {learn.map((c) => (
                <li key={c.id}>
                  <button className="link" onClick={() => openLesson(c.id)}>
                    {c.name}
                  </button>
                  <span className="muted"> {self[c.id] === 'no' ? '· new to you' : '· worth a refresher'}</span>
                </li>
              ))}
            </ul>
            <p className="muted">Each lesson takes a couple of minutes. The convention switches on once you’ve done it.</p>
          </>
        )}
      </section>
      {learn.length > 0 && (
        <button className="primary" onClick={() => openLesson(learn[0].id)}>
          Start first lesson: {learn[0].name}
        </button>
      )}
      <button className={learn.length ? 'link light' : 'primary'} onClick={done}>
        {learn.length ? 'Later' : 'Done'}
      </button>
    </div>
  );
}

/** A short lesson, then "turn it on and practise". */
export function LessonView({ id, back, practise }: { id: string; back: () => void; practise: () => void }) {
  const c = CONVENTION_BY_ID[id];
  const status = useStore((s) => s.conventions[id]);
  if (!c?.lesson) return null;
  const l = c.lesson;
  return (
    <div className="screen lesson">
      <Topbar title={c.name} back={back} />
      <section className="card">
        <p className="lead-in">{l.intro}</p>
        <h3 className="sec">The agreements</h3>
        <ul className="points">
          {l.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <h3 className="sec">Example</h3>
        <p className="auction-line">{l.example.auction}</p>
        <p>{l.example.text}</p>
      </section>
      <button className="primary" onClick={practise}>
        {status === 'on' ? 'Practise 3 problems' : 'Switch it on and practise 3 problems'}
      </button>
    </div>
  );
}

/** The convention card: every convention with an on/off switch. */
export function ConventionCard({ back, openLesson, rerun }: { back: () => void; openLesson: (id: string) => void; rerun: () => void }) {
  const status = useStore((s) => s.conventions);
  const setConvention = useStore((s) => s.setConvention);
  const baseOn = (id: string) => status[id] !== 'off';
  return (
    <div className="screen conv-card">
      <Topbar title="Convention card" back={back} />
      <p className="card-note">
        Switch on the conventions you and your partner play. Your robot partner plays them, and their problems appear in your sessions. Each
        has a short lesson if you want a refresher.
      </p>
      <section className="card conv-list">
        <h3 className="sec">Extra conventions</h3>
        {OPTIONAL_INFO.map((c) => {
          const st: ConvStatus = status[c.id] ?? 'off';
          return (
            <div className="conv-row" key={c.id}>
              <div className="conv-text">
                <span className="conv-name">
                  {c.name} {st === 'learn' && <span className="chip">{STATUS_LABEL.learn}</span>}
                </span>
                <span className="muted">{c.blurb}</span>
                <button className="link small" onClick={() => openLesson(c.id)}>
                  {st === 'learn' ? 'Start lesson' : 'Read lesson'}
                </button>
              </div>
              <Switch label={c.name} on={st === 'on'} set={(v) => setConvention(c.id, v ? 'on' : 'off')} />
            </div>
          );
        })}
      </section>
      <section className="card conv-list">
        <h3 className="sec">Standard system</h3>
        {BASELINE_INFO.map((c) => (
          <div className="conv-row" key={c.id}>
            <div className="conv-text">
              <span className="conv-name">{c.name}</span>
              <span className="muted">{c.blurb}</span>
            </div>
            <Switch label={c.name} on={baseOn(c.id)} set={(v) => setConvention(c.id, v ? 'on' : 'off')} />
          </div>
        ))}
        <p className="muted">Switching a convention off means your robot partner stops using it and the bidding problems follow suit.</p>
      </section>
      <button onClick={rerun}>Redo the convention check</button>
    </div>
  );
}

function Switch({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={on ? 'switch on' : 'switch'} onClick={() => set(!on)}>
      <span />
    </button>
  );
}
