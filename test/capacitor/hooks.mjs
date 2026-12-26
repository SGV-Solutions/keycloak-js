// Resolves the Capacitor plugins the library imports to the fakes in ./fakes.
const FAKES = {
  '@capacitor/app': './fakes/app.mjs',
  '@capacitor/browser': './fakes/browser.mjs',
  '@capacitor/core': './fakes/core.mjs',
};
export async function resolve(specifier, context, next) {
  if (specifier in FAKES) {
    return { url: new URL(FAKES[specifier], import.meta.url).href, shortCircuit: true };
  }
  return next(specifier, context);
}
