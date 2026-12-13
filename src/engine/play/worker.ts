// Web Worker: runs card-play jobs off the main thread (see client.ts).
import { TASKS } from './tasks';

self.onmessage = (e: MessageEvent<{ id: number; name: keyof typeof TASKS; args: unknown[] }>) => {
  const { id, name, args } = e.data;
  try {
    const value = (TASKS[name] as (...a: unknown[]) => unknown)(...args);
    self.postMessage({ id, ok: true, value });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err) });
  }
};
