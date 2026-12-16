# ADR-001: Build-time `swPrecache()` Vite plugin instead of Workbox

- **Status:** Accepted
- **Date:** 2026-12-15
- **Feature:** `20261211-portfolio-readiness`
- **Constitution rule:** `Build: Vite 6.x — no custom bundler config unless justified with an ADR`

## Context

MisFinanzas is an offline-first local-only SPA deployed on Vercel. Making it installable as a PWA with reliable offline navigation across all lazy-loaded routes requires precaching every hashed JS/CSS bundle produced by Vite and rotating cache names when the app changes.

## Decision

Keep a minimal (~30-line) `swPrecache()` Vite build plugin in `vite.config.ts` that reads the emitted JS/CSS bundle keys and shell files (`index.html`, `manifest.webmanifest`, `favicon.svg`, `public/sw.js`), computes a deterministic SHA-256 `VERSION`, and injects `VERSION` and `BUILD_FILES` into `dist/sw.js` during `closeBundle`.

Service worker lifecycle rules in `public/sw.js`:

- Do **not** call `self.skipWaiting()` during `install`: open tabs keep their active cache until closed or reloaded, preventing lazy-route chunk 404s during a deploy.
- Only cache navigation responses under `'/'` when `response.ok` and `Content-Type` includes `text/html`, preventing direct visits to `/robots.txt`, `/manifest.webmanifest`, or icons from overwriting the SPA shell.

## Alternatives considered

- **`vite-plugin-pwa` + Workbox:** battle-tested, but adds a large transitive dependency tree and generated service-worker build pipeline for a single static SPA with no API caching, background sync, or runtime routing rules.
- **Hand-maintained precache list:** impossible to maintain with Vite's content-hashed lazy chunks.

## Consequences

- Zero new runtime or build dependencies.
- `public/sw.js` stays readable and auditable in <80 lines; financial data never enters the Cache API.
- If the app ever requires runtime API caching or background sync, revisit `vite-plugin-pwa`.
