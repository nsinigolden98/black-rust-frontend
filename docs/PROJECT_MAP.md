# BLACK project map

- `src/app`: application routes and Rust API-backed authentication context.
- `src/components`: shared application shell, navigation and UI components.
- `src/features`: authentication, feed, profiles, messages, communities, Storybook, status, opportunities, settings, downloads and administration screens.
- `src/lib/api.ts`: single HTTP/WebSocket authentication and feature API boundary.
- `src/lib/data.ts`: browser image compression, signed media upload/access and social action helpers.
- `src/lib/push.ts`: native push-device registration with the Rust API.
- `docs/RUST_API_MIGRATION.md`: endpoint map and local verification guidance.

The frontend is a client only. PostgreSQL, Redis, email delivery, media object storage, push delivery and authorization are server responsibilities.
