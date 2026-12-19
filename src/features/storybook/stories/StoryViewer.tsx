import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { signedMediaMany } from '@/lib/data';
import type { BlackSocialStory } from '@/types/story';
import { recordStoryView } from '../services/storybookService';

interface StoryViewerProps {
  story: BlackSocialStory;
  coverUrl: string;
  onClose: () => void;
}

export function StoryViewer({ story, coverUrl, onClose }: StoryViewerProps) {
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void recordStoryView(story.id).catch(() => undefined);
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [story.id]);

  useEffect(() => {
    let active = true;
    const paths = Array.isArray(story.body?.images)
      ? (story.body.images as Array<{ path?: string }>)
          .map(item => item.path)
          .filter((path): path is string => !!path)
      : [];

    if (!paths.length) {
      setImages([]);
      return;
    }

    void signedMediaMany(paths)
      .then(urls => {
        if (active) setImages(urls);
      })
      .catch(() => {
        if (active) setImages([]);
      });

    return () => {
      active = false;
    };
  }, [story.id]);

  const storyText = typeof story.body?.text === 'string' ? story.body.text : '';

  return (
    <div className="black-story-viewer" role="dialog" aria-modal="true" aria-label={story.title}>
      <button
        type="button"
        className="black-story-viewer-close"
        onClick={onClose}
        aria-label="Close story"
      >
        <X />
      </button>

      <div className="black-story-viewer-content">
        <img className="black-story-viewer-cover" src={coverUrl} alt="" />
        <div className="black-story-viewer-copy">
          <span>{story.category}</span>
          <h1>{story.title}</h1>
          <p>{storyText || story.description}</p>
          {images.length > 0 && (
            <div className="black-story-viewer-gallery">
              {images.map((url, index) => (
                <img
                  key={`${story.id}-${index}`}
                  src={url}
                  alt={`${story.title} image ${index + 1}`}
                  loading="lazy"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
