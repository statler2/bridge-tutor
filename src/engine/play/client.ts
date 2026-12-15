// Main-thread side of the play worker. Every heavy job (double-dummy solving, robot card
// play, building card-play items) goes through `run()`, which posts it to a Web Worker.
// Where workers are unavailable (tests, very old browsers) the job runs inline.
import type { Tasks } from './tasks';

type Name = keyof Tasks;
type Args<K extends Name> = Parameters<Tasks[K]>;
type Result<K extends Name> = ReturnType<Tasks[K]>;

let worker: Worker | null = null;
let conventions: string[] | null = null;
let failed = false;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();

function getWorker(): Worker | null {
  if (failed || typeof Worker === 'undefined') return null;
  if (!worker) {
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; value?: unknown; error?: string }>) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        if (e.data.ok) p.resolve(e.data.value);
        else p.reject(new Error(e.data.error));
      };
      worker.onerror = (e) => {
        console.error('play worker failed', e);
        for (const p of pending.values()) p.reject(new Error('worker error'));
        pending.clear();
        worker = null;
        failed = true;
      };
      if (conventions) worker.postMessage({ id: 0, name: 'setConventions', args: [conventions] });
    } catch (e) {
      console.error(e);
      failed = true;
      return null;
    }
  }
  return worker;
}

export async function run<K extends Name>(name: K, ...args: Args<K>): Promise<Result<K>> {
  const w = getWorker();
  if (!w) {
    const { TASKS } = await import('./tasks');
    return (TASKS[name] as unknown as (...a: Args<K>) => Result<K>)(...args);
  }
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    w.postMessage({ id, name, args });
  });
}

/**
 * The worker has its own copy of the engine: send it the user's conventions now and
 * whenever they change (a worker started later gets them on creation).
 */
export function syncConventions(list: string[]): void {
  conventions = [...list];
  if (worker) worker.postMessage({ id: 0, name: 'setConventions', args: [conventions] });
}
