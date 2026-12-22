// Milestone 4 screens: the yes / some / no convention check, its results, lessons and the
// convention card (switch conventions on and off).
import { useState } from 'react';
import {
  BASELINE_INFO,
  type BaseSystem,
  type ConvStatus,
  CONVENTION_BY_ID,
  OPTIONAL_INFO,
  PROBE_SIZE,
  type SelfRating,
  baseSystem,
  systemPatch,
} from '../content/conventions';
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

const SYSTEM_BLURB: Record<BaseSystem, string> = {
  '2/1': 'A new suit at the two level over 1♥/1♠ (like 1♠ – 2♣) shows 13+ and forces to game. 1NT over a major is forcing.',
  sayc: 'Standard American Yellow Card: a new suit at the two level shows 11+ and is forcing for one round, not to game. 1NT over a major is 6–10 and not forcing.',
};

/** Choose the base bidding system: 2/1 Game Force or SAYC. Takes effect straight away. */
export function SystemPicker() {
  const status = useStore((s) => s.conventions);
  const setConventions = useStore((s) => s.setConventions);
  const sys = baseSystem(status);
  return (
    <section className="card system-pick">
      <h3 className="sec">Base system</h3>
      <div className="seg wide" role="radiogroup" aria-label="Base system">
        {(['2/1', 'sayc'] as BaseSystem[]).map((v) => (
          <button key={v} role="radio" aria-checked={sys === v} className={sys === v ? 'sel yes' : ''} onClick={() => setConventions(systemPatch(v))}>
            {v === '2/1' ? '2/1 Game Force' : 'Standard American (SAYC)'}
          </button>
        ))}
      </div>
      <p className="muted">{SYSTEM_BLURB[sys]}</p>
    </section>
  );
}

/**
 * The convention check. Step 1: pick the conventions you (and your partner) play.
 * Step 2: for those, say up front how well you know each (yes / some / no); then quick
 * questions check the yes and some answers.
 */
export function ConventionCheck({
  back,
  start,
  skip,
}: {
  back: () => void;
  start: (self: Record<string, SelfRating>, chosen: string[]) => void;
  skip: () => void;
}) {
  const savedSelf = useStore((s) => s.selfRatings);
  const status = useStore((s) => s.conventions);
  const [step, setStep] = useState<'pick' | 'rate'>('pick');
  const [chosen, setChosen] = useState<Set<string>>(
    () => new Set(OPTIONAL_INFO.filter((c) => status[c.id] === 'on' || status[c.id] === 'learn').map((c) => c.id)),
  );
  const [self, setSelf] = useState<Record<string, SelfRating>>(savedSelf);
  const picked = OPTIONAL_INFO.filter((c) => chosen.has(c.id));
  const answered = picked.filter((c) => self[c.id]).length;
  const questions = picked.reduce((t, c) => t + (self[c.id] ? PROBE_SIZE[self[c.id]] : 0), 0);
  const toggle = (id: string, on: boolean) =>
    setChosen((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const ratingsFor = () => Object.fromEntries(picked.map((c) => [c.id, self[c.id]])) as Record<string, SelfRating>;

  if (step === 'pick')
    return (
      <div className="screen conv-check">
        <Topbar title="Your conventions" back={back} />
        <section className="card">
          <p className="lead-in">
            <b>Step 1 of 2.</b> Pick your base system, then the extra conventions you and your partner play, or want to play.
          </p>
          <p className="muted">Next you’ll tell me how well you know each one, and I’ll check with a couple of quick questions.</p>
        </section>
        <SystemPicker />
        <section className="card conv-list">
          {OPTIONAL_INFO.map((c) => (
            <div className="conv-row" key={c.id}>
              <div className="conv-text">
                <span className="conv-name">{c.name}</span>
                <span className="muted">{c.blurb}</span>
              </div>
              <Switch label={c.name} on={chosen.has(c.id)} set={(v) => toggle(c.id, v)} />
            </div>
          ))}
        </section>
        {picked.length ? (
          <button className="primary" onClick={() => setStep('rate')}>
            Next · {picked.length} convention{picked.length > 1 ? 's' : ''}
          </button>
        ) : (
          <button className="primary" onClick={() => start({}, [])}>
            Play none of them (base system only)
          </button>
        )}
        <button className="link light" onClick={skip}>
          Not now
        </button>
      </div>
    );

  return (
    <div className="screen conv-check">
      <Topbar title="Your conventions" back={() => setStep('pick')} />
      <section className="card">
        <p className="lead-in">
          <b>Step 2 of 2.</b> How well do you know each one? Tap <b>Yes</b> if you know it well, <b>Some</b> if you know roughly how it works,
          or <b>No</b> if it’s new to you.
        </p>
        <p className="muted">
          I’ll check each Yes or Some with a couple of quick questions. Get them right and it’s switched on straight away. Anything new to
          you, or that the questions catch you out on, becomes a short lesson first.
        </p>
      </section>
      <section className="card conv-list">
        {picked.map((c) => (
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
      <button className="primary" disabled={answered < picked.length} onClick={() => start(ratingsFor(), picked.map((c) => c.id))}>
        {answered < picked.length
          ? `Answer all ${picked.length} (${answered} done)`
          : questions
            ? `Start check · ${questions} question${questions > 1 ? 's' : ''}`
            : 'Continue to lessons'}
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
  // SAYC's 1NT response is never forcing, so the Forcing 1NT switch is hidden
  const sayc = baseSystem(status) === 'sayc';
  return (
    <div className="screen conv-card">
      <Topbar title="Convention card" back={back} />
      <p className="card-note">
        Switch on the conventions you and your partner play. Your robot partner plays them, and their problems appear in your sessions. Each
        has a short lesson if you want a refresher.
      </p>
      <SystemPicker />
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
        {BASELINE_INFO.filter((c) => !(sayc && c.id === 'forcing-1nt')).map((c) => (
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
