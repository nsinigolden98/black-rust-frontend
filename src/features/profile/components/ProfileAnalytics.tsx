import type { StorybookAnalytics } from '@/features/storybook/services/analyticsService';
export function ProfileAnalytics({ stats }: { stats: StorybookAnalytics }) {
 return <section className="profile-storybook-stats" aria-label="Storybook analytics"><div><b>{stats.publishedBooks}</b><span>Published</span></div><div><b>{stats.draftBooks}</b><span>Drafts</span></div><div><b>{stats.chapters}</b><span>Chapters</span></div><div><b>{stats.bookViews}</b><span>Book views</span></div><div><b>{stats.storyViews}</b><span>Story views</span></div></section>;
}
