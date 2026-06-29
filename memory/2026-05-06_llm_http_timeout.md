# Memory: LLM / HTTP timeouts (May 2026)

Date: 2026-05-06

## Question
Remove LLM call timeout so local LM Studio / slow upstream calls are not cut off.

## Answer
There was no explicit `fetch` timeout in `server.js`. Node’s HTTP `Server` applies defaults (notably `requestTimeout`, often 5 minutes). Fix:

- **`server.js`**: Keep the `http.Server` from `app.listen()`, then set `server.requestTimeout = 0` and `server.headersTimeout = 0` (per Node docs, `0` disables those timeouts).
- **`vite.config.js` (dev)**: Under `server.proxy['/api']`, set `timeout: 0` and `proxyTimeout: 0` so the dev proxy does not abort long `/api/llm` responses.

Restart `pnpm dev` after changes.
