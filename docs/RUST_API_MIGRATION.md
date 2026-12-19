# BLACK frontend API migration

## Connection
The React application uses `VITE_API_URL` and the API client in `src/lib/api.ts`. The client sends authenticated requests to the `/v1` API, rotates refresh tokens, signs out by revoking the refresh token, opens the authenticated WebSocket, and provides the feature endpoint mappings used by existing screens.

## Feature endpoint map
- Account lifecycle: `/auth/register`, `/auth/verify-email`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/resend-verification`.
- Profile and account safety: `/profiles/me`, `/profiles/{id}`, `/users/preferences`, `/users/block`, `/users/unblock`, `/users/mute`, `/users/unmute`, `/users/delete-account`, `/users/reports`, `/users/verification`.
- Social graph and content: `/feed`, `/posts`, `/comments/{post_id}`, `/likes/{post_id}`, `/bookmarks/{post_id}`, `/follows/{id}`, `/search`.
- Media: `/media/upload-intents`, direct PUT to the returned short-lived URL, `/media/complete`, `/media/access-batch`, `/media/{id}/access`.
- Messaging: `/messages/conversations`, `/messages/conversations/{id}/messages`, `/messages/conversations/{id}/read`; realtime at `/realtime/ws`.
- Communities: `/communities`, `/communities/{id}/join`, `/communities/{id}/members`, `/communities/{id}/posts`, `/communities/{id}/messages`.
- Storybook and status: `/storybook/*`, `/status-stories`.
- Notifications and devices: `/notifications`, `/notifications/read-all`, `/notifications/{id}/read`, `/notifications/preferences`, `/notifications/devices`.
- Opportunities, downloads and admin: `/opportunities`, `/download/*`, `/admin/*`.
- PDF extraction: multipart upload to `/documents/extract`.

## Important implementation notes
- No client-side PostgreSQL or Redis connection exists. All persistence and authorization belong to the Rust API.
- Media objects are uploaded with presigned URLs; the frontend does not receive object-storage credentials.
- Push registration sends device tokens to the API. The API is responsible for encrypting and storing them.
- Access tokens are short-lived. Refresh-token rotation and revocation are handled by the API client.
- The current browser client stores refresh credentials in local storage. Before shipping a native mobile build, use OS-backed secure storage.
- WebSocket delivery is authenticated. Typing/presence is not guaranteed by the backend protocol and should not be represented as a live server feature unless the server implements it.

## Local verification
Run `npm ci`, `npm run typecheck`, `npm run build`, then test each feature against the same local Rust API version. A frontend build alone does not prove API contract compatibility.
