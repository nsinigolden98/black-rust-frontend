export type StoryCategory = 'Founder journey' | 'Innovation' | 'Business' | 'Technology' | 'Leadership' | 'Personal growth' | 'Education' | 'Fiction' | 'Other';
export type PublicationStatus = 'draft' | 'published' | 'archived';
export interface BlackBook {
  id: string; author_id: string; title: string; subtitle: string | null; description: string;
  category: StoryCategory; cover_path: string | null; about_author: string | null;
  status: PublicationStatus; created_at: string; updated_at: string;
}
export interface BlackBookSeries { id: string; book_id: string; title: string; description: string | null; position: number; created_at: string; }
export interface BlackBookChapter { id: string; book_id: string; series_id: string; title: string; body: Record<string, unknown>; excerpt: string | null; position: number; status: PublicationStatus; published_at: string | null; updated_at: string; }
export interface BlackSocialStory { id: string; author_id: string; title: string; description: string; category: StoryCategory; cover_path: string; body: Record<string, unknown>; status: PublicationStatus; expires_at: string | null; created_at: string; }
export interface BookDraftInput { title: string; subtitle?: string; description: string; category: StoryCategory; cover_path?: string | null; about_author?: string; }
