import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { requireApi } from '@/lib/api';
import { useAuth } from '@/app/AuthProvider';
import { signedMediaMany } from '@/lib/data';
import type { BlackBook, BlackBookChapter, BlackBookSeries } from '@/types/story';
import { sanitizeEditorHtml } from '../editor/EditorExtensions';
import { recordBookOpen, recordChapterProgress } from '../services/storybookService';

export function BookReader() {
  const { bookId } = useParams();
  const { user } = useAuth();
  const [book, setBook] = useState<BlackBook | null>(null);
  const [series, setSeries] = useState<BlackBookSeries[]>([]);
  const [chapters, setChapters] = useState<BlackBookChapter[]>([]);
  const [active, setActive] = useState(0);
  const [error, setError] = useState('');
  const progressTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let live = true;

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

        const seriesRows = (seriesResult.data || []) as BlackBookSeries[];
        const seriesIds = seriesRows.map(item => item.id);
        const chapterResult = seriesIds.length
          ? await client
              .from('black_storybook_chapters')
              .select('*')
              .in('series_id', seriesIds)
              .eq('status', 'published')
              .order('position')
          : { data: [], error: null };

        if (chapterResult.error) throw chapterResult.error;
        if (!live) return;

        const order = new Map(seriesRows.map((item, index) => [item.id, index]));
        const chapterRows = ((chapterResult.data || []) as BlackBookChapter[]).sort((a, b) => (
          (order.get(a.series_id) ?? 0) - (order.get(b.series_id) ?? 0)
          || a.position - b.position
        ));

        const mediaPaths: string[] = [];
        chapterRows.forEach(chapter => {
          const html = typeof chapter.body?.html === 'string' ? chapter.body.html : '';
          const document = new DOMParser().parseFromString(html, 'text/html');
          document.querySelectorAll('img[data-storage-path]').forEach(image => {
            const path = image.getAttribute('data-storage-path');
            if (path) mediaPaths.push(path);
          });
        });

        const mediaUrls = mediaPaths.length ? await signedMediaMany(mediaPaths) : [];
        let mediaIndex = 0;
        const resolvedChapters = chapterRows.map(chapter => {
          const html = typeof chapter.body?.html === 'string' ? chapter.body.html : '';
          const document = new DOMParser().parseFromString(html, 'text/html');
          document.querySelectorAll('img[data-storage-path]').forEach(image => {
            const path = image.getAttribute('data-storage-path');
            if (path) image.setAttribute('src', mediaUrls[mediaIndex++] || '');
          });
          return {
            ...chapter,
            body: { ...chapter.body, html: document.body.innerHTML },
          };
        });

        setBook(bookResult.data as BlackBook);
        setSeries(seriesRows);
        setChapters(resolvedChapters);
      } catch (reason) {
        if (live) {
          setError(reason instanceof Error ? reason.message : 'Could not open this book.');
        }
      }
    }

    void load();
    return () => {
      live = false;
    };
  }, [bookId]);

  const chapter = chapters[active];

  useEffect(() => {
    if (!user || !chapter) return;

    // Capture the narrowed values before entering the async function.
    // TypeScript cannot assume `user` remains non-null across that closure.
    const readerId = user.id;
    const chapterId = chapter.id;
    let active = true;

    async function restoreProgress() {
      const { data, error: progressError } = await requireApi()
        .from('black_storybook_reading_progress')
        .select('progress_percent')
        .eq('reader_id', readerId)
        .eq('chapter_id', chapterId)
        .maybeSingle();

      if (!active || progressError || !data || data.progress_percent <= 0) return;
      window.setTimeout(() => {
        if (!active) return;
        const container = document.querySelector<HTMLElement>('.main-column');
        const maximum = container
          ? container.scrollHeight - container.clientHeight
          : document.documentElement.scrollHeight - window.innerHeight;
        const target = Math.max(0, maximum) * (Number(data.progress_percent) / 100);
        if (container) container.scrollTop = target;
        else window.scrollTo({ top: target, behavior: 'smooth' });
      }, 120);
    }

    void restoreProgress();
    return () => {
      active = false;
    };
  }, [chapter?.id, user?.id]);

  useEffect(() => {
    if (!bookId || !chapter) return;

    const timer = window.setTimeout(() => {
      void recordBookOpen(bookId).catch(() => undefined);
      void recordChapterProgress(bookId, chapter.id, 0).catch(() => undefined);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [bookId, chapter?.id]);

  useEffect(() => {
    if (!bookId || !chapter) return;

    const container = document.querySelector<HTMLElement>('.main-column');
    const target: Window | HTMLElement = container || window;

    const onScroll = () => {
      if (progressTimer.current) window.clearTimeout(progressTimer.current);
      progressTimer.current = window.setTimeout(() => {
        const maximum = container
          ? container.scrollHeight - container.clientHeight
          : document.documentElement.scrollHeight - window.innerHeight;
        const current = container ? container.scrollTop : window.scrollY;
        const percent = maximum > 0 ? Math.round((current / maximum) * 100) : 100;
        void recordChapterProgress(bookId, chapter.id, percent).catch(() => undefined);
      }, 1200);
    };

    target.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', onScroll);
      if (progressTimer.current) window.clearTimeout(progressTimer.current);
    };
  }, [bookId, chapter?.id]);

  if (error) return <p className="inline-error">{error}</p>;
  if (!book) return <div className="loading-state">Opening your book…</div>;

  return (
    <section className="black-reader-page">
      <header>
        <Link to="/storybook"><ArrowLeft size={17} /> Storybook</Link>
        <span>{book.title}</span>
        <BookOpen size={18} />
      </header>

      <section className="black-reader-heading">
        <span className="black-eyebrow">{book.category}</span>
        <h1>{book.title}</h1>
        {book.subtitle && <p>{book.subtitle}</p>}
        <small>{book.about_author || 'By a BLACK author'}</small>
      </section>

      <div className="black-reader-layout">
        <aside>
          <b>Contents</b>
          {series.map(item => (
            <section key={item.id}>
              <h3>{item.title}</h3>
              {chapters
                .filter(chapterItem => chapterItem.series_id === item.id)
                .map(chapterItem => {
                  const index = chapters.findIndex(row => row.id === chapterItem.id);
                  return (
                    <button
                      key={chapterItem.id}
                      className={index === active ? 'active' : ''}
                      onClick={() => setActive(index)}
                    >
                      {chapterItem.title}
                    </button>
                  );
                })}
            </section>
          ))}
        </aside>

        <article className="black-reader-content">
          {chapter ? (
            <>
              <span className="black-eyebrow">CHAPTER {active + 1}</span>
              <h2>{chapter.title}</h2>
              <div
                className="black-reader-html"
                dangerouslySetInnerHTML={{
                  __html: sanitizeEditorHtml(
                    typeof chapter.body?.html === 'string' ? chapter.body.html : '',
                  ),
                }}
              />
              <footer>
                <button
                  className="secondary-button"
                  disabled={active === 0}
                  onClick={() => setActive(value => Math.max(0, value - 1))}
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <button
                  className="primary-button"
                  disabled={active >= chapters.length - 1}
                  onClick={() => setActive(value => Math.min(chapters.length - 1, value + 1))}
                >
                  Next chapter <ChevronRight size={16} />
                </button>
              </footer>
            </>
          ) : (
            <div className="empty-state">
              <h2>Chapters are being prepared.</h2>
              <p>This book does not have published chapters yet.</p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
