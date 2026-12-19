import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookPlus, FileText, Plus, Save, Send } from 'lucide-react';
import { useAuth } from '@/app/AuthProvider';
import { requireApi } from '@/lib/api';
import { signedMedia, signedMediaMany, uploadImage } from '@/lib/data';
import type { BlackBook, BlackBookChapter, BlackBookSeries, StoryCategory } from '@/types/story';
import { CategorySelector } from '../components/CategorySelector';
import { RichTextEditor } from '../editor/RichTextEditor';
import { PdfImporter } from '../import/PdfImporter';
import type { PdfImportResult } from '../import/PdfExtractor';
import {
  createSeries,
  listChapters,
  listSeries,
  publishBook,
  publishChapter,
  saveBook,
  saveChapter,
} from '../services/storybookService';

export function BookEditor() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const existingId = params.get('book');

  const [book, setBook] = useState<BlackBook | null>(null);
  const [series, setSeries] = useState<BlackBookSeries[]>([]);
  const [chapterList, setChapterList] = useState<BlackBookChapter[]>([]);
  const [seriesId, setSeriesId] = useState('');
  const [chapterId, setChapterId] = useState('');

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [about, setAbout] = useState(profile?.bio || '');
  const [category, setCategory] = useState<StoryCategory>('Founder journey');
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');

  const [chapterTitle, setChapterTitle] = useState('');
  const [body, setBody] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const lastAutosaved = useRef('');

  useEffect(() => {
    let active = true;

    if (cover) {
      const url = URL.createObjectURL(cover);
      setCoverPreview(url);
      return () => {
        active = false;
        URL.revokeObjectURL(url);
      };
    }

    if (book?.cover_path) {
      void signedMedia(book.cover_path)
        .then(url => {
          if (active) setCoverPreview(url);
        })
        .catch(() => {
          if (active) setCoverPreview('');
        });
    } else {
      setCoverPreview('');
    }

    return () => {
      active = false;
    };
  }, [cover, book?.cover_path]);

  useEffect(() => {
    let active = true;

    async function loadBook() {
      if (!user || !existingId) return;

      try {
        const { data, error: loadError } = await requireApi()
          .from('black_storybook_books')
          .select('*')
          .eq('id', existingId)
          .eq('author_id', user.id)
          .single();

        if (loadError) throw loadError;
        if (!active) return;

        const loadedBook = data as BlackBook;
        setBook(loadedBook);
        setTitle(loadedBook.title);
        setSubtitle(loadedBook.subtitle || '');
        setDescription(loadedBook.description);
        setCategory(loadedBook.category);
        setAbout(loadedBook.about_author || '');

        const items = await listSeries(loadedBook.id);
        if (!active) return;
        setSeries(items);
        setSeriesId(items[0]?.id || '');
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Could not load this draft.');
        }
      }
    }

    void loadBook();
    return () => {
      active = false;
    };
  }, [existingId, user?.id]);

  useEffect(() => {
    let active = true;

    async function loadChapters() {
      if (!seriesId) {
        setChapterList([]);
        return;
      }

      try {
        const rows = await listChapters(seriesId);
        if (active) setChapterList(rows);
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Could not load chapters.');
        }
      }
    }

    void loadChapters();
    return () => {
      active = false;
    };
  }, [seriesId]);

  useEffect(() => {
    if (!user || !book || !seriesId || !chapterTitle.trim() || !body.trim()) return;

    const snapshot = JSON.stringify({ seriesId, chapterTitle, body });
    if (lastAutosaved.current === snapshot) return;

    const timer = window.setTimeout(() => {
      void saveChapter(
        user.id,
        {
          book_id: book.id,
          series_id: seriesId,
          title: chapterTitle.trim(),
          body: { format: 'html', html: body },
        },
        chapterId || undefined,
      )
        .then(saved => {
          setChapterId(saved.id);
          lastAutosaved.current = snapshot;
          setChapterList(current => (
            current.some(item => item.id === saved.id)
              ? current.map(item => item.id === saved.id ? saved : item)
              : [...current, saved]
          ));
          setNotice('Chapter autosaved.');
        })
        .catch(reason => {
          setError(reason instanceof Error ? reason.message : 'Autosave failed.');
        });
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [user?.id, book?.id, seriesId, chapterTitle, body, chapterId]);

  async function persistBook() {
    if (!user) throw new Error('Sign in to create a book.');

    let coverPath = book?.cover_path || null;
    if (cover) {
      const uploaded = await uploadImage(cover, user.id, 'storybook-covers');
      coverPath = uploaded.path;
    }
    if (!coverPath) throw new Error('Add a book cover before saving the publication.');

    const saved = await saveBook(user.id, {
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      description: description.trim(),
      category,
      cover_path: coverPath,
      about_author: about.trim(),
    }, book?.id);

    setBook(saved);
    return saved;
  }

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');

    try {
      const saved = await persistBook();
      setNotice('Book details saved.');

      if (!series.length) {
        const first = await createSeries(saved.id, 'Series 1');
        setSeries([first]);
        setSeriesId(first.id);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save book.');
    } finally {
      setBusy(false);
    }
  }

  async function addSeries() {
    if (!book || !seriesTitle.trim()) return;
    setBusy(true);
    setError('');

    try {
      const item = await createSeries(book.id, seriesTitle);
      setSeries(current => [...current, item]);
      setSeriesId(item.id);
      setSeriesTitle('');
      setNotice('Series added.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add series.');
    } finally {
      setBusy(false);
    }
  }

  async function selectChapter(item: BlackBookChapter) {
    setChapterId(item.id);
    setChapterTitle(item.title);

    const html = typeof item.body?.html === 'string' ? item.body.html : '';
    setBody(await resolveChapterHtml(html));
    lastAutosaved.current = JSON.stringify({ seriesId, chapterTitle: item.title, body: html });
  }

  async function saveCurrentChapter(publish = false) {
    if (!user || !book || !seriesId || !chapterTitle.trim()) return;

    setBusy(true);
    setError('');

    try {
      const saved = await saveChapter(user.id, {
        book_id: book.id,
        series_id: seriesId,
        title: chapterTitle.trim(),
        body: { format: 'html', html: body },
      }, chapterId || undefined);

      setChapterId(saved.id);
      lastAutosaved.current = JSON.stringify({ seriesId, chapterTitle, body });
      if (publish) await publishChapter(user.id, saved.id);

      const updatedChapter = {
        ...saved,
        status: publish ? 'published' as const : 'draft' as const,
        published_at: publish ? new Date().toISOString() : saved.published_at,
      };

      setChapterList(current => (
        current.some(item => item.id === saved.id)
          ? current.map(item => item.id === saved.id ? updatedChapter : item)
          : [...current, updatedChapter]
      ));
      setNotice(publish ? 'Chapter published.' : 'Chapter draft saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save chapter.');
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!user) return;
    setBusy(true);
    setError('');

    try {
      const saved = book || await persistBook();
      if (!series.length) {
        const first = await createSeries(saved.id, 'Series 1');
        setSeries([first]);
        setSeriesId(first.id);
      }

      const { data: publishedChapters, error: chapterError } = await requireApi()
        .from('black_storybook_chapters')
        .select('id')
        .eq('book_id', saved.id)
        .eq('status', 'published')
        .limit(1);

      if (chapterError) throw chapterError;
      if (!publishedChapters?.length) {
        throw new Error('Publish at least one chapter before publishing the book.');
      }

      await publishBook(user.id, saved.id);
      setNotice('Your book is published.');
      navigate('/storybook');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not publish book.');
    } finally {
      setBusy(false);
    }
  }

  function importPdf(result: PdfImportResult, filename: string) {
    setTitle(current => current || filename.replace(/\.pdf$/i, ''));
    setChapterTitle(current => current || 'Imported workbook');

    const html = result.text
      .split(/\n{2,}/)
      .map(part => `<p>${escapeHtml(part).replace(/\n/g, '<br/>')}</p>`)
      .join('');

    setBody(html);
    setNotice(`Imported ${result.pageCount} pages. ${result.warnings.join(' ')}`);
  }

  async function insertChapterImage(file: File): Promise<{ url: string; path: string } | void> {
    if (!user) return;

    try {
      const uploaded = await uploadImage(file, user.id, 'storybook-chapter-media');
      return {
        url: await signedMedia(uploaded.path),
        path: uploaded.path,
      };
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not upload chapter image.');
    }
  }

  function startNewChapter() {
    setChapterId('');
    setChapterTitle('');
    setBody('');
    lastAutosaved.current = '';
  }

  return (
    <div className="black-book-editor-page">
      <header className="black-page-heading">
        <div>
          <span className="black-eyebrow">STORYBOOK STUDIO</span>
          <h1>Create your book</h1>
          <p>Build a publication with a cover, series and chapters.</p>
        </div>
        <button className="secondary-button" onClick={() => navigate('/storybook')}>
          Back to Storybook
        </button>
      </header>

      <div className="black-editor-layout">
        <form className="black-book-settings" onSubmit={event => void saveDetails(event)}>
          <section className="black-panel">
            <h2><BookPlus size={18} /> Publication details</h2>

            <label className="black-field">
              <span>Book title</span>
              <input
                required
                maxLength={140}
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="Your book title"
              />
            </label>

            <label className="black-field">
              <span>Subtitle</span>
              <input
                maxLength={180}
                value={subtitle}
                onChange={event => setSubtitle(event.target.value)}
                placeholder="Optional subtitle"
              />
            </label>

            <label className="black-field">
              <span>Short description</span>
              <textarea
                required
                maxLength={600}
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Tell readers what this book is about."
              />
            </label>

            <CategorySelector value={category} onChange={setCategory} />

            <label className="black-field">
              <span>About the author</span>
              <textarea
                value={about}
                onChange={event => setAbout(event.target.value)}
                placeholder="A short author introduction"
              />
            </label>

            <label className="black-field">
              <span>Book cover</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={event => setCover(event.target.files?.[0] || null)}
              />
              <small>Recommended: portrait artwork, compressed before upload.</small>
            </label>

            {coverPreview && (
              <div className="black-cover-preview">
                <img src={coverPreview} alt="Book cover preview" />
              </div>
            )}

            <button className="primary-button" disabled={busy}>
              {busy ? 'Saving…' : 'Save publication details'}
            </button>
          </section>

          <section className="black-panel">
            <h2><FileText size={18} /> Import a workbook</h2>
            <p>Convert a text-based PDF into editable chapter content. Review the result before publishing.</p>
            <PdfImporter onImported={importPdf} />
          </section>
        </form>

        <div className="black-writing-column">
          <section className="black-panel">
            <div className="black-panel-heading">
              <div>
                <span className="black-eyebrow">BOOK STRUCTURE</span>
                <h2>Series and chapters</h2>
              </div>
            </div>

            {!book ? (
              <p className="muted">Save publication details first to create its series and chapters.</p>
            ) : (
              <>
                <div className="black-series-controls">
                  <select
                    value={seriesId}
                    onChange={event => {
                      setSeriesId(event.target.value);
                      startNewChapter();
                    }}
                  >
                    {series.map(item => (
                      <option key={item.id} value={item.id}>{item.title}</option>
                    ))}
                  </select>
                  <input
                    value={seriesTitle}
                    onChange={event => setSeriesTitle(event.target.value)}
                    placeholder="New series name"
                  />
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void addSeries()}
                    disabled={!seriesTitle.trim() || busy}
                  >
                    <Plus size={15} /> Add series
                  </button>
                </div>

                <div className="black-chapter-list">
                  {chapterList.map((item, index) => (
                    <button
                      type="button"
                      key={item.id}
                      className={chapterId === item.id ? 'active' : ''}
                      onClick={() => void selectChapter(item)}
                    >
                      {index + 1}. {item.title}
                      <small>{item.status}</small>
                    </button>
                  ))}
                  <button type="button" onClick={startNewChapter}>
                    <Plus size={14} /> New chapter
                  </button>
                </div>

                <label className="black-field">
                  <span>Chapter title</span>
                  <input
                    value={chapterTitle}
                    onChange={event => setChapterTitle(event.target.value)}
                    placeholder="Chapter 1 — The beginning"
                  />
                </label>

                <RichTextEditor
                  value={body}
                  onChange={setBody}
                  onImage={insertChapterImage}
                />

                <div className="black-chapter-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy || !body.trim()}
                    onClick={() => void saveCurrentChapter(false)}
                  >
                    <Save size={15} /> Save chapter draft
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={busy || !body.trim()}
                    onClick={() => void saveCurrentChapter(true)}
                  >
                    <Send size={15} /> Publish chapter
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}

      <div className="black-publish-bar">
        <span>Changes are saved to your BLACK Storybook workspace.</span>
        <button
          className="primary-button"
          disabled={busy || !title.trim() || !description.trim()}
          onClick={() => void publish()}
        >
          {busy ? 'Working…' : 'Publish book'}
        </button>
      </div>
    </div>
  );
}

async function resolveChapterHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const images = Array.from(doc.querySelectorAll('img[data-storage-path]'));
  const paths = images
    .map(image => image.getAttribute('data-storage-path'))
    .filter((path): path is string => !!path);
  const urls = paths.length ? await signedMediaMany(paths) : [];

  images.forEach((image, index) => {
    image.setAttribute('src', urls[index] || '');
  });

  return doc.body.innerHTML;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char] || char));
}
