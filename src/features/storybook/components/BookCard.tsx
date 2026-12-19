import { BookOpen, Eye } from 'lucide-react';
import type { BlackBook } from '@/types/story';

interface BookCardProps {
  book: BlackBook;
  author?: string;
  onOpen: () => void;
}

export function BookCard({ book, author, onOpen }: BookCardProps) {
  return (
    <article className="black-book-card">
      <button
        className="black-book-cover"
        type="button"
        onClick={onOpen}
        aria-label={`Open ${book.title}`}
      >
        {book.cover_path ? (
          <img src={book.cover_path} alt={`${book.title} cover`} loading="lazy" />
        ) : (
          <span>
            <BookOpen size={32} />
            <b>{book.title}</b>
          </span>
        )}
      </button>

      <div className="black-book-card-copy">
        <span className="black-eyebrow">{book.category}</span>
        <h3>
          <button type="button" onClick={onOpen}>{book.title}</button>
        </h3>
        <p>{book.description}</p>
        <div className="black-book-card-meta">
          <span>{author || 'BLACK author'}</span>
          <span><Eye size={13} /> Storybook</span>
          <span><BookOpen size={13} /> Read</span>
        </div>
      </div>
    </article>
  );
}
