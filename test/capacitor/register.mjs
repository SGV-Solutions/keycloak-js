import { register } from 'node:module';
register('./hooks.mjs', import.meta.url);

// Just enough browser for keycloak-js to initialise under Node.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
  clear: () => store.clear(),
};
globalThis.window = globalThis;
globalThis.location = new URL('https://www.palenke.app/');
globalThis.history = { replaceState() {} };
globalThis.document = { cookie: '', title: '', referrer: '' };
