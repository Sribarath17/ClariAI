<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f29b6eb0-210f-462a-8ff1-a8c70b63966c

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Configure the environment. Copy `.env.example` to `.env` (or `.env.local`, which is also read) and set:
   - `GEMINI_API_KEY` — required for AI analysis/chat/comparison. Used only by the server (`server.ts`); never exposed to the browser bundle or the extension. Without it those endpoints return `503` and the app reports the missing configuration instead of faking output.
   - `FIREBASE_PROJECT_ID` — optional; only if administrator token verification should target a project other than the one in `firebase-applet-config.json`.
3. Run the app:
   `npm run dev`

## Security model

- **Administrator authorization** is enforced in three layers that must stay in sync:
  1. `firestore.rules` (`isAdmin()`) — the root of trust for all protected data.
  2. `server/adminAuth.ts` (`AUTHORIZED_ADMIN_EMAIL`) — server-side verification of the caller's Firebase ID token for `/api/admin/sync-knowledge`.
  3. `src/types/admin.ts` (`AUTHORIZED_ADMIN_EMAIL`) — defense-in-depth UI gating only (never trusted by itself).
- The single authorized administrator email is currently `sb9176478370@gmail.com`.
- **Per-user document isolation** is enforced server-side. `/api/analyze-document`, `/api/chat`, `/api/chat-stream` and `/api/chat-document` run `server/userAuth.ts`, which verifies the caller's Firebase ID token (RS256 against Google's public JWKS) and derives the user identity from the token only. The in-memory document cache (`server/documentCache.ts`) is namespaced by that verified uid and ownership-checked on every read; unauthenticated requests can never read or populate it. Browser clients attach the token automatically (`src/services/api.ts`), while the Chrome extension keeps working because it sends document text inline per request.
- Firebase web config values in `firebase-applet-config.json` (including the API key) are public by design; data protection relies on the Security Rules. The Gemini key is server-only.

## Deploying Firestore Security Rules

The hardened rules in `firestore.rules` must be deployed to take effect. This repo does **not** deploy automatically.

- **Target project:** `ultimate-splice-jgmzr`
- **Target database:** `ai-studio-clariai-f29b6eb0-210f-462a-8ff1-a8c70b63966c` (a named database, not `(default)`)
- **Config:** `firebase.json` + `.firebaserc` point the CLI at `firestore.rules` and the database above.
- **Prerequisites:** Node.js, a Firebase CLI (`npm i -g firebase-tools`, v12.6+ for named-database rules), and credentials with Firestore rules access to `ultimate-splice-jgmzr` (`firebase login`).
- **Deploy (run deliberately, when ready):**
  `firebase deploy --only firestore:rules`
- **Optional local rules tests:** `@firebase/rules-unit-testing` + the Firestore emulator are not installed in this repo; install them (and Java) to run rules unit tests.

## Tests

- `npm run test:agreement` — agreement detection suite (12 cases).
- `npm run test:admin-auth` — admin ID-token verification and endpoint authorization suite.
- `npm run test:cross-user` — cross-user document isolation suite (cache scoping, anonymous access, spoofed identity).
- `npm run lint` — TypeScript check.
- `npm run build` / `npm run build:extension` — frontend and extension builds.

