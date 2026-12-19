import { requireApi } from '@/lib/api';

export async function getRecentlySeenPostIds(userId: string, hours = 36): Promise<string[]> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const { data, error } = await requireApi()
    .from('black_feed_impressions')
    .select('post_id')
    .eq('user_id', userId)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(120);

  // Keep the established feed available if the optional tracking migration is pending.
  if (error) return [];
  return [...new Set((data ?? []).map(row => row.post_id as string))];
}

export async function recordPostImpression(
  userId: string,
  postId: string,
  dwellMs: number,
): Promise<void> {
  const { error } = await requireApi()
    .from('black_feed_impressions')
    .upsert({
      user_id: userId,
      post_id: postId,
      dwell_ms: Math.max(0, Math.round(dwellMs)),
    }, {
      onConflict: 'user_id,post_id,impression_day',
      ignoreDuplicates: true,
    });

  if (error) throw error;
}

export async function recordPostView(postId: string): Promise<void> {
  const { error } = await requireApi().rpc('black_record_post_view', {
    p_post_id: postId,
  });

  if (error) throw error;
}

export async function getPostViewCounts(postIds: string[]): Promise<Map<string, number>> {
  if (!postIds.length) return new Map();

  const { data, error } = await requireApi().rpc('black_get_post_view_counts', {
    p_post_ids: postIds,
  });

  if (error) throw error;

  return new Map(
    (data ?? []).map((row: { post_id: string; view_count: number | string }) => [
      row.post_id,
      Number(row.view_count),
    ]),
  );
}
