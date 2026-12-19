import { BookOpen } from 'lucide-react';
import type { BlackBook } from '@/types/story';

interface BookFeedCardProps {
  book: BlackBook;
  authorName?: string;
  onOpen: () => void;
}

export function BookFeedCard({ book, authorName, onOpen }: BookFeedCardProps) {
  return (
    <article className="black-book-feed-card">
      <button
        type="button"
        className="black-book-feed-cover"
        onClick={onOpen}
        aria-label={`Open ${book.title}`}
      >
        {book.cover_path ? (
          <img src={book.cover_path} alt={`${book.title} cover`} loading="lazy" />
        ) : (
          <BookOpen size={30} />
        )}
      </button>

      <div className="black-book-feed-copy">
        <span className="black-eyebrow">STORYBOOK · {book.category}</span>
        <h3>
          <button type="button" onClick={onOpen}>{book.title}</button>
        </h3>
        <p>{book.description}</p>
        <div>
          <span>By {authorName || 'BLACK author'}</span>
          <span><BookOpen size={13} /> Open to read</span>
        </div>
      </div>
    </article>
  );
}
