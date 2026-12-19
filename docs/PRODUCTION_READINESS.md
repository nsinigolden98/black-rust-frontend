# Frontend release checklist

- Configure `VITE_API_URL` for the intended API origin.
- Confirm the API origin is allowed by backend CORS.
- Run `npm ci`, `npm run typecheck` and `npm run build`.
- Test registration, email verification, login, refresh after expiry, logout and password reset.
- Test profile/media changes, posts, comments, likes, bookmarks, follows, communities, Storybook, status stories, opportunities, notifications and account deletion.
- Test direct and group messages, pagination, read receipts and reconnect behaviour.
- Test Android/iOS push registration and notification tap routing on physical devices.
- Test private content and media authorization with multiple accounts.
- Use OS-backed secure storage for native refresh credentials before production release.
- Run accessibility, responsive layout, offline/retry, API error and performance checks.

A successful frontend build does not establish backend integration correctness. The complete feature checklist must be tested against the exact Rust API release before production rollout.
