# BLACK Storybook implementation notes

This implementation extends the existing BLACK application. It does not replace the current authentication, profile, post, notification, community, messaging, or opportunity systems.

## Existing data reused

- `profiles`: account identity, author display name, username, avatar, and profile bio.
- `posts` and `post_media`: ordinary social feed content and media.
- `bookmarks`: saved ordinary posts.
- `notifications`: existing in-app notifications and unread count.
- `follows`, `blocks`, and the existing visibility functions/policies: existing network and privacy rules.
- `black-media` storage bucket: private image storage. Storybook media is stored under the authenticated user's existing folder prefix.

No second profile, user, post, or notification table is introduced.

## New namespaced tables

| Table | Purpose |
|---|---|
| `black_storybook_books` | Book metadata, cover, author description, category and publication state. |
| `black_storybook_series` | Ordered series belonging to a book. |
| `black_storybook_chapters` | Ordered chapters and rich HTML document content. |
| `black_storybook_social_stories` | Image/text social stories with optional expiry. |
| `black_storybook_saved_books` | Reader's saved book library. |
| `black_storybook_reading_progress` | Per-reader chapter progress and last-read time. |
| `black_storybook_book_views` | Deduplicated daily book views. |
| `black_storybook_story_views` | Deduplicated daily social-story views. |
| `black_feed_impressions` | Per-user daily post exposure and dwell time. |
| `black_post_view_events` | Qualified, deduplicated post views. |

## Migration order

Apply these additive migrations after the existing BLACK canonical database and its required production migrations have been applied:

1. `202612150001_black_storybook.sql`
2. `202612150002_black_story_analytics.sql`
3. `202612150003_black_feed_impressions.sql`

They do not drop or recreate existing application tables. Review them against the live BLACK Rust API schema before production execution. The supplied ZIP contains only `202612040001_black_production_foundation.sql`, while `docs/DATABASE_TABLE_MAP.md` references two additional migrations that are not present in the ZIP. Confirm whether those later migrations are already deployed before relying on their database objects.

## Storybook capabilities in this patch

- Separate Storybook route and discovery page.
- Image/text social stories with cover, title, category, short description and 24-hour expiry.
- Feed story rail and book-publication cards.
- Book cover, title, subtitle, description, category and author-about fields.
- Multiple series per book and multiple chapters per series.
- Rich editor with headings, paragraph, quote, bold, italic, underline, strike-through, lists, links, undo/redo and inline image insertion.
- Chapter draft saving and debounced autosave.
- PDF text extraction through the authenticated Rust API PDF extraction endpoint (`POST /v1/documents/extract`), with editable output and scanned-page warnings.
- Book reader, saved library, reading history and profile Storybook/Drafts tabs.
- Book/story view tracking and post impression/view tracking.

## PDF import limitations

The Rust API extracts selectable PDF text (up to 15 MB and 100 pages). It reports pages without extractable text. OCR for scanned pages, complex layout reconstruction, and extraction of embedded PDF images are not implemented in this patch; authors can correct extracted text and insert images in the editor.

## Media limits

`uploadImage` performs browser-side WebP conversion and enforces these limits before upload:

- Profile image: 500 KB.
- Cover image: 800 KB.
- Post, story and chapter image: 1.2 MB.
- Source image accepted for processing: up to 20 MB.
- PDF import: 15 MB and 100 pages.

The existing `black-media` bucket has an 8 MB storage cap and remains private. A namespaced storage read policy permits signed access only to media referenced by published Storybook content.

## Feed ranking and views

The feed now uses a stable `(created_at, id)` keyset cursor. For You excludes recent impressions where possible, and uses interest, followed-author, freshness and engagement signals. Exposure is recorded after a post remains substantially visible for a short dwell interval. A qualified post view is recorded separately and is deduplicated to one view per authenticated viewer per post per UTC day. Authors' own views are excluded.

## Validation still required before production

- Run all migrations against the actual BLACK Rust API project and inspect RLS behavior with two test accounts.
- Start the Rust API with document extraction enabled.
- Confirm the existing `black-media` bucket and storage policies are present.
- Run `npm ci`, `npm run build`, Android `cap sync`, and end-to-end tests. The local environment used to prepare this patch could not complete dependency installation, so a full TypeScript/build verification was not possible here.
- Test PDF extraction with text-based, scanned, large and malformed documents.
- Test book ownership, draft privacy, public chapter visibility, saved library, reading progress, view deduplication and feed repetition with real BLACK Rust API users.
