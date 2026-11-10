# ClariAI Extension — Automatic T&C Detection: Final Report

Date: 2026-10-19 · Expert real-browser verification (Microsoft Edge, MV3, real backend)

---

## A. Issues fixed this round

| # | Issue | Fix | Verified by |
|---|-------|-----|-------------|
| 1 | Real-browser verification missing | Full Playwright suite against the **built** extension in Edge (28 scenarios) | `npm run test:browser` → 26 PASS / 2 SKIP / **0 FAIL** |
| 2 | Agreements in cross-origin iframes unreached / lost relay | `all_frames` injection + **durable relay**: SW stores per-tab in `chrome.storage.session`, retries 5×, and the top frame **pulls** via `GET_FRAME_RELAY` at registration (kills the document_idle race) | Scenario N, S PASS |
| 3 | Sandboxed (`<iframe sandbox>`) agreements silently missed | Extension scripts run inside sandboxed frames (Chrome injects them despite page-sandbox); durable relay now renders the full widget top-frame. Fallback pill ("Open in new tab") retained if ever unreachable | Scenario S PASS: "durable relay rendered the widget in the top frame" |
| 4 | PDF agreements unreadable (Chrome PDF viewer) | **Consent-based** flow: toolbar icon / page pill → SW fetches bytes → MV3 **offscreen document** parses with pdf.js → handoff token → app opens. Scans fail honestly; manual upload always preserved | Scenarios R, S(pdf.js), R2, R3, R4 PASS |
| 5 | Handoff blocked by login wall (guest signed-out) | Guest branch in `src/App.tsx` renders the detector view standalone for a valid token (token = authorization for that single document, no identity) | Qc PASS + guest suite 5/5 (`npm run test:guest-handoff`) |
| 6 | Widget collisions | Same render slot logic proven vs fixed checkout/cookie bars & floating buttons (O PASS) | Scenario O PASS |
| 7 | Backend URL configuration / packaging policy | `scripts/extension-config.js`: explicit `CLARIAI_BACKEND_URL` honored; invalid/insecure URLs hard-fail; `CLARIAI_PRODUCTION_PACKAGE=1` without URL hard-fails (*never guessed*); zip produced only via this gate; manifest paths verified | `test:build-config` 9/9, scenario P PASS |
| 8 | Duplicate prevention / dismissal / grounded-AI pipeline | Preserved and re-verified (K, I/M, L PASS — see below) | unchanged |

UI/UX of the ClariAI website was **not changed**: all edits are extension-side, test scripts, build config, plus the single guest-branch in `App.tsx` (no visual change without a handoff token).

## B. Real browser test status (`npm run test:browser`, built extension in Edge)

**26 PASS · 0 FAIL · 2 SKIP — Total 28.**

- A no-popup, zero-AI ✔ · B footer link ✔ · C/G3 privacy-page" no popup ✔ · G1/G2/G4 cookie banner, overlay, `<dialog>` ✔ · D/D2 T&C detection incl. late-reveal ✔
- **E/F (AI-grounded figures Q&A): SKIP — Gemini free-tier quota exhausted (`429 RESOURCE_EXHAUSTED`, probe honest-500s).** Earlier the same day both PASSED with **real grounded output** (artifact `tests/artifacts/loan-analysis-rendered.txt`: INR 500,000 · 11.50% · 60 months · 2.5% foreclosure · 90-day default — figures exist only in the agreement).
- K classification + duplicate prevention ✔ · L truthful failure, no fake analysis ✔ · H SPA route change ✔
- N cross-origin iframe relay ✔ · O collision avoidance ✔ · I/M dismissal persistence ✔ · P options/backend validation ✔
- Handoff: Q (widget button), Qb (service-worker path), **Qc (guest signed-out, in-app UI, token stripped, single-use)** ✔
- PDF: R pill/consent ✔ · S pdf.js extraction of a real PDF ✔ · S2 full SW plumbing ✔ · R2 consent→extraction→token-only handoff ✔ · R3 PDF-link hint ✔ · R4 scanned PDF → truthful failure, no handoff ✔

## C. Iframe coverage & limitations (honest)

- Ordinary cross-origin iframes: detected in-frame; tiny (<480px) frames relay to the top frame — one analyze request for top+frame duplicates (N).
- Sandboxed frames: covered as shown in B/3.
- `srcdoc`/`about:blank` frames cannot be matched by src-based fallback heuristics — pillar candidate detection requires an http(s) `src`. The fallback pill's "Open in new tab" still covers these if the frame never relays.
- Cross-origin claims are scoped to `all_frames: true` + `<all_urls>` host permissions; sites with overridden CSP frames (`csp`) are read-only-safe (no page-script interference beyond our own widget root).

## D. PDF behavior

- Automatic analysis of PDFs **never happens silently**. `chrome.action` click or the on-page pill is explicit consent for text extraction.
- Text-layer PDFs: extracted via pdf.js in an offscreen document, then handed to the app via one-time token — the URL contains **only** the opaque token (R2, S2).
- PDF links on pages get a hint pill (R3).
- Scanned/image-only PDFs: honest error named in the pill ("No extractable text…"), no handoff created, Analyze stays enabled (R4). Manual upload path always available (pill's second button: "Upload manually").

## E. Handoff result (secure transfer to the full app)

- URL contains the opaque 64-hex token only — never text (server strips/never echoes; Q/Qb/Qc assert).
- Token is **single-use** (replay → rejected both in Qb and Qc).
- Signed-out guests reach the transferred agreement without re-pasting: notice "Agreement received securely from the ClariAI browser extension — analyzed below." (Qc PASS; guest suite 5/5).
- Tokens abandoned mid-flight (e.g. dev-server reload) are burned server-side by the tests so stale tokens cannot linger.

## F. Widget behavior

- Collision avoidance vs fixed bars / buttons verified (O).
- Frame-relayed widgets render in the top frame with dedupe by contentHash; the page's own detection always wins over relayed fallbacks.
- Dismissal persists across reloads (I/M); single AI request per unique agreement (K).

## G. Build & package results

- `npm run build` ✔ · `npm run build:extension` ✔ (content, service worker, options, **offscreen pdf.js bundle + worker**, zipped)
- Manifest check: **9 references verified** at build time (background, content, options, offscreen, icons).
- Bundle scan: **no API keys / Gemini keys** in `dist-extension` or the packaged zip.
- Zip: `public/clariai-extension.zip` (~1.0 MB) rebuilt with the explicitly supplied backend origin below baked in.

## H. Production configuration (explicit, never guessed)

- Config module: `scripts/extension-config.js` — `resolveBackendConfig()` returns the explicit permitted `https://` origin when `CLARIAI_BACKEND_URL` is set; invalid/insecure values and `ftp:`/plain-http non-local origins are rejected with a clear error; `CLARIAI_PRODUCTION_PACKAGE=1` without an explicit URL **hard-fails** the build.
- No production URL was invented. This environment explicitly supplies `CLARIAI_BACKEND_URL=https://ais-dev-22qhk4t3evavjjhosmb3ty-948912754658.asia-southeast1.run.app` (the project's standing deployed origin), which is what the packaged zip carries. For a self-hosted prod build, set `CLARIAI_BACKEND_URL=https://<your origin>` before `npm run build:extension`.

## I. Remaining blockers / honest caveats

1. **Gemini quota** — E/F could not be re-run to PASS at the end of this session (429, resets within ~15h). Grounded-figure evidence from the earlier same-day passing run is preserved (artifact + suite logs).
2. **Memory-constrained runner** — this Windows host hit paging-file limits during long suites; two transient, reproducible-in-isolation test artifacts were fixed by hardening the tests (relay pull, guest retry), not by weakening assertions.
3. **PDF viewer limitation is by design** — Chrome's privileged PDF viewer cannot be auto-scraped; consent extraction + manual upload is the compliant solution.
4. **`srcdoc`/`about:blank` embeds** may still miss the src-based fallback heuristic if a frame never relays (documented above).

### Suite artifact locations
- Full run log: `tests/browser-results-final.txt` · proxy errors: `tests/artifacts/proxy-errors.txt`
- Grounded-AI evidence: `tests/artifacts/loan-analysis-rendered.txt`
- Guest handoff failure-proof strategy: `scripts/run-guest-handoff-test.mjs` (5/5), Qc in `scripts/run-browser-tests.mjs`
- Repro tools kept for future audits: `scripts/repro-frame-fallback.mjs`, `scripts/debug-handoff.mjs`
