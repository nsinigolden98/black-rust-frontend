import type { Post } from '@/types/database';

export type FeedCandidate = Post & {
  repostCount?: number;
};

export function scoreFeedCandidate(
  post: FeedCandidate,
  interests: Set<string>,
  followedIds: Set<string>,
  recentSeenIds: Set<string>,
): number {
  const category = (post.category || '').toLowerCase();
  const matchesInterest = [...interests].some(value => (
    value && (category.includes(value) || value.includes(category))
  ));
  const ageHours = Math.max(
    0,
    (Date.now() - new Date(post.created_at).getTime()) / 3_600_000,
  );
  const freshness = Math.max(0, 1 - ageHours / 72);
  const engagement = (post.likes?.length || 0) * 1.4
    + (post.comments?.length || 0) * 2
    + (post.repostCount || 0) * 2.2;
  const creatorBonus = followedIds.has(post.user_id) ? 2.5 : 0;
  const repeatPenalty = recentSeenIds.has(post.id) ? 100 : 0;

  return (matchesInterest ? 5 : 0)
    + creatorBonus
    + freshness * 3
    + Math.log1p(engagement)
    - repeatPenalty;
}
