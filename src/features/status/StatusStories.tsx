import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ImagePlus, Plus, X } from 'lucide-react';
import { useAuth } from '@/app/AuthProvider';
import { requireApi } from '@/lib/api';
import { signedMediaMany, uploadImage } from '@/lib/data';

type StatusStory = {
  id: string;
  user_id: string;
  text: string;
  media_path: string | null;
  background: string;
  created_at: string;
  expires_at: string;
  profile?: { display_name: string; username: string; avatar_url?: string | null; avatar_path?: string | null };
  media_url?: string;
  avatar_display_url?: string;
};

const backgrounds = ['#12365b', '#56325e', '#174b45', '#653d25', '#273d67'];

export function StatusStories() {
  const { user, profile: currentProfile } = useAuth();
  const [items, setItems] = useState<StatusStory[]>([]);
  const [creating, setCreating] = useState(false);
  const [active, setActive] = useState<StatusStory | null>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [background, setBackground] = useState(backgrounds[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user?.id) return;
    const s = requireApi();
    setError('');
    const { data, error: queryError } = await s.from('black_status_stories')
      .select('id,user_id,text,media_path,background,created_at,expires_at')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }).limit(80);
    if (queryError) throw queryError;

    const rows = (data || []) as StatusStory[];
    const ids = [...new Set(rows.map(row => row.user_id))];
    const { data: profiles, error: profileError } = ids.length
      ? await s.from('profiles').select('id,display_name,username,avatar_url,avatar_path').in('id', ids)
      : { data: [], error: null };
    if (profileError) throw profileError;

    const profileMap = new Map((profiles || []).map(person => [person.id, person]));
    const paths = rows.flatMap(row => [row.media_path, profileMap.get(row.user_id)?.avatar_path].filter((path): path is string => Boolean(path)));
    const urls = paths.length ? await signedMediaMany(paths) : [];
    const urlByPath = new Map(paths.map((path, index) => [path, urls[index]]));
    const hydrated = rows.map(row => {
      const profile = profileMap.get(row.user_id);
      return {
        ...row,
        profile,
        media_url: row.media_path ? urlByPath.get(row.media_path) : undefined,
        avatar_display_url: profile?.avatar_path ? urlByPath.get(profile.avatar_path) : profile?.avatar_url || undefined,
      };
    });
    setItems(hydrated);
  }, [user?.id]);

  useEffect(() => {
    const openComposer = () => setCreating(true);
    window.addEventListener('black:open-status-composer', openComposer);
    return () => window.removeEventListener('black:open-status-composer', openComposer);
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setItems([]);
      return;
    }

    let active = true;
    const refresh = () => {
      void load().catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load status stories.');
      }).finally(() => {
        if(active)window.dispatchEvent(new CustomEvent('black:startup-section-ready',{detail:'status'}));
      });
    };
    refresh();

    const channel = requireApi()
      .channel(`black-status-stories-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'black_status_stories' }, refresh)
      .subscribe();

    return () => {
      active = false;
      void requireApi().removeChannel(channel);
    };
  }, [load, user?.id]);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!user || (!text.trim() && !file)) return;
    setBusy(true); setError('');
    try {
      let mediaPath: string | null = null;
      if (file) {
        if (file.size > 20 * 1024 * 1024) throw new Error('Choose an image smaller than 20 MB.');
        const uploaded = await uploadImage(file, user.id, 'status-stories');
        mediaPath = uploaded.path;
      }
      const { data: created, error: insertError } = await requireApi().from('black_status_stories').insert({
        user_id: user.id, text: text.trim(), media_path: mediaPath, background,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }).select('id,user_id,text,media_path,background,created_at,expires_at').single();
      if (insertError) throw insertError;
      if (!created) throw new Error('Your status was saved, but it could not be loaded. Please refresh the feed.');

      let mediaUrl: string | undefined;
      if (mediaPath) mediaUrl = (await signedMediaMany([mediaPath]))[0];
      const ownProfile = currentProfile ? {
        display_name: currentProfile.display_name || 'You',
        username: currentProfile.username || '',
        avatar_url: currentProfile.avatar_url || null,
        avatar_path: currentProfile.avatar_path || null,
      } : undefined;
      setItems(current => [{
        ...created,
        profile: ownProfile,
        media_url: mediaUrl,
        avatar_display_url: ownProfile?.avatar_url || undefined,
      } as StatusStory, ...current.filter(item => item.id !== created.id)]);
      setCreating(false); setText(''); setFile(null);
      void load().catch(reason => setError(reason instanceof Error ? reason.message : 'Your status was published, but the status list could not refresh.'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not publish your status.');
    } finally { setBusy(false); }
  }

  const latestByUser = useMemo(() => {
    const seen = new Set<string>();
    return items.filter(item => {
      if (seen.has(item.user_id)) return false;
      seen.add(item.user_id);
      return true;
    });
  }, [items]);
  const ownStory = latestByUser.find(item => item.user_id === user?.id) || null;
  const visible = latestByUser.filter(item => item.user_id !== user?.id);

  return <>
    <section className="black-status-rail" aria-label="Status stories">
      <div className="black-status-heading"><div><span className="black-eyebrow">YOUR NETWORK</span><h2>Stories</h2></div><button type="button" onClick={() => setCreating(true)}><Plus size={15}/> Add status</button></div>
      {error && !creating && <p className="inline-error" role="alert">{error}</p>}
      <div className="black-status-items">
        <button type="button" className="black-status-item" onClick={() => ownStory ? setActive(ownStory) : setCreating(true)}>
          <span className={`black-status-avatar own${ownStory ? ' has-status' : ''}`}>{ownStory?.avatar_display_url ? <img src={ownStory.avatar_display_url} alt=""/> : <i>{ownStory ? (currentProfile?.display_name?.[0] || 'B') : <Plus size={17}/>}</i>}</span><b>Your status</b>
        </button>
        {visible.map(item => <button type="button" className="black-status-item" key={item.id} onClick={() => setActive(item)}>
          <span className="black-status-avatar">{item.avatar_display_url ? <img src={item.avatar_display_url} alt=""/> : <i>{item.profile?.display_name?.[0] || 'B'}</i>}</span>
          <b>{item.profile?.display_name || item.profile?.username || 'BLACK member'}</b>
        </button>)}
      </div>
    </section>
    {creating && createPortal(<div className="black-status-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCreating(false); }}>
      <form className="black-status-composer" role="dialog" aria-modal="true" aria-labelledby="black-status-title" onSubmit={event => void publish(event)}>
        <header><div><span className="black-eyebrow">24-HOUR STATUS</span><h2 id="black-status-title">Create a status</h2></div><button type="button" onClick={() => setCreating(false)} aria-label="Close"><X/></button></header>
        <textarea value={text} onChange={event => setText(event.target.value)} maxLength={700} placeholder="What's happening?"/>
        <div className="black-status-backgrounds">{backgrounds.map(color => <button type="button" key={color} style={{ background: color }} aria-label="Choose background" onClick={() => setBackground(color)}/>)}</div>
        <label className="secondary-button black-status-file"><ImagePlus size={16}/>{file?.name || 'Add a photo'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={event => setFile(event.target.files?.[0] || null)} hidden/></label>
        {error && <p className="inline-error">{error}</p>}
        <footer><small>Visible for 24 hours. This is separate from Storybook publications.</small><button className="primary-button" disabled={busy || (!text.trim() && !file)}>{busy ? 'Publishing…' : 'Share status'}</button></footer>
      </form>
    </div>, document.body)}
    {active && createPortal(<div className="black-status-viewer" role="dialog" aria-modal="true" onClick={() => setActive(null)}>
      <button type="button" aria-label="Close status"><X/></button>
      <div className="black-status-viewer-card" onClick={event => event.stopPropagation()} style={{ background: active.background }}>
        <header><span className="black-status-avatar">{active.avatar_display_url ? <img src={active.avatar_display_url} alt=""/> : active.profile?.display_name?.[0] || 'B'}</span><b>{active.profile?.display_name || 'BLACK member'}</b><small>{new Date(active.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></header>
        {active.media_url && <img className="black-status-media" src={active.media_url} alt="Status"/>}
        {active.text && <p>{active.text}</p>}
      </div>
    </div>, document.body)}
  </>;
}
