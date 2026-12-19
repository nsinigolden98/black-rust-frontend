import { useEffect, useState } from 'react';
import type { BlackSocialStory } from '@/types/story';
import { signedMediaMany } from '@/lib/data';

export function ProfileStories({ stories }: { stories: BlackSocialStory[] }) {
  const [covers, setCovers] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;

    async function loadCovers() {
      if (!stories.length) {
        setCovers({});
        return;
      }

      try {
        const urls = await signedMediaMany(stories.map(story => story.cover_path));
        if (active) {
          setCovers(Object.fromEntries(
            stories.map((story, index) => [story.id, urls[index]]),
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
  }, [stories]);

  if (!stories.length) return null;

  return (
    <section className="profile-social-stories">
      <span className="black-eyebrow">SOCIAL STORIES</span>
      <div>
        {stories.map(story => (
          <article key={story.id}>
            <div>
              {covers[story.id] && (
                <img src={covers[story.id]} alt="" loading="lazy" />
              )}
            </div>
            <b>{story.title}</b>
            <small>{story.category}</small>
            <p>{story.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
