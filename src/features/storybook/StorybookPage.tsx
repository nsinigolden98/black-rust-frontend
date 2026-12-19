import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Plus, Search, Sparkles } from 'lucide-react';
import { useAuth } from '@/app/AuthProvider';
import { requireApi } from '@/lib/api';
import { signedMediaMany } from '@/lib/data';
import type { BlackBook } from '@/types/story';
import { BookCard } from './components/BookCard';
import { BookGridSkeleton } from './components/BookGridSkeleton';
import {
  listMyBooks,
  listPublishedBooks,
  listReadingHistory,
  listSavedBooks,
} from './services/storybookService';

type StorybookTab = 'discover' | 'my-books' | 'drafts' | 'library' | 'history';
type BookWithAuthor = BlackBook & { authorName?: string };

const categories = [
  'Founder journey',
  'Innovation',
  'Business',
  'Technology',
  'Leadership',
  'Personal growth',
  'Education',
  'Fiction',
  'Other',
];

export function StorybookPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState<BookWithAuthor[]>([]);
  const [tab, setTab] = useState<StorybookTab>(() => { const value = searchParams.get('tab'); return value && ['discover','my-books','drafts','library','history'].includes(value) ? value as StorybookTab : 'discover'; });
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');

    try {
      let booksPromise: Promise<BlackBook[]>;

      if (tab === 'discover') {
        booksPromise = listPublishedBooks(60);
      } else if (tab === 'library') {
        booksPromise = listSavedBooks(user.id);
      } else if (tab === 'history') {
        booksPromise = listReadingHistory(user.id);
      } else {
        booksPromise = listMyBooks(user.id).then(rows => (
          rows.filter(book => tab === 'drafts'
            ? book.status === 'draft'
            : book.status !== 'draft')
        ));
      }

      const publications = await booksPromise;

      const coverPaths = publications
        .map(book => book.cover_path)
        .filter((path): path is string => !!path);
      const authorIds = [...new Set(publications.map(book => book.author_id))];

      const authorResult = authorIds.length
        ? await requireApi()
            .from('profiles')
            .select('id,display_name')
            .in('id', authorIds)
        : { data: [] };

      const coverUrls = coverPaths.length
        ? await signedMediaMany(coverPaths)
        : [];
      const authorMap = new Map(
        (authorResult.data || []).map(person => [person.id, person.display_name]),
      );

      let coverIndex = 0;
      setBooks(publications.map(book => ({
        ...book,
        authorName: authorMap.get(book.author_id) || 'BLACK author',
        cover_path: book.cover_path ? coverUrls[coverIndex++] : null,
      })));

    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load Storybook.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, tab]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const value = searchParams.get('tab');
    if (value && ['discover','my-books','drafts','library','history'].includes(value)) setTab(value as StorybookTab);
  }, [searchParams]);
  function changeTab(value: StorybookTab) {
    setTab(value);
    setSearchParams(value === 'discover' ? {} : { tab: value }, { replace: true });
  }

  const visibleBooks = books.filter(book => {
    const matchesCategory = categoryFilter === 'All categories'
      || book.category === categoryFilter;
    const searchableText = `${book.title} ${book.description} ${book.category}`;
    return matchesCategory && searchableText.toLowerCase().includes(query.toLowerCase());
  });

  return (
    <section className="black-storybook-page">
      <header className="black-storybook-hero">
        <div>
          <span className="black-eyebrow">A NEW CHAPTER FOR BLACK</span>
          <h1>Ideas deserve <em>to be read.</em></h1>
          <p>Publish your thinking, build a body of work and give your ideas a place to grow.</p>
          <div className="black-storybook-hero-actions">
            <Link to="/storybook/editor" className="primary-button">
              <Plus size={16} /> Create a book
            </Link>
            <button className="secondary-button" onClick={() => navigate('/home?createStory=1')}>
              Add a 24-hour status
            </button>
          </div>
        </div>
        <div className="black-storybook-hero-art">
          <BookOpen size={76} />
          <Sparkles size={22} />
        </div>
      </header>

      <section className="black-storybook-toolbar">
        <div className="black-storybook-tabs">
          <button className={tab === 'discover' ? 'active' : ''} onClick={() => changeTab('discover')}>Discover</button>
          <button className={tab === 'my-books' ? 'active' : ''} onClick={() => changeTab('my-books')}>My publications</button>
          <button className={tab === 'drafts' ? 'active' : ''} onClick={() => changeTab('drafts')}>Drafts</button>
          <button className={tab === 'library' ? 'active' : ''} onClick={() => changeTab('library')}>Saved</button>
          <button className={tab === 'history' ? 'active' : ''} onClick={() => changeTab('history')}>History</button>
        </div>

        <div className="black-storybook-filters">
          <label className="black-story-search">
            <Search size={16} />
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search books and ideas"
            />
          </label>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={event => setCategoryFilter(event.target.value)}
          >
            <option>All categories</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
        </div>
      </section>

      <section className="black-book-discovery">
        <div className="black-section-heading">
          <div>
            <span className="black-eyebrow">
              {tab === 'discover' ? 'CURATED FROM THE NETWORK'
                : tab === 'drafts' ? 'YOUR WORK IN PROGRESS'
                  : tab === 'library' ? 'YOUR SAVED BOOKS'
                    : tab === 'history' ? 'YOUR READING JOURNEY'
                      : 'YOUR AUTHOR LIBRARY'}
            </span>
            <h2>
              {tab === 'discover' ? 'Explore publications'
                : tab === 'drafts' ? 'Your drafts'
                  : tab === 'library' ? 'Saved library'
                    : tab === 'history' ? 'Reading history'
                      : 'Your books'}
            </h2>
          </div>
          <span>{visibleBooks.length} publications</span>
        </div>

        {error && <p className="inline-error">{error}</p>}
        {loading ? (
          <BookGridSkeleton />
        ) : visibleBooks.length ? (
          <div className="black-book-grid">
            {visibleBooks.map(book => (
              <BookCard
                key={book.id}
                book={book}
                author={book.authorName}
                onOpen={() => navigate(`/storybook/books/${book.id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="black-storybook-empty">
            <BookOpen size={34} />
            <h3>
              {tab === 'drafts' ? 'No drafts yet'
                : tab === 'library' ? 'Your saved books will live here.'
                  : tab === 'history' ? 'Your reading history will appear here.'
                    : 'A space for your next great idea.'}
            </h3>
            <p>
              {tab === 'discover' ? 'Published books from the BLACK network will appear here.'
                : tab === 'library' ? 'Save a publication to find it here again.'
                  : tab === 'history' ? 'Open a book and your reading progress will be saved here.'
                    : 'Create your first publication and continue building it here.'}
            </p>
            <Link className="primary-button" to="/storybook/editor">Create a book</Link>
          </div>
        )}
      </section>

    </section>
  );
}
