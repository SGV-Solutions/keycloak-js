import { addListener, calls } from './state.mjs';
export const Browser = {
  open: async ({ url }) => { calls.open.push(url); },
  close: async () => { calls.close++; },
  addListener: (name, fn) => addListener(name, fn),
};
