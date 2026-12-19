import { requireApi } from '@/lib/api';

export interface StorybookAnalytics {
  publishedBooks: number;
  draftBooks: number;
  bookViews: number;
  storyViews: number;
  chapters: number;
}

export async function getStorybookAnalytics(authorId: string): Promise<StorybookAnalytics> {
  const client = requireApi();
  const [publishedResult, draftResult, booksResult, storiesResult] = await Promise.all([
    client.from('black_storybook_books')
      .select('id', { count: 'exact', head: true })
      .eq('author_id', authorId)
      .eq('status', 'published'),
    client.from('black_storybook_books')
      .select('id', { count: 'exact', head: true })
      .eq('author_id', authorId)
      .eq('status', 'draft'),
    client.from('black_storybook_books')
      .select('id')
      .eq('author_id', authorId),
    client.from('black_storybook_social_stories')
      .select('id')
      .eq('author_id', authorId),
  ]);

  if (publishedResult.error) throw publishedResult.error;
  if (draftResult.error) throw draftResult.error;
  if (booksResult.error) throw booksResult.error;
  if (storiesResult.error) throw storiesResult.error;

  const bookIds = (booksResult.data ?? []).map(row => row.id as string);
  const storyIds = (storiesResult.data ?? []).map(row => row.id as string);

  if (!bookIds.length && !storyIds.length) {
    return {
      publishedBooks: publishedResult.count || 0,
      draftBooks: draftResult.count || 0,
      bookViews: 0,
      storyViews: 0,
      chapters: 0,
    };
  }

  const [viewsResult, chaptersResult, storyViewsResult] = await Promise.all([
    bookIds.length
      ? client.from('black_storybook_book_views')
          .select('id', { count: 'exact', head: true })
          .in('book_id', bookIds)
      : Promise.resolve({ count: 0, error: null }),
    bookIds.length
      ? client.from('black_storybook_chapters')
          .select('id', { count: 'exact', head: true })
          .in('book_id', bookIds)
      : Promise.resolve({ count: 0, error: null }),
    storyIds.length
      ? client.from('black_storybook_story_views')
          .select('id', { count: 'exact', head: true })
          .in('story_id', storyIds)
      : Promise.resolve({ count: 0, error: null }),
  ]);

  if (viewsResult.error) throw viewsResult.error;
  if (chaptersResult.error) throw chaptersResult.error;
  if (storyViewsResult.error) throw storyViewsResult.error;

  return {
    publishedBooks: publishedResult.count || 0,
    draftBooks: draftResult.count || 0,
    bookViews: viewsResult.count || 0,
    storyViews: storyViewsResult.count || 0,
    chapters: chaptersResult.count || 0,
  };
}
