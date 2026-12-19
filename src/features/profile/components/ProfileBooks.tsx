import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { signedMediaMany } from '@/lib/data';

export interface ProfileBookItem {
  id: string;
  title: string;
  description: string;
  category: string;
  cover_path?: string | null;
}

interface ProfileBooksProps {
  books: ProfileBookItem[];
  drafts: boolean;
}

export function ProfileBooks({ books, drafts }: ProfileBooksProps) {
  const [covers, setCovers] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;

    async function loadCovers() {
      const entries = books.filter(book => book.cover_path);
      if (!entries.length) {
        setCovers({});
        return;
      }

      try {
        const urls = await signedMediaMany(
          entries.map(book => book.cover_path as string),
        );
        if (active) {
          setCovers(Object.fromEntries(
            entries.map((book, index) => [book.id, urls[index]]),
          ));
        }
      } catch {
        if (active) setCovers({});
      }
    }

    void loadCovers();
    return () => {
      active = false;
    };
  }, [books]);

  if (!books.length) {
    return (
      <div className="empty-state">
        <h2>{drafts ? 'No drafts yet.' : 'No books published yet.'}</h2>
        <p>Your Storybook publications will appear here.</p>
      </div>
    );
  }

  return (
    <div className="profile-book-list">
      {books.map(book => (
        <Link
          className="profile-book-tile"
          key={book.id}
          to={drafts ? `/storybook/editor?book=${book.id}` : `/storybook/books/${book.id}`}
        >
          <span>
            {covers[book.id]
              ? <img src={covers[book.id]} alt={`${book.title} cover`} loading="lazy" />
              : <BookOpen size={20} />}
          </span>
          <div>
            <b>{book.title}</b>
            <small>{book.category} · {drafts ? 'Draft' : 'Published'}</small>
            <p>{book.description}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
