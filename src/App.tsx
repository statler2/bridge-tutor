import { useEffect, useMemo, useRef, useState } from 'react';
import { type Planned, composeSession } from './adaptive/composer';
import { levelName, START_RATING } from './adaptive/rating';
import { dueCards } from './adaptive/srs';
import { type Item, itemFromId } from './content/items';
import { isPlayHeavy } from './content/play';
import { run } from './engine/play/client';
import { SKILLS } from './content/skills';
import { overallRating, useStore } from './state/store';
import { ItemView } from './ui/ItemView';

type Screen = { name: 'home' } | { name: 'session'; items: Planned[]; placement: boolean } | { name: 'progress' } | { name: 'settings' };

/** `#item=<id>` opens a one-problem session (handy for sharing and testing a problem). */
function linkedItem(): Screen | null {
  const m = /^#item=(.+)$/.exec(location.hash);
  if (!m) return null;
  const id = decodeURIComponent(m[1]);
  const build = () => (isPlayHeavy(id) ? (run('buildItem', id) as Promise<Item | null>) : itemFromId(id));
  return { name: 'session', placement: false, items: [{ label: 'Building…', build }] };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => linkedItem() ?? { name: 'home' });
  return (
    <div className="app">
      {screen.name === 'home' && <Home go={setScreen} />}
      {screen.name === 'session' && <Session
          items={screen.items}
          placement={screen.placement}
          exit={() => {
            if (location.hash) history.replaceState(null, '', location.pathname + location.search);
            setScreen({ name: 'home' });
          }}
        />}
      {screen.name === 'progress' && <Progress back={() => setScreen({ name: 'home' })} />}
      {screen.name === 'settings' && <Settings back={() => setScreen({ name: 'home' })} />}
    </div>
  );
}

function Home({ go }: { go: (s: Screen) => void }) {
  const st = useStore();
  const overall = overallRating(st.ratings);
  const due = dueCards(st.srs).length;
  const start = (placement: boolean) =>
    go({
      name: 'session',
      placement,
      items: composeSession({ ratings: st.ratings, srs: st.srs, seen: st.seen, size: placement ? 12 : 8, placement }),
    });
  return (
    <div className="screen home">
      <header>
        <h1>Bridge Tutor</h1>
        <p className="sub">2/1 Game Force · Standard American</p>
      </header>
      {!st.placed ? (
        <section className="card hero">
          <h2>Find your level</h2>
          <p>Twelve problems across the system — bidding decisions, concepts, reading auctions, a full deal with a robot partner and an opening lead. After this, every session adapts to you.</p>
          <button className="primary" onClick={() => start(true)}>
            Start placement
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
      </section>
      <nav className="links">
        <button onClick={() => go({ name: 'progress' })}>Skill map</button>
        <button onClick={() => go({ name: 'settings' })}>Settings</button>
      </nav>
    </div>
  );
}

function Session({ items, placement, exit }: { items: Planned[]; placement: boolean; exit: () => void }) {
  const record = useStore((s) => s.record);
  const finish = useStore((s) => s.finishSession);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [built, setBuilt] = useState<{ i: number; item: Item | null } | null>(null);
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
        <h2>{placement ? 'Placement complete' : 'Session complete'}</h2>
        <p className="big">
          {score} / {answered}
        </p>
        <p>{placement ? 'Your skill map is seeded. Sessions will now target your weakest areas.' : 'Missed problems will come back for review.'}</p>
        <button
          className="primary"
          onClick={() => {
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
          <div style={{ width: `${(i / items.length) * 100}%` }} />
        </div>
        <span className="count">
          {i + 1}/{items.length}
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
  const groups = useMemo(() => [...new Set(SKILLS.map((s) => s.group))], []);
  return (
    <div className="screen progress">
      <div className="topbar">
        <button className="ghost" onClick={back}>
          ‹ Back
        </button>
        <h2>Skill map</h2>
      </div>
      {groups.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          {SKILLS.filter((s) => s.group === g).map((s) => {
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

function Settings({ back }: { back: () => void }) {
  const reset = useStore((s) => s.reset);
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
          15–17 1NT · Stayman · Jacoby & Texas transfers · Forcing 1NT · Jacoby 2NT · Splinters · Strong 2♣ · Weak twos · RKCB 1430 · Negative
          doubles · Takeout doubles · DONT
        </p>
        <p className="muted">Convention toggles and new conventions (NMF, 4SF, Michaels, Lebensohl…) arrive in a later update.</p>
      </section>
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
    </div>
  );
}
