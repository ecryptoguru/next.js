# A native form POST returns a fragment on Next.js 16.4.6

This reproduction for [vercel/next.js#102249](https://github.com/vercel/next.js/issues/102249) sends a form without running client JavaScript. The page combines a request-time component inside Suspense with a form that displays the result of a server action. The first GET shows `Count: 0`. The POST should return an HTML document showing `Count: 1`.

| Production build | POST | Action ran | Opening `html` and `body` tags | Text in `output` |
| --- | --- | --- | --- | --- |
| Next.js 16.4.6 | 200 | Yes | Both missing | No output element |
| Next.js 16.5.0-canary.68 | 200 | Yes | Both present | `Count: 1` |

Both runs used Node 24.17.0, React and React DOM 19.3.0, the same route files, and `next build` followed by `next start`. The verifier submits the inputs that Next.js actually emitted, checks the server log for the action, and parses the HTML response. These results describe the HTTP response, not a browser screenshot.

To repeat the stable run, copy this directory outside the Next.js repository into an empty directory. From that copy, run:

```sh
npm install --no-audit --no-fund
NEXT_TELEMETRY_DISABLED=1 npm run build
python3 verify-form.py --expect missing-document
```

For canary, start with a fresh copy of the same directory:

```sh
npm install --no-audit --no-fund --save-exact next@16.5.0-canary.68
NEXT_TELEMETRY_DISABLED=1 npm run build
python3 verify-form.py --expect updated-document
```

The verifier starts the production server on a temporary loopback port and writes its output to `server.log` in the copy. A mismatch fails the command.

[Next.js PR #100740](https://github.com/vercel/next.js/pull/100740) fixed document rendering for native server-action submissions. Its [regression test](https://github.com/vercel/next.js/blob/1bccd9517d01bde97ef03ac9f62abff52b488f0b/test/e2e/app-dir/mpa-server-action-html/mpa-server-action-html.test.ts) already checks the POST response and updated form state with JavaScript disabled. The fix commit is in the history of 16.5.0-canary.68 and is absent from the history of 16.4.6. This fixture records the version difference for any stable backport discussion. We did not author the upstream fix.
