import { requireApi } from '@/lib/api';
import type {
  BlackBook,
  BlackBookChapter,
  BlackBookSeries,
  BlackSocialStory,
  BookDraftInput,
} from '@/types/story';

const BOOKS = 'black_storybook_books';
const SERIES = 'black_storybook_series';
const CHAPTERS = 'black_storybook_chapters';
const STORIES = 'black_storybook_social_stories';

export async function listMyBooks(authorId: string): Promise<BlackBook[]> {
  const { data, error } = await requireApi()
    .from(BOOKS)
    .select('*')
    .eq('author_id', authorId)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as BlackBook[];
}

export async function listPublishedBooks(limit = 30): Promise<BlackBook[]> {
  const { data, error } = await requireApi()
    .from(BOOKS)
    .select('*')
    .eq('status', 'published')
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as BlackBook[];
}

export async function saveBook(
  authorId: string,
  input: BookDraftInput,
  bookId?: string,
): Promise<BlackBook> {
  const payload = {
    ...input,
    author_id: authorId,
    status: 'draft' as const,
    updated_at: new Date().toISOString(),
  };
  const query = requireApi().from(BOOKS);
  const result = bookId
    ? await query.update(payload).eq('id', bookId).eq('author_id', authorId).select('*').single()
    : await query.insert(payload).select('*').single();

  if (result.error) throw result.error;
  return result.data as BlackBook;
}

export async function publishBook(authorId: string, bookId: string): Promise<void> {
  const { error } = await requireApi()
    .from(BOOKS)
    .update({
      status: 'published',
      published_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', bookId)
    .eq('author_id', authorId);

  if (error) throw error;
}

export async function listSeries(bookId: string): Promise<BlackBookSeries[]> {
  const { data, error } = await requireApi()
    .from(SERIES)
    .select('*')
    .eq('book_id', bookId)
    .order('position');

  if (error) throw error;
  return (data ?? []) as BlackBookSeries[];
}

export async function createSeries(bookId: string, title: string): Promise<BlackBookSeries> {
  const client = requireApi();
  const { data: last, error: lastError } = await client
    .from(SERIES)
    .select('position')
    .eq('book_id', bookId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lastError) throw lastError;

  const { data, error } = await client
    .from(SERIES)
    .insert({
      book_id: bookId,
      title: title.trim(),
      position: (last?.position ?? -1) + 1,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as BlackBookSeries;
}

export async function listChapters(seriesId: string): Promise<BlackBookChapter[]> {
  const { data, error } = await requireApi()
    .from(CHAPTERS)
    .select('*')
    .eq('series_id', seriesId)
    .order('position');

  if (error) throw error;
  return (data ?? []) as BlackBookChapter[];
}

export async function saveChapter(
  authorId: string,
  input: {
    book_id: string;
    series_id: string;
    title: string;
    body: Record<string, unknown>;
    excerpt?: string;
  },
  chapterId?: string,
): Promise<BlackBookChapter> {
  const client = requireApi();
  let position: number | undefined;

  if (!chapterId) {
    const { data: last, error: lastError } = await client
      .from(CHAPTERS)
      .select('position')
      .eq('series_id', input.series_id)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastError) throw lastError;
    position = (last?.position ?? -1) + 1;
  }

  const payload = {
    ...input,
    ...(position === undefined ? {} : { position }),
    author_id: authorId,
    status: 'draft' as const,
    updated_at: new Date().toISOString(),
  };
  const query = client.from(CHAPTERS);
  const result = chapterId
    ? await query.update(payload).eq('id', chapterId).eq('author_id', authorId).select('*').single()
    : await query.insert(payload).select('*').single();

  if (result.error) throw result.error;
  return result.data as BlackBookChapter;
}

export async function publishChapter(authorId: string, chapterId: string): Promise<void> {
  const { error } = await requireApi()
    .from(CHAPTERS)
    .update({
      status: 'published',
      published_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', chapterId)
    .eq('author_id', authorId);

  if (error) throw error;
}

export async function createSocialStory(
  authorId: string,
  input: {
    title: string;
    description: string;
    category: string;
    cover_path: string;
    body: Record<string, unknown>;
    expires_at?: string | null;
  },
): Promise<BlackSocialStory> {
  const { data, error } = await requireApi()
    .from(STORIES)
    .insert({ ...input, author_id: authorId, status: 'published' })
    .select('*')
    .single();

  if (error) throw error;
  return data as BlackSocialStory;
}

export async function listSocialStories(limit = 30): Promise<BlackSocialStory[]> {
  const { data, error } = await requireApi()
    .from(STORIES)
    .select('*')
    .eq('status', 'published')
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as BlackSocialStory[];
}

export async function recordBookOpen(bookId: string): Promise<void> {
  const { error } = await requireApi().rpc(
    'black_storybook_record_book_view',
    { p_book_id: bookId },
  );

  if (error) throw error;
}

export async function recordStoryView(storyId: string): Promise<void> {
  const { error } = await requireApi().rpc(
    'black_storybook_record_story_view',
    { p_story_id: storyId },
  );

  if (error) throw error;
}

export async function recordChapterProgress(
  bookId: string,
  chapterId: string,
  progress: number,
): Promise<void> {
  const { error } = await requireApi()
    .from('black_storybook_reading_progress')
    .upsert({
      book_id: bookId,
      chapter_id: chapterId,
      progress_percent: Math.max(0, Math.min(100, progress)),
      last_read_at: new Date().toISOString(),
    }, { onConflict: 'reader_id,chapter_id' });

  if (error) throw error;
}

export async function listSavedBooks(readerId: string): Promise<BlackBook[]> {
  const client = requireApi();
  const { data: saved, error } = await client
    .from('black_storybook_saved_books')
    .select('book_id')
    .eq('reader_id', readerId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  const ids = (saved ?? []).map(row => row.book_id as string);
  if (!ids.length) return [];

  const { data, error: booksError } = await client
    .from(BOOKS)
    .select('*')
    .in('id', ids)
    .eq('status', 'published');

  if (booksError) throw booksError;
  const booksById = new Map((data ?? []).map(book => [book.id, book as BlackBook]));
  return ids.map(id => booksById.get(id)).filter((book): book is BlackBook => !!book);
}

export async function listReadingHistory(readerId: string): Promise<BlackBook[]> {
  const client = requireApi();
  const { data: progress, error } = await client
    .from('black_storybook_reading_progress')
    .select('book_id,last_read_at')
    .eq('reader_id', readerId)
    .order('last_read_at', { ascending: false })
    .limit(60);

  if (error) throw error;
  const ids = [...new Set((progress ?? []).map(row => row.book_id as string))];
  if (!ids.length) return [];

  const { data, error: booksError } = await client
    .from(BOOKS)
    .select('*')
    .in('id', ids)
    .eq('status', 'published');

  if (booksError) throw booksError;
  const booksById = new Map((data ?? []).map(book => [book.id, book as BlackBook]));
  return ids.map(id => booksById.get(id)).filter((book): book is BlackBook => !!book);
}
