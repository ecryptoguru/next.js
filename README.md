# Next.js #102502: Turbopack drops client instrumentation

[Upstream issue](https://github.com/vercel/next.js/issues/102502) · [Canary source checked](https://github.com/vercel/next.js/tree/91488f9db32a19b02e6756a4bcdb34fa487ef52f)

This fixture has no provider, secrets, or network calls from app code. Its package manifest declares only CSS files as having side effects. `instrumentation-client.js` has a top-level console marker and re-exports a router hook with a separate marker. Use Node 24, install the pinned dependencies, and run a production build:

```sh
npm ci
NEXT_TELEMETRY_DISABLED=1 npx next build --turbopack
rg -o 'INSTRUMENTATION_CLIENT_BODY_RAN|ROUTER_TRANSITION_HOOK_RAN' .next/static -g '*.js'
```

Both Next.js 16.4.6 and 16.5.0-canary.71 built successfully and shipped the hook marker while dropping the top-level marker. To check stable in a copy of the fixture, install `next@16.4.6` with `npm install --save-exact next@16.4.6` and repeat the build.

To verify the workaround on the pinned canary, change the manifest to `"sideEffects": ["**/*.css", "./instrumentation-client.js"]`, rebuild, and repeat the search. Both markers were then present. I also served that production build locally and verified that Chrome logged `INSTRUMENTATION_CLIENT_BODY_RAN` when opening the page.

The issue already identifies the change that introduced the behavior. The build evidence isolates the interaction with explicit package metadata. A framework patch needs to settle whether this special entry should override `sideEffects` and test that other modules still tree shake normally.
