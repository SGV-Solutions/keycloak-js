import { addListener } from './state.mjs';
export const App = { addListener: (name, fn) => addListener(name, fn) };
