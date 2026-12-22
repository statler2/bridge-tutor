import { useEffect, useMemo, useRef, useState } from 'react';
import { type Planned, composeSession, lessonPractice, probeOutcome, probePlan } from './adaptive/composer';
import { levelName, START_RATING } from './adaptive/rating';
import { RatingInfo } from './ui/Explainers';
import { dueCards } from './adaptive/srs';
import { type Item, itemFromId } from './content/items';
import { isPlayHeavy } from './content/play';
import { run } from './engine/play/client';
import { SKILLS } from './content/skills';
import { type LevelCheck, overallRating, useStore } from './state/store';
import { addProfile, deleteProfile, renameProfile, switchProfile, useProfiles } from './state/profiles';
import { lastLevelCheck, levelCheckDue, refresherDue } from './adaptive/reminders';
import { ItemView } from './ui/ItemView';
import { ConventionCard, ConventionCheck, ConventionResults, LessonView } from './ui/ConventionViews';
import { CONVENTION_BY_ID, OPTIONAL_INFO, type SelfRating, SYSTEM_NAME, baseSystem, systemSubtitle } from './content/conventions';

export interface ItemResult {
  id: string;
  skill: string;
  correct: boolean;
}

type Screen =
  | { name: 'home' }
  | { name: 'session'; items: Planned[]; placement: boolean; onComplete?: (results: ItemResult[]) => void; daily?: SessionBase }
  | { name: 'progress' }
  | { name: 'settings' }
  | { name: 'conv-check' }
  | { name: 'conv-results' }
  | { name: 'level-result' }
  | { name: 'conv-card'; from?: 'home' | 'settings' }
  | { name: 'lesson'; id: string; from: 'home' | 'card' | 'results' };

/** Rebuild a problem from its id (play-heavy ones in the worker). */
const rebuild = (id: string, label = ''): Planned => ({
  label,
  build: () => (isPlayHeavy(id) ? (run('buildItem', id) as Promise<Item | null>) : itemFromId(id)),
  background: isPlayHeavy(id),
});

/** Where a daily session starts from: fresh, or part-way when resuming. */
interface SessionBase {
  done: number;
  score: number;
  answered: number;
}

/** `#item=<id>` opens a one-problem session (handy for sharing and testing a problem). */
function linkedItem(): Screen | null {
  const m = /^#item=(.+)$/.exec(location.hash);
  if (!m) return null;
  const id = decodeURIComponent(m[1]);
  return { name: 'session', placement: false, items: [rebuild(id, 'Building…')] };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => linkedItem() ?? { name: 'home' });
  const home = () => setScreen({ name: 'home' });
  const openLesson = (from: 'home' | 'card' | 'results') => (id: string) => setScreen({ name: 'lesson', id, from });
  return (
    <div className="app">
      {screen.name === 'home' && <Home go={setScreen} />}
      {screen.name === 'session' && <Session
          items={screen.items}
          placement={screen.placement}
          onComplete={screen.onComplete}
          daily={screen.daily}
          exit={() => {
            if (location.hash) history.replaceState(null, '', location.pathname + location.search);
            home();
          }}
        />}
      {screen.name === 'progress' && <Progress back={home} />}
      {screen.name === 'settings' && <Settings back={home} go={setScreen} />}
      {screen.name === 'conv-check' && <CheckFlow go={setScreen} />}
      {screen.name === 'level-result' && <LevelResult done={home} />}
      {screen.name === 'conv-results' && <ConventionResults openLesson={openLesson('results')} done={home} />}
      {screen.name === 'conv-card' && (
        <ConventionCard back={() => setScreen(screen.from === 'home' ? { name: 'home' } : { name: 'settings' })} openLesson={openLesson('card')} rerun={() => setScreen({ name: 'conv-check' })} />
      )}
      {screen.name === 'lesson' && <Lesson id={screen.id} from={screen.from} go={setScreen} />}
    </div>
  );
}

/** The yes / some / no form, then probe questions for the ones the user knows. */
function CheckFlow({ go }: { go: (s: Screen) => void }) {
  const st = useStore();
  const finishCheck = (self: Record<string, SelfRating>, chosen: string[], results: ItemResult[]) => {
    st.setConventions(probeOutcome(self, results, chosen));
    st.finishConvCheck();
    go({ name: chosen.length ? 'conv-results' : 'home' });
  };
  return (
    <ConventionCheck
      back={() => go({ name: 'home' })}
      skip={() => {
        st.finishConvCheck();
        go({ name: 'home' });
      }}
      start={(self, chosen) => {
        st.setSelfRatings({ ...st.selfRatings, ...self });
        const items = probePlan(self, st.seen);
        if (!items.length) finishCheck(self, chosen, []);
        else go({ name: 'session', placement: true, items, onComplete: (results) => finishCheck(self, chosen, results) });
      }}
    />
  );
}

function Lesson({ id, from, go }: { id: string; from: 'home' | 'card' | 'results'; go: (s: Screen) => void }) {
  const setConvention = useStore((s) => s.setConvention);
  const seen = useStore((s) => s.seen);
  const back = () => go({ name: from === 'card' ? 'conv-card' : from === 'results' ? 'conv-results' : 'home' });
  return (
    <LessonView
      id={id}
      back={back}
      practise={() => {
        setConvention(id, 'on');
        const skill = CONVENTION_BY_ID[id].skill!;
        go({ name: 'session', placement: false, items: lessonPractice(skill, seen), onComplete: () => go({ name: 'home' }) });
      }}
    />
  );
}

type Store = ReturnType<typeof useStore.getState>;

/** Rerun the adaptive placement test, then show before → after. */
function startRecheck(st: Store, go: (s: Screen) => void) {
  st.startLevelCheck();
  go({
    name: 'session',
    placement: true,
    items: composeSession({ ratings: st.ratings, srs: st.srs, seen: st.seen, size: 12, placement: true }),
    onComplete: () => {
      useStore.getState().finishSession(true);
      go({ name: 'level-result' });
    },
  });
}

/** Two of the harder questions on a convention switched on a few weeks ago. */
function startRefresher(id: string, go: (s: Screen) => void) {
  go({
    name: 'session',
    placement: false,
    items: probePlan({ [id]: 'yes' }),
    onComplete: (results) => {
      useStore.getState().markRefreshed(id);
      go(results.every((r) => r.correct) ? { name: 'home' } : { name: 'lesson', id, from: 'home' });
    },
  });
}

function LevelResult({ done }: { done: () => void }) {
  const checks = useStore((s) => s.levelChecks);
  const last: LevelCheck | undefined = checks.at(-1);
  const before = last?.before ?? null;
  const after = last?.after ?? null;
  const diff = before !== null && after !== null ? after - before : null;
  return (
    <div className="screen summary">
      <h2>Level check done</h2>
      <p className="big">
        {before ?? '—'} → {after ?? '—'}
      </p>
      <p>
        {after !== null && levelName(after)}
        {diff !== null && (diff > 0 ? ` · up ${diff}` : diff < 0 ? ` · down ${-diff}` : ' · no change')}
      </p>
      <p className="muted">Your skill map is updated, and sessions now aim at the new level.</p>
      <RatingInfo rating={after} />
      <button className="primary" onClick={done}>
        Done
      </button>
    </div>
  );
}

function Home({ go }: { go: (s: Screen) => void }) {
  const st = useStore();
  const overall = overallRating(st.ratings);
  const due = dueCards(st.srs).length;
  const nextLesson = OPTIONAL_INFO.find((c) => st.conventions[c.id] === 'learn');
  const profiles = useProfiles();
  const player = profiles.profiles.length > 1 ? profiles.profiles.find((p) => p.id === profiles.current)?.name : null;
  const recheck = levelCheckDue(st);
  const refresh = refresherDue(st);
  const refreshInfo = refresh ? CONVENTION_BY_ID[refresh] : null;
  const start = (placement: boolean) => {
    if (!placement) st.setOpenSession(null);
    go({
      name: 'session',
      placement,
      items: composeSession({ ratings: st.ratings, srs: st.srs, seen: st.seen, size: placement ? 12 : 8, placement }),
      ...(placement ? {} : { daily: { done: 0, score: 0, answered: 0 } }),
    });
  };
  const open = st.placed ? st.openSession : null;
  const resume = () => {
    if (!open) return;
    const left = open.total - open.done - (open.current ? 1 : 0);
    const rest = left > 0 ? composeSession({ ratings: st.ratings, srs: st.srs, seen: st.seen, size: left }).slice(0, left) : [];
    go({
      name: 'session',
      placement: false,
      items: [...(open.current ? [rebuild(open.current)] : []), ...rest],
      daily: { done: open.done, score: open.score, answered: open.answered },
    });
  };
  return (
    <div className="screen home">
      <header>
        <h1>Bridge Tutor</h1>
        <p className="sub">{systemSubtitle(st.conventions)}</p>
        {player && (
          <button className="link light player" onClick={() => go({ name: 'settings' })}>
            Playing as {player} · switch
          </button>
        )}
      </header>
      {!st.placed ? (
        <section className="card hero">
          <h2>Find your level</h2>
          <p>Twelve problems across the system — bidding decisions, concepts, reading auctions, a full deal with a robot partner and an opening lead. After this, every session adapts to you.</p>
          <button className="primary" onClick={() => start(true)}>
            Start placement
          </button>
        </section>
      ) : open ? (
        <section className="card hero">
          <h2>Unfinished session</h2>
          <p>
            You stopped at problem {open.done + 1} of {open.total}
            {open.answered ? ` (${open.score} of ${open.answered} right so far)` : ''}. Carry on, or start a new set. Answers you’ve
            already given count either way.
          </p>
          <button className="primary" onClick={resume}>
            Carry on
          </button>
          <button className="secondary" onClick={() => start(false)}>
            Start fresh
          </button>
        </section>
      ) : (
        <section className="card hero">
          <h2>Today’s session</h2>
          <p>
            8 problems · ~8 minutes{due ? ` · ${due} review${due > 1 ? 's' : ''} due` : ''}
          </p>
          <button className="primary" onClick={() => start(false)}>
            Start
          </button>
        </section>
      )}
      {!st.convCheckDone && (
        <section className="card hero">
          <h2>Your conventions</h2>
          <p>
            Pick the extra conventions you and your partner play (new minor forcing, Michaels, Lebensohl and more). I’ll check how well you
            know them and teach any that are new.
          </p>
          <button className="primary" onClick={() => go({ name: 'conv-check' })}>
            Choose and check my conventions
          </button>
        </section>
      )}
      {recheck && (
        <section className="card hero">
          <h2>Time for a level check</h2>
          <p>It’s been a month since your level was last measured. Twelve problems, pitched to your answers, then you’ll see how you’ve moved.</p>
          <button className="primary" onClick={() => startRecheck(st, go)}>
            Re-check my level
          </button>
        </section>
      )}
      {refreshInfo && (
        <section className="card hero">
          <h2>Quick refresher: {refreshInfo.name}</h2>
          <p>You switched this on a few weeks ago. Two quick questions to check it has stuck.</p>
          <button className="primary" onClick={() => startRefresher(refreshInfo.id, go)}>
            Start refresher
          </button>
        </section>
      )}
      {nextLesson && (
        <section className="card hero">
          <h2>Next lesson: {nextLesson.name}</h2>
          <p>{nextLesson.blurb}</p>
          <button className="primary" onClick={() => go({ name: 'lesson', id: nextLesson.id, from: 'home' })}>
            Start lesson
          </button>
        </section>
      )}
      <section className="stats">
        <div>
          <span className="big">{overall ?? '—'}</span>
          <span>{overall ? levelName(overall) : 'Unrated'}</span>
        </div>
        <div>
          <span className="big">{st.streak.count}</span>
          <span>day streak</span>
        </div>
        <div>
          <span className="big">{st.history.length}</span>
          <span>problems</span>
        </div>
        <RatingInfo rating={overall} />
      </section>
      <nav className="links">
        <button onClick={() => go({ name: 'progress' })}>Skill map</button>
        <button onClick={() => go({ name: 'settings' })}>Settings</button>
      </nav>
    </div>
  );
}

function Session({
  items,
  placement,
  exit,
  onComplete,
  daily,
}: {
  items: Planned[];
  placement: boolean;
  exit: () => void;
  /** a daily session: saved as it goes, so it can be resumed after leaving */
  daily?: SessionBase;
  /** replaces the usual end-of-session bookkeeping (convention check, lesson practice) */
  onComplete?: (results: ItemResult[]) => void;
}) {
  const record = useStore((s) => s.record);
  const finish = useStore((s) => s.finishSession);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const results = useRef<ItemResult[]>([]);
  const [built, setBuilt] = useState<{ i: number; item: Item | null } | null>(null);
  const base = daily ?? { done: 0, score: 0, answered: 0 };
  const total = base.done + items.length;
  const saveOpen = useStore((s) => s.setOpenSession);
  // keep a daily session's place, so leaving (or the phone closing the app) doesn't lose it
  useEffect(() => {
    if (!daily) return;
    if (i >= items.length) return saveOpen(null);
    const current = built && built.i === i ? (built.item?.id ?? null) : null;
    saveOpen({ at: Date.now(), total, done: daily.done + i, score: daily.score + score, answered: daily.answered + answered, current });
  }, [daily, i, built, score, answered, total, items.length, saveOpen]);
  // background (worker-built) items are started one step early
  const early = useRef(new Map<number, Promise<Item | null>>());
  useEffect(() => {
    const next = items[i + 1];
    if (next?.background && !early.current.has(i + 1)) early.current.set(
        i + 1,
        Promise.resolve()
          .then(() => next.build())
          .catch((e) => {
            console.error(e);
            return null;
          }),
      );
  }, [i, items]);
  useEffect(() => {
    if (i >= items.length) return;
    // let the "building" message paint before the robots think
    let live = true;
    const t = setTimeout(async () => {
      let item: Item | null = null;
      try {
        item = await (early.current.get(i) ?? items[i].build());
      } catch (e) {
        console.error(e);
      }
      if (!live) return;
      if (!item) setI((x) => x + 1);
      else setBuilt({ i, item });
    }, 30);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [i, items]);
  if (i >= items.length) {
    return (
      <div className="screen summary">
        <h2>{onComplete ? 'All done' : placement ? 'Placement complete' : 'Session complete'}</h2>
        <p className="big">
          {base.score + score} / {base.answered + answered}
        </p>
        <p>
          {onComplete
            ? 'Missed problems will come back for review.'
            : placement
              ? 'Your skill map is seeded. Sessions will now target your weakest areas.'
              : 'Missed problems will come back for review.'}
        </p>
        <button
          className="primary"
          onClick={() => {
            if (onComplete) return onComplete(results.current);
            finish(placement);
            exit();
          }}
        >
          Done
        </button>
      </div>
    );
  }
  const item = built && built.i === i ? built.item : null;
  return (
    <div className="screen session">
      <div className="topbar">
        <button className="ghost" onClick={exit}>
          ✕
        </button>
        <div className="progress-bar">
          <div style={{ width: `${((base.done + i) / total) * 100}%` }} />
        </div>
        <span className="count">
          {base.done + i + 1}/{total}
        </span>
      </div>
      {!item ? (
        <div className="building">{items[i].label || 'Shuffling…'}</div>
      ) : (
        <ItemView
          key={item.id + i}
          item={item}
          onDone={({ correct }) => {
            record({ id: item.id, skill: item.skill, difficulty: item.difficulty, correct, placement });
            results.current.push({ id: item.id, skill: item.skill, correct });
            items[i].onResult?.(correct);
            if (correct) setScore((s) => s + 1);
            setAnswered((s) => s + 1);
            setI((x) => x + 1);
          }}
        />
      )}
    </div>
  );
}

function Progress({ back }: { back: () => void }) {
  const ratings = useStore((s) => s.ratings);
  const conv = useStore((s) => s.conventions);
  // optional-convention skills appear once switched on (or once tested in the check)
  const shown = useMemo(() => SKILLS.filter((s) => !s.convention || conv[s.convention] === 'on' || ratings[s.id]), [conv, ratings]);
  const groups = useMemo(() => [...new Set(shown.map((s) => s.group))], [shown]);
  return (
    <div className="screen progress">
      <div className="topbar">
        <button className="ghost" onClick={back}>
          ‹ Back
        </button>
        <h2>Skill map</h2>
      </div>
      <RatingInfo rating={overallRating(ratings)} />
      {groups.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          {shown.filter((s) => s.group === g).map((s) => {
            const r = ratings[s.id];
            const val = r?.r ?? START_RATING;
            const pct = Math.max(4, Math.min(100, ((val - 700) / 900) * 100));
            return (
              <div className="skill" key={s.id}>
                <div className="skill-head">
                  <span>{s.name}</span>
                  <span className="muted">{r ? `${val} · ${r.n} done` : 'not yet tested'}</span>
                </div>
                <div className="meter">
                  <div style={{ width: `${pct}%`, opacity: r ? 1 : 0.3 }} />
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function Settings({ back, go }: { back: () => void; go: (s: Screen) => void }) {
  const reset = useStore((s) => s.reset);
  const status = useStore((s) => s.conventions);
  const extras = OPTIONAL_INFO.filter((c) => status[c.id] === 'on').map((c) => c.name);
  return (
    <div className="screen settings">
      <div className="topbar">
        <button className="ghost" onClick={back}>
          ‹ Back
        </button>
        <h2>Settings</h2>
      </div>
      <section className="card">
        <h3>Your system</h3>
        <p className="muted">
          <b>{SYSTEM_NAME[baseSystem(status)]}.</b> 15–17 1NT · Stayman · Jacoby & Texas transfers ·{' '}
          {baseSystem(status) === 'sayc' ? 'Non-forcing 1NT response' : 'Forcing 1NT'} · Jacoby 2NT · Splinters · Strong 2♣ · Weak twos · RKCB
          1430 · Negative doubles · Takeout doubles · DONT
        </p>
        <p className="muted">{extras.length ? `Extras switched on: ${extras.join(' · ')}` : 'No extra conventions switched on yet.'}</p>
        <button onClick={() => go({ name: 'conv-card' })}>Convention card</button>
      </section>
      <LevelCard go={go} />
      <PlayersCard />
      <section className="card">
        <h3>Progress</h3>
        <button
          className="danger"
          onClick={() => {
            if (confirm('Erase all progress and ratings on this device?')) reset();
          }}
        >
          Reset all progress
        </button>
      </section>
      <p className="version">Version {__APP_VERSION__}</p>
    </div>
  );
}

function LevelCard({ go }: { go: (s: Screen) => void }) {
  const st = useStore();
  const last = lastLevelCheck(st);
  const checks = st.levelChecks.filter((c) => c.after !== null);
  return (
    <section className="card">
      <h3>Your level</h3>
      <p className="muted">
        {last ? `Last measured ${new Date(last).toLocaleDateString()}.` : 'Not measured yet.'}
        {checks.length > 1 && ` History: ${checks.slice(-5).map((c) => c.after).join(' → ')}.`} Sessions adapt as you go; a re-check gives a fresh
        snapshot, for example after a break.
      </p>
      <button disabled={!st.placed} onClick={() => startRecheck(st, go)}>
        Re-check my level
      </button>
    </section>
  );
}

function PlayersCard() {
  const { profiles, current } = useProfiles();
  const [name, setName] = useState('');
  const me = profiles.find((p) => p.id === current);
  return (
    <section className="card players">
      <h3>Players on this device</h3>
      <p className="muted">Each player has their own progress, level and convention card.</p>
      {profiles.map((p) => (
        <div className="player-row" key={p.id}>
          {p.id === current ? (
            <input aria-label="Your name" defaultValue={p.name} onBlur={(e) => renameProfile(p.id, e.target.value)} />
          ) : (
            <span>{p.name}</span>
          )}
          {p.id === current ? (
            <span className="chip conv">Playing</span>
          ) : (
            <span className="player-actions">
              <button onClick={() => switchProfile(p.id)}>Switch</button>
              {p.id !== 'main' && (
                <button
                  className="link small"
                  onClick={() => {
                    if (confirm(`Delete ${p.name} and all their progress on this device?`)) deleteProfile(p.id);
                  }}
                >
                  Delete
                </button>
              )}
            </span>
          )}
        </div>
      ))}
      <div className="player-row">
        <input aria-label="New player's name" placeholder="Add a player" value={name} onChange={(e) => setName(e.target.value)} />
        <button
          disabled={!name.trim()}
          onClick={() => {
            const p = addProfile(name);
            setName('');
            switchProfile(p.id);
          }}
        >
          Add
        </button>
      </div>
      {me && profiles.length > 1 && <p className="muted small">Playing as {me.name}.</p>}
    </section>
  );
}
