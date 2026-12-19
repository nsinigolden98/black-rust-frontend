import { Plus } from 'lucide-react';
import type { BlackSocialStory } from '@/types/story';

interface StoryRailProps {
  stories: BlackSocialStory[];
  onCreate: () => void;
  onOpen: (story: BlackSocialStory) => void;
}

export function StoryRail({ stories, onCreate, onOpen }: StoryRailProps) {
  return (
    <section className="black-story-rail">
      <div className="black-story-rail-heading">
        <div>
          <span className="black-eyebrow">THE STORYBOOK</span>
          <h2>Stories from the network</h2>
        </div>
        <button type="button" onClick={onCreate}>
          <Plus size={16} /> Add story
        </button>
      </div>

      <div className="black-story-rail-items">
        <button type="button" className="black-story-add" onClick={onCreate}>
          <span><Plus /></span>
          <b>Your story</b>
        </button>
        {stories.map(story => (
          <button
            type="button"
            className="black-story-avatar"
            key={story.id}
            onClick={() => onOpen(story)}
          >
            <span>
              {story.cover_path ? (
                <img src={story.cover_path} alt="" />
              ) : story.title.slice(0, 1)}
            </span>
            <b>{story.title}</b>
          </button>
        ))}
      </div>
    </section>
  );
}
