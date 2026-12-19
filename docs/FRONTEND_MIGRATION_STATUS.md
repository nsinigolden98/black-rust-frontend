# Frontend migration status and verification

## Converted in this frontend

- Removed the previous hosted-backend SDK, its package dependency and lockfile entries, client configuration, client source file and database-migration directory.
- Added `src/lib/api.ts` as the single Rust HTTP/WebSocket client with bearer authentication and refresh-token rotation.
- Replaced registration/login with email OTP verification and password-reset code flows.
- Replaced profile, post, like, bookmark, follow, community, messaging, notification, opportunity, Storybook, status, admin and download call sites with Rust API endpoint mappings.
- Replaced direct object-storage access with upload-intent, presigned PUT, completion and signed-access flows.
- Replaced push-device persistence with the API device registration/deactivation endpoints.
- Replaced PDF processing invocation with the authenticated document extraction endpoint.
- Added `.env.example` with `VITE_API_URL` only.

## Known server-contract gaps (not fixable by a frontend-only change)

The current Rust API contract does not expose all operations the original UI used. These require server endpoints before the corresponding screens can be fully functional:

1. Storybook draft update/delete, individual book detail lookup, series listing, reading-progress retrieval and full chapter editing/ordering. The current API exposes discovery/create/publish, series/chapter creation, chapter listing and progress writes, but not the complete previous CRUD contract.
2. Community membership leave endpoint and complete membership-role/invitation workflows. Community listing, join, member listing, posts and messages are exposed.
3. Conversation list/history are exposed, but stable older-message cursor pagination, server-side typing presence and a dedicated member/read-cursor listing endpoint are not fully exposed. The client does not claim that local typing state is shared presence.
4. Some legacy table-shaped reads (such as full block/mute lists, all historical admin/review fields and aggregate Storybook view tables) need dedicated API response contracts rather than a generic table query.
5. Some nested relation payloads used by the original screens need feature-specific hydration from the Rust API; they cannot be reconstructed reliably from a plain REST response without matching server support.

The frontend API client intentionally reports unsupported resource mappings as errors instead of opening a direct database connection or silently falling back to a hosted service.

## Verification performed in this environment

- 60 TypeScript/TSX source files parsed with zero TypeScript transpilation syntax diagnostics.
- All relative and project-alias local imports resolve to files in this archive.
- The SDK is absent from `package.json` and `package-lock.json`.
- A source/config/docs scan found zero occurrences of the removed platform name or SDK package.
- The archive does not include a `node_modules` directory.

## Verification not completed

`npm ci` timed out while retrieving dependencies. Therefore `npm run typecheck` and `npm run build` could not be completed. The local Rust API, PostgreSQL and Redis were not available for end-to-end tests. Do not treat syntax parsing as a successful TypeScript typecheck or production build.
