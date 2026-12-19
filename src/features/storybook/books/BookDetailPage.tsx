import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, Bookmark, Eye, PenLine } from 'lucide-react';
import { useAuth } from '@/app/AuthProvider';
import { requireApi } from '@/lib/api';
import { signedMedia } from '@/lib/data';
import type { BlackBook, BlackBookSeries } from '@/types/story';

interface AuthorProfile {
  display_name: string;
  username: string;
  avatar_url: string | null;
  avatar_path: string | null;
}

export function BookDetailPage() {
  const { bookId } = useParams();
  const { user } = useAuth();
  const [book, setBook] = useState<BlackBook | null>(null);
  const [author, setAuthor] = useState<AuthorProfile | null>(null);
  const [authorAvatar, setAuthorAvatar] = useState('');
  const [cover, setCover] = useState('');
  const [series, setSeries] = useState<BlackBookSeries[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      if (!bookId) return;

      try {
        const client = requireApi();
        const [bookResult, seriesResult] = await Promise.all([
          client.from('black_storybook_books').select('*').eq('id', bookId).single(),
          client.from('black_storybook_series').select('*').eq('book_id', bookId).order('position'),
        ]);

        if (bookResult.error) throw bookResult.error;
        if (seriesResult.error) throw seriesResult.error;
        if (!active) return;

        const loadedBook = bookResult.data as BlackBook;
        setBook(loadedBook);
        setSeries((seriesResult.data || []) as BlackBookSeries[]);

        const { data: authorRow } = await client
          .from('profiles')
          .select('display_name,username,avatar_url,avatar_path')
          .eq('id', loadedBook.author_id)
          .maybeSingle();

        if (active) {
          setAuthor(authorRow);
          if (authorRow?.avatar_path) {
            const avatarUrl = await signedMedia(authorRow.avatar_path);
            if (active) setAuthorAvatar(avatarUrl);
          } else {
            setAuthorAvatar(authorRow?.avatar_url || '');
          }
        }

        if (loadedBook.cover_path) {
          const coverUrl = await signedMedia(loadedBook.cover_path);
          if (active) setCover(coverUrl);
        }

        if (user) {
          const { data } = await client
            .from('black_storybook_saved_books')
            .select('book_id')
            .eq('book_id', bookId)
            .eq('reader_id', user.id)
            .maybeSingle();
          if (active) setSaved(!!data);
        }
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Could not load this book.');
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [bookId, user?.id]);

  async function toggleSave() {
    if (!user || !bookId) return;

    try {
      if (saved) {
        const { error: deleteError } = await requireApi()
          .from('black_storybook_saved_books')
          .delete()
          .eq('book_id', bookId)
          .eq('reader_id', user.id);
        if (deleteError) throw deleteError;
        setSaved(false);
      } else {
        const { error: insertError } = await requireApi()
          .from('black_storybook_saved_books')
          .insert({ book_id: bookId, reader_id: user.id });
        if (insertError) throw insertError;
        setSaved(true);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this book.');
    }
  }

  if (error && !book) return <p className="inline-error">{error}</p>;
  if (!book) return <div className="loading-state">Loading book…</div>;

  return (
    <section className="black-book-detail">
      {error && <p className="inline-error">{error}</p>}
      <section className="black-book-hero">
        <div className="black-book-hero-cover">
          {cover ? <img src={cover} alt={`${book.title} cover`} /> : <BookOpen size={54} />}
        </div>

        <div className="black-book-hero-copy">
          <span className="black-eyebrow">{book.category} · BLACK STORYBOOK</span>
          <div className="black-book-author">
            <span>
              {authorAvatar
                ? <img src={authorAvatar} alt="" />
                : author?.display_name?.[0] || 'B'}
            </span>
            <div>
              <b>{author?.display_name || 'BLACK Author'}</b>
              <small>@{author?.username || 'author'}</small>
            </div>
          </div>

          <h1>{book.title}</h1>
          {book.subtitle && <h2>{book.subtitle}</h2>}
          <p>{book.description}</p>
          <p className="black-author-about">
            {book.about_author || 'An author sharing ideas and stories with the BLACK network.'}
          </p>

          <div className="black-book-hero-meta">
            <span><Eye size={15} /> Reader analytics</span>
            <span><BookOpen size={15} /> {series.length} series</span>
          </div>

          <div className="black-book-hero-actions">
            <Link className="primary-button" to={`/storybook/books/${book.id}/read`}>
              Read book <BookOpen size={16} />
            </Link>
            <button className="secondary-button" onClick={() => void toggleSave()}>
              <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
              {saved ? 'Saved' : 'Save book'}
            </button>
            {user?.id === book.author_id && (
              <Link className="secondary-button" to={`/storybook/editor?book=${book.id}`}>
                <PenLine size={16} /> Edit
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="black-series-list">
        <span className="black-eyebrow">THE PUBLICATION</span>
        <h2>Series and chapters</h2>
        {series.map(item => (
          <article key={item.id}>
            <div>
              <b>{item.title}</b>
              <p>{item.description || 'Explore the chapters in this series.'}</p>
            </div>
            <Link to={`/storybook/books/${book.id}/read`}>Open series →</Link>
          </article>
        ))}
      </section>
    </section>
  );
}
