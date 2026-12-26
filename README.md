# Keycloak JS

Keycloak is an Open Source Identity and Access Management solution for modern Applications and Services.

This repository contains the client-side JavaScript library that can be used to secure web applications and integrate them with Keycloak.

## @convergente/keycloak-js-capacitor

This fork is published as [`@convergente/keycloak-js-capacitor`](https://www.npmjs.com/package/@convergente/keycloak-js-capacitor). It adds a `capacitor-native` adapter: on iOS and Android the Keycloak pages open in the in-app browser ([`@capacitor/browser`](https://capacitorjs.com/docs/apis/browser)), and the app gets the user back through [`@capacitor/app`](https://capacitorjs.com/docs/apis/app)'s `appUrlOpen` event (a custom scheme or an App Link / Universal Link as `redirectUri`).

```js
import Keycloak, { LoginCancelledError } from '@convergente/keycloak-js-capacitor';

const keycloak = new Keycloak({ url: 'https://auth.example.com', realm: 'my-realm', clientId: 'my-app' });

await keycloak.init({
  adapter: 'capacitor-native', // picked automatically on a native platform
  pkceMethod: 'S256',
  responseMode: 'query',
  redirectUri: 'myapp://callback',
});

try {
  await keycloak.login();
} catch (error) {
  if (error instanceof LoginCancelledError) {
    // The user closed the in-app browser: show a "Sign in" button that calls login() again.
  } else {
    throw error;
  }
}
```

The Capacitor adapter is maintained in [SGV-Solutions/keycloak-js](https://github.com/SGV-Solutions/keycloak-js): report problems with it in [its issues](https://github.com/SGV-Solutions/keycloak-js/issues). Everything else is upstream keycloak-js.

### Changelog

#### 0.2.1

Documentation only: this README (package description, usage example and changelog) now shows on npm. No code changes.

#### 0.2.0

The `capacitor-native` adapter no longer leaves `login()` / `register()` pending when the user doesn't finish.

- **Breaking:** `login()` and `register()` reject with the new **`LoginCancelledError`** when the user closes the in-app browser (X, Done, or Android's back button) without signing in. Before, the promise stayed pending for 10 minutes and then rejected with a generic `Login timeout` error. Handle this error to let the user try again; the same instance can call `login()` again.
  - On Android the browser also reports closing on a *successful* redirect, sometimes before `appUrlOpen`. The adapter waits 2 seconds for the callback before calling it a cancel.
- No more 10-minute limit: the browser is never closed on the user while they are still on the login page.
- Only the OAuth callback finishes the login: a URL with `state` and either `code` or `error` (query or fragment). Other URLs that open the app while the browser is up (for example a link to your own site handled as an App Link, or a notification) are ignored instead of failing the login. The check is exported as `isAuthCallbackUrl(url)`.
- Event listeners are always removed, including after a cancel or an error. Before, a timed-out login left its `appUrlOpen` listener behind, and it could take over a later login.
- `logout()` clears the local session even if the user closes the browser before Keycloak redirects back.
- New unit tests for the adapter with the Capacitor plugins faked: `npm run test:capacitor`.

**Upgrading from 0.1.0:** if your code waited for `login()` to fail with `Login timeout`, catch `LoginCancelledError` instead (or match `error.name === 'LoginCancelledError'`). Nothing else changes for the web adapters.

#### 0.1.0

First release: upstream keycloak-js with the `capacitor-native` adapter.

## Help and Documentation

* [Documentation](https://www.keycloak.org/documentation.html)
* [Keycloak JavaScript adapter guide](https://www.keycloak.org/securing-apps/javascript-adapter) - The specific guide for this client
* [User Mailing List](https://groups.google.com/g/keycloak-user) - Mailing list for help and general questions about Keycloak

## Reporting Security Vulnerabilities

If you've found a security vulnerability, please look at the [instructions on how to properly report it](http://www.keycloak.org/security.html)

## Reporting an issue

If you believe you have discovered a defect in the keycloak-js adapter please open an issue in our [Issue Tracker](https://github.com/keycloak/keycloak-js/issues).
Please remember to provide a good summary, description as well as steps to reproduce the issue.
The tracker can also be used for feature and enhancement requests.

## Getting started

To start with the keycloak-js adapter please try one of our [quickstarts](https://github.com/keycloak/keycloak-quickstarts).

For more details refer to the [Keycloak Documentation](https://www.keycloak.org/documentation.html).

## Contributing

Before contributing to keycloak-js adapter please read our [contributing guidelines](CONTRIBUTING.md).

## Other Keycloak Projects

* [Keycloak](https://github.com/keycloak/keycloak) - Keycloak Server and Java adapters
* [Keycloak QuickStarts](https://github.com/keycloak/keycloak-quickstarts) - QuickStarts for getting started with Keycloak
* [Keycloak Docker](https://github.com/keycloak/keycloak-containers) - Docker images for Keycloak
* [Keycloak Node.js Adapter](https://github.com/keycloak/keycloak-nodejs-connect) - Keycloak adapter for Node.js

## License

* [Apache License, Version 2.0](https://www.apache.org/licenses/LICENSE-2.0)
