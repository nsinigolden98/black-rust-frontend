import { useState, type FormEvent } from 'react';
import { useAuth } from '@/app/AuthProvider';
import { uploadImage } from '@/lib/data';
import type { StoryCategory } from '@/types/story';
import { CategorySelector } from '../components/CategorySelector';
import { createSocialStory } from '../services/storybookService';

interface StoryComposerProps {
  onClose: () => void;
  onCreated: () => void;
}

export function StoryComposer({ onClose, onCreated }: StoryComposerProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [storyText, setStoryText] = useState('');
  const [category, setCategory] = useState<StoryCategory>('Founder journey');
  const [cover, setCover] = useState<File | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user || !cover) return;

    setBusy(true);
    setError('');

    try {
      const uploadedCover = await uploadImage(cover, user.id, 'storybook-stories');
      const attachments: Array<{ path: string; alt: string }> = [];

      for (const file of images.slice(0, 4)) {
        const uploaded = await uploadImage(file, user.id, 'storybook-stories');
        attachments.push({
          path: uploaded.path,
          alt: file.name.replace(/\.[^.]+$/, ''),
        });
      }

      await createSocialStory(user.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        cover_path: uploadedCover.path,
        body: { text: storyText.trim(), images: attachments },
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });

      onCreated();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not publish this story.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="black-modal-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form className="black-modal" onSubmit={event => void submit(event)}>
        <header>
          <div>
            <span className="black-eyebrow">SOCIAL STORY</span>
            <h2>Create a story</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </header>

        <label className="black-field">
          <span>Title</span>
          <input
            required
            maxLength={90}
            value={title}
            onChange={event => setTitle(event.target.value)}
            placeholder="Give your story a title"
          />
        </label>

        <label className="black-field">
          <span>Short description · shown in the feed</span>
          <textarea
            required
            maxLength={240}
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="What is this story about?"
          />
        </label>

        <label className="black-field">
          <span>Story text</span>
          <textarea
            value={storyText}
            onChange={event => setStoryText(event.target.value)}
            maxLength={5000}
            placeholder="Write your story here…"
          />
        </label>

        <CategorySelector value={category} onChange={setCategory} />

        <label className="black-field">
          <span>Cover image</span>
          <input
            required
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={event => setCover(event.target.files?.[0] || null)}
          />
        </label>

        <label className="black-field">
          <span>Additional images · up to 4</span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={event => setImages(Array.from(event.target.files || []).slice(0, 4))}
          />
          <small>Images are converted to WebP and compressed before upload.</small>
        </label>

        {error && <p className="inline-error">{error}</p>}
        <footer>
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy || !cover}>
            {busy ? 'Publishing…' : 'Publish story'}
          </button>
        </footer>
      </form>
    </div>
  );
}
