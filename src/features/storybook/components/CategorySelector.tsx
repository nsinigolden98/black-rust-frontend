import type { StoryCategory } from '@/types/story';

const categories: StoryCategory[] = [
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

interface CategorySelectorProps {
  value: StoryCategory;
  onChange: (value: StoryCategory) => void;
}

export function CategorySelector({ value, onChange }: CategorySelectorProps) {
  return (
    <label className="black-field">
      <span>Story category</span>
      <select
        value={value}
        onChange={event => onChange(event.target.value as StoryCategory)}
      >
        {categories.map(category => <option key={category}>{category}</option>)}
      </select>
    </label>
  );
}
