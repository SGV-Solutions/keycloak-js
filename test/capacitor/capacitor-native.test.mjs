// Unit tests for the 'capacitor-native' adapter, with the Capacitor plugins faked.
// Run: npm run test:capacitor
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Keycloak, { LoginCancelledError, isAuthCallbackUrl } from '../../lib/keycloak.js';
import { calls, emit, listenerCount, reset } from './fakes/state.mjs';

const APP_URL = 'https://www.palenke.app';

function jwt(claims) {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${part({ alg: 'none' })}.${part(claims)}.sig`;
}

function tokenResponse() {
  const now = Math.floor(Date.now() / 1000);
  const claims = { exp: now + 300, iat: now, sub: 'user-1', session_state: 's' };
  return {
    access_token: jwt(claims),
    refresh_token: jwt({ ...claims, exp: now + 3600 }),
    id_token: jwt(claims),
    token_type: 'Bearer',
  };
}

async function newKeycloak() {
  const kc = new Keycloak({ url: 'https://login.palenke.app', realm: 'test', clientId: 'app' });
  await kc.init({
    adapter: 'capacitor-native',
    checkLoginIframe: false,
    pkceMethod: 'S256',
    useNonce: false,
    responseMode: 'query',
    redirectUri: APP_URL,
  });
  return kc;
}

/** The callback Keycloak would send for the login URL the adapter opened last. */
function callbackFor(openedUrl, extra = 'code=abc') {
  const state = new URL(openedUrl).searchParams.get('state');
  return `${APP_URL}/?state=${state}&session_state=s&${extra}`;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

async function waitForOpen(count = 1) {
  for (let i = 0; i < 50 && calls.open.length < count; i++) await flush();
  assert.equal(calls.open.length, count, 'the in-app browser should have been opened');
  return calls.open[count - 1];
}

/** Settled state of a promise without waiting for it: 'pending', 'resolved' or 'rejected'. */
async function stateOf(promise) {
  const marker = Symbol('pending');
  const result = await Promise.race([
    promise.then(() => 'resolved', () => 'rejected'),
    flush().then(() => marker),
  ]);
  return result === marker ? 'pending' : result;
}

beforeEach(() => {
  reset();
  localStorage.clear();
  globalThis.fetch = mock.fn(async () => new Response(JSON.stringify(tokenResponse()), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }));
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

test('login completes when Keycloak redirects back to the app', async () => {
  const kc = await newKeycloak();
  const login = kc.login();
  const opened = await waitForOpen();

  await emit('appUrlOpen', { url: callbackFor(opened) });
  await login;

  assert.equal(kc.authenticated, true);
  assert.ok(kc.token);
  assert.equal(calls.close, 1, 'the browser is closed after the callback');
  assert.equal(listenerCount('appUrlOpen'), 0);
  assert.equal(listenerCount('browserFinished'), 0);
});

test('a link to the app that is not the login callback is ignored', async () => {
  const kc = await newKeycloak();
  const login = kc.login();
  const opened = await waitForOpen();

  // e.g. "Terms and conditions" on the login page, opened in the app through Android App Links.
  await emit('appUrlOpen', { url: `${APP_URL}/terms-and-conditions` });
  assert.equal(await stateOf(login), 'pending');
  assert.equal(calls.close, 0);

  await emit('appUrlOpen', { url: callbackFor(opened) });
  await login;
  assert.equal(kc.authenticated, true);
});

test('closing the browser rejects with LoginCancelledError', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const kc = await newKeycloak();
  const login = kc.login();
  await waitForOpen();

  await emit('browserFinished');
  mock.timers.tick(2000);

  await assert.rejects(login, LoginCancelledError);
  assert.equal(kc.authenticated, false);
  assert.equal(listenerCount('appUrlOpen'), 0, 'no listener is left behind');
  assert.equal(listenerCount('browserFinished'), 0);
});

test('on Android, a close reported just before the callback is not a cancel', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const kc = await newKeycloak();
  const login = kc.login();
  const opened = await waitForOpen();

  await emit('browserFinished');
  mock.timers.tick(500);
  await emit('appUrlOpen', { url: callbackFor(opened) });
  mock.timers.tick(5000);

  await login;
  assert.equal(kc.authenticated, true);
});

test('there is no time limit while the user is on the login page', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const kc = await newKeycloak();
  const login = kc.login();
  const opened = await waitForOpen();

  mock.timers.tick(60 * 60 * 1000);
  assert.equal(await stateOf(login), 'pending');
  assert.equal(calls.close, 0, 'the browser is not closed on the user');

  await emit('appUrlOpen', { url: callbackFor(opened) });
  await login;
  assert.equal(kc.authenticated, true);
});

test('after a cancel, login() can be called again on the same instance', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const kc = await newKeycloak();

  const first = kc.login();
  await waitForOpen(1);
  await emit('browserFinished');
  mock.timers.tick(2000);
  await assert.rejects(first, LoginCancelledError);

  const second = kc.login();
  const opened = await waitForOpen(2);
  await emit('appUrlOpen', { url: callbackFor(opened) });
  await second;
  assert.equal(kc.authenticated, true);
});

test('an error callback (e.g. access denied) rejects instead of hanging', async () => {
  const kc = await newKeycloak();
  const login = kc.login();
  const opened = await waitForOpen();

  await emit('appUrlOpen', { url: callbackFor(opened, 'error=access_denied') });
  await assert.rejects(login);
  assert.equal(listenerCount('appUrlOpen'), 0);
});

test('register uses the same flow', async () => {
  const kc = await newKeycloak();
  const register = kc.register();
  const opened = await waitForOpen();
  assert.match(opened, /registrations/);

  await emit('appUrlOpen', { url: callbackFor(opened) });
  await register;
  assert.equal(kc.authenticated, true);
});

test('closing the browser during logout still clears the session', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const kc = await newKeycloak();
  const login = kc.login();
  const opened = await waitForOpen(1);
  await emit('appUrlOpen', { url: callbackFor(opened) });
  await login;

  const logout = kc.logout();
  await waitForOpen(2);
  await emit('browserFinished');
  mock.timers.tick(2000);
  await logout;

  assert.equal(kc.authenticated, false);
  assert.equal(kc.token, undefined);
});

test('isAuthCallbackUrl', () => {
  assert.equal(isAuthCallbackUrl(`${APP_URL}/?state=x&code=y`), true);
  assert.equal(isAuthCallbackUrl(`${APP_URL}/#state=x&code=y`), true);
  assert.equal(isAuthCallbackUrl('palenke://callback?state=x&error=access_denied'), true);
  assert.equal(isAuthCallbackUrl(`${APP_URL}/terms-and-conditions`), false);
  assert.equal(isAuthCallbackUrl(`${APP_URL}/?code=y`), false, 'state is required');
  assert.equal(isAuthCallbackUrl(`${APP_URL}/?state=x`), false, 'code or error is required');
  assert.equal(isAuthCallbackUrl(''), false);
  assert.equal(isAuthCallbackUrl(undefined), false);
  assert.equal(isAuthCallbackUrl('not a url'), false);
});
