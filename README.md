# BLACK — React frontend (Rust API edition)

This is the BLACK React 19 + TypeScript + Vite + Capacitor frontend converted to communicate with the separate BLACK Rust/Axum backend. The frontend no longer contains a hosted-backend SDK, direct SQL/database access, storage bucket credentials, or edge-function client.

## Local setup

1. Start the BLACK Rust backend and its PostgreSQL/Redis dependencies using the backend repository's local instructions.
2. Copy `.env.example` to `.env`.
3. Set `VITE_API_URL` to the Rust API origin (default `http://localhost:8080`). For Android emulator use `http://10.0.2.2:8080`; for a physical device use your development computer's LAN IP and configure backend CORS accordingly.
4. Run `npm ci` and `npm run dev`.
5. Run `npm run typecheck` and `npm run build` before packaging.

## API boundary

All authenticated requests go through `src/lib/api.ts`. It attaches the access token, rotates refresh tokens through `/v1/auth/refresh`, handles sign-out/revocation, and provides the feature API, WebSocket, signed-media and document-extraction clients. `src/lib/data.ts` handles browser-side image compression and signed object-storage uploads. The frontend never connects directly to PostgreSQL, Redis, email, or S3-compatible storage.

## Authentication

New accounts are created with email/password and verified using the one-time email code sent by the Rust API. Sign-in uses the API access/refresh token pair. Password reset uses the API email-code flow. The client stores tokens in browser local storage; for a production native mobile release, move token persistence to an OS-backed secure-storage plugin before shipping.

## Important compatibility notice

The API client maps the legacy UI data operations onto the Rust feature endpoints. The Rust backend contract is the authority for supported routes and request/response shapes. Several old UI query patterns (nested relation selection, typing presence, legacy review/admin workflows and some Storybook analytics) may need additional endpoint-specific adaptation if the current backend does not expose an equivalent. This archive is a frontend migration work product, not a claim that end-to-end integration has been run successfully. Verify against the exact backend version and run the typecheck/build plus local feature tests before using real accounts.
