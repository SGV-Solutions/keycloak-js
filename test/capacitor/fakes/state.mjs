// Shared state of the fake Capacitor plugins, so tests can drive native events.
export const listeners = new Map();
export const calls = { open: [], close: 0 };

export function addListener(eventName, fn) {
  if (!listeners.has(eventName)) listeners.set(eventName, new Set());
  listeners.get(eventName).add(fn);
  return Promise.resolve({
    remove: () => {
      listeners.get(eventName)?.delete(fn);
      return Promise.resolve();
    },
  });
}

export async function emit(eventName, data) {
  for (const fn of [...(listeners.get(eventName) ?? [])]) await fn(data);
}

export function listenerCount(eventName) {
  return listeners.get(eventName)?.size ?? 0;
}

export function reset() {
  listeners.clear();
  calls.open.length = 0;
  calls.close = 0;
}
