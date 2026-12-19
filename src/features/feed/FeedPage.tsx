import type {FormEvent} from 'react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {Heart, MessageCircle, Bookmark, LoaderCircle, X, Send, Share2, Repeat2, MessageSquareQuote, Eye, ArrowLeft} from 'lucide-react';
import {useAuth} from '@/app/AuthProvider';
import {requireApi} from '@/lib/api';
import {toggleLike, toggleBookmark, signedMediaMany} from '@/lib/data';
import { StatusStories } from '@/features/status/StatusStories';
import { BookFeedCard } from '@/features/storybook/components/BookFeedCard';
import { listPublishedBooks } from '@/features/storybook/services/storybookService';

import { getRecentlySeenPostIds, recordPostImpression, recordPostView, getPostViewCounts } from './services/impressionService';
import { scoreFeedCandidate } from './services/feedRanking';
import type {Post} from '@/types/database';
import {VerifiedBadge} from '@/components/VerifiedBadge';

const PAGE_SIZE = 2;
type FeedPost = Post & {saved?: boolean; reposted?: boolean; repostCount?: number; viewCount?:number; quoted_post_id?:string|null; quotedPost?:any};

export function FeedPage({savedOnly = false, postId}: {savedOnly?: boolean; postId?: string}) {
  const {user} = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [commentPost, setCommentPost] = useState<Post | null>(null);
  const [quotePost,setQuotePost]=useState<FeedPost|null>(null);const [quoteText,setQuoteText]=useState('');
  const [tab, setTab] = useState<'for-you'|'following'>('for-you');
  const [offset, setOffset] = useState(0);
  const [cursor, setCursor] = useState<{created_at:string;id:string}|null>(null);
  const [bookPublications, setBookPublications] = useState<Array<import('@/types/story').BlackBook & {authorName?:string}>>([]);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const initialLoadReported = useRef(false);

  const load = useCallback(async (reset = true) => {
    if (!user) return;
    const start = reset ? 0 : offset;
    const pageCursor = reset ? null : cursor;
    if (reset) { setLoading(true); setError(''); setCursor(null); }
    else setLoadingMore(true);
    try {
      const s = requireApi();
      let ids: string[] | null = null;
      if (savedOnly) {
        const {data: saved, error: savedError} = await s.from('bookmarks').select('post_id').eq('user_id', user.id).order('created_at', {ascending:false}).order('id', {ascending:false}).range(start, start + PAGE_SIZE - 1);
        if (savedError) throw savedError;
        ids = (saved || []).map(row => row.post_id);
        if (ids && !ids.length) { if (reset) setPosts([]); setHasMore(false); setOffset(start); return; }
      }
      let query = s.from('posts').select('*,likes(user_id),comments(id),post_media(id,storage_path)').order('created_at', {ascending:false}).order('id', {ascending:false});
      if (savedOnly) query = query.range(start, start + PAGE_SIZE - 1);
      else if (pageCursor) query = query.or(`created_at.lt.${pageCursor.created_at},and(created_at.eq.${pageCursor.created_at},id.lt.${pageCursor.id})`).limit(PAGE_SIZE);
      else query = query.limit(PAGE_SIZE);
      if (ids) query = query.in('id', ids).range(0, PAGE_SIZE - 1);
      if (postId) query = query.eq('id', postId);
      if (!postId) { const {data:muted,error:mutedError}=await s.from('muted_users').select('muted_id').eq('muter_id',user.id);if(mutedError)throw mutedError;const mutedIds=(muted||[]).map(row=>row.muted_id);if(mutedIds.length)query=query.not('user_id','in',`(${mutedIds.join(',')})`); }
      if (!savedOnly && tab === 'following') {
        const {data: follows, error: followError} = await s.from('follows').select('following_id').eq('follower_id', user.id);
        if (followError) throw followError;
        const followingIds = (follows || []).map(row => row.following_id);
        if (!followingIds.length) { if (reset) setPosts([]); setHasMore(false); return; }
        query = query.in('user_id', followingIds);
      }
      let recentlySeen: string[] = [];
      let baseQuery = query;
      if (!savedOnly && !postId && tab === 'for-you') {
        recentlySeen = await getRecentlySeenPostIds(user.id);
        if (recentlySeen.length) query = query.not('id', 'in', `(${recentlySeen.join(',')})`);
      }
      let {data, error: postsError} = await query;
      if (postsError) throw postsError;
      if (!savedOnly && !postId && tab === 'for-you' && (data?.length ?? 0) < PAGE_SIZE && recentlySeen.length) {
        const fallback = await baseQuery;
        if (fallback.error) throw fallback.error;
        const currentIds = new Set((data ?? []).map(row => row.id));
        data = [...(data ?? []), ...(fallback.data ?? []).filter(row => !currentIds.has(row.id))].slice(0, PAGE_SIZE);
      }
      const rows = (data || []) as unknown as Post[];
      const postIds = rows.map(post => post.id);
      let postViewCounts = new Map<string, number>();
      if (postIds.length) { try { postViewCounts = await getPostViewCounts(postIds); } catch { postViewCounts = new Map(); } }
      const quotedPostIds=[...new Set(rows.map(post=>post.quoted_post_id).filter(Boolean))] as string[];
      const [{data: bookmarks, error: bookmarkError}, {data: repostRows,error:repostError}, {data:quotedRows,error:quotedError}] = await Promise.all([
        postIds.length ? s.from('bookmarks').select('post_id').eq('user_id', user.id).in('post_id', postIds) : Promise.resolve({data:[],error:null}),
        postIds.length ? s.from('post_reposts').select('post_id,user_id').in('post_id',postIds) : Promise.resolve({data:[],error:null}),
        quotedPostIds.length ? s.from('posts').select('id,user_id,content,created_at').in('id',quotedPostIds) : Promise.resolve({data:[],error:null})
      ]);
      if (bookmarkError) throw bookmarkError;
      if (repostError) throw repostError;
      if (quotedError) throw quotedError;
      const authorIds=[...new Set([...rows.map(post=>post.user_id),...(quotedRows||[]).map(post=>post.user_id)])];
      const{data:profiles,error:profileError}=authorIds.length?await s.from('profiles').select('id,username,display_name,avatar_url,avatar_path,is_private,is_verified').in('id',authorIds):{data:[],error:null};
      if(profileError)throw profileError;
      const profileMap = new Map((profiles || []).map(person => [person.id, person]));
      const quotedPostMap=new Map((quotedRows||[]).map(post=>[post.id,{...post,profiles:profileMap.get(post.user_id)}]));
      const savedSet = new Set((bookmarks || []).map(item => item.post_id));
      const repostSet=new Set((repostRows||[]).filter(item=>item.user_id===user.id).map(item=>item.post_id));const repostCounts=new Map<string,number>();(repostRows||[]).forEach(item=>repostCounts.set(item.post_id,(repostCounts.get(item.post_id)||0)+1));
      const mediaRows = rows.flatMap(post => post.post_media || []);
      const avatarPeople = (profiles || []).filter(person => person.avatar_path);
      const paths = [...mediaRows.map(media => media.storage_path), ...avatarPeople.map(person => person.avatar_path as string)];
      const mediaUrls = await signedMediaMany(paths);
      let mediaIndex = 0;
      const hydrated = rows.map(post => ({
        ...post,
        profiles: (() => { const person = profileMap.get(post.user_id); return person ? {...person, avatar_display_url: person.avatar_path ? mediaUrls[mediaRows.length + avatarPeople.findIndex(item => item.id === person.id)] : person.avatar_url} : undefined; })(),
        saved: savedSet.has(post.id),
        reposted:repostSet.has(post.id),repostCount:repostCounts.get(post.id)||0,viewCount:postViewCounts.get(post.id)||0,
        quotedPost:post.quoted_post_id?quotedPostMap.get(post.quoted_post_id):undefined,
        post_media: (post.post_media || []).map(media => ({...media, url: mediaUrls[mediaIndex++]}))
      }));
      let ranked = hydrated as FeedPost[];
      if (!savedOnly && tab === 'for-you') {
        const [{data:preferences},{data:followRows}] = await Promise.all([
          s.from('user_preferences').select('interests').eq('user_id',user.id).maybeSingle(),
          s.from('follows').select('following_id').eq('follower_id',user.id)
        ]);
        const interests = new Set<string>((preferences?.interests || []).map((value:string)=>value.toLowerCase()));
        const following = new Set<string>((followRows || []).map((row: {following_id:string})=>row.following_id));
        const recentSeenSet = new Set(recentlySeen);
        ranked = [...ranked].sort((a,b)=>scoreFeedCandidate(b,interests,following,recentSeenSet)-scoreFeedCandidate(a,interests,following,recentSeenSet));
      }
      setPosts(current => {
        if(reset)return ranked;
        const seen=new Set(current.map(item=>item.id));
        const merged=[...current];
        for(const item of ranked){if(!seen.has(item.id)){seen.add(item.id);merged.push(item);}}
        return merged;
      });
      setHasMore(!postId && rows.length === PAGE_SIZE);
      if (savedOnly) setOffset(start + rows.length);
      else if (rows.length) { const last = rows[rows.length - 1]; setCursor({ created_at: last.created_at, id: last.id }); }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load posts.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
      if (!initialLoadReported.current) {
        initialLoadReported.current = true;
        window.dispatchEvent(new CustomEvent('black:startup-section-ready',{detail:'feed'}));
      }
    }
  }, [user?.id, tab, savedOnly, offset, cursor, postId]);

  useEffect(() => { setOffset(0); setCursor(null); setHasMore(true); void load(true); }, [user?.id, tab, savedOnly, postId]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    const root = document.querySelector<HTMLElement>('.main-column');
    if (!sentinel || !root || loading || loadingMore || !hasMore || !posts.length || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void load(false);
    }, { root, rootMargin: '420px 0px', threshold: 0 });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, posts.length, load]);


  useEffect(() => {
    if (!user || savedOnly || postId || typeof IntersectionObserver === 'undefined') return;
    const timers = new Map<Element, number>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          if (!timers.has(entry.target)) {
            const postIdValue = (entry.target as HTMLElement).dataset.postId;
            if (!postIdValue) continue;
            const started = Date.now();
            const timer = window.setTimeout(() => {
              void recordPostImpression(user.id, postIdValue, Date.now() - started).catch(() => undefined);
              void recordPostView(postIdValue).catch(() => undefined);
              timers.delete(entry.target);
            }, 1400);
            timers.set(entry.target, timer);
          }
        } else {
          const timer = timers.get(entry.target);
          if (timer) window.clearTimeout(timer);
          timers.delete(entry.target);
        }
      }
    }, { threshold: [0, 0.6, 1] });
    document.querySelectorAll<HTMLElement>('[data-post-id]').forEach(element => observer.observe(element));
    return () => { observer.disconnect(); timers.forEach(timer => window.clearTimeout(timer)); };
  }, [user?.id, posts, savedOnly, postId]);

  useEffect(() => {
    let active = true;
    async function loadStories() {
      try {
        const books = await listPublishedBooks(2);
        const authorIds=[...new Set(books.map(book=>book.author_id))];const{data:authorRows}=authorIds.length?await requireApi().from('profiles').select('id,display_name').in('id',authorIds):{data:[]};const authorMap=new Map((authorRows||[]).map(person=>[person.id,person.display_name]));
        const bookPaths = books.map(book => book.cover_path).filter((path): path is string => !!path);
        const bookUrls = bookPaths.length ? await signedMediaMany(bookPaths) : [];
        let bookIndex = 0;
        if (active) {
          setBookPublications(books.map(book => ({ ...book, authorName:authorMap.get(book.author_id)||'BLACK author', cover_path: book.cover_path ? bookUrls[bookIndex++] : null })));
          window.dispatchEvent(new CustomEvent('black:startup-section-ready',{detail:'books'}));
        }
      } catch {
        /* Keep the feed usable if publication discovery is unavailable. */
        if(active)window.dispatchEvent(new CustomEvent('black:startup-section-ready',{detail:'books'}));
      }
    }
    void loadStories();
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (searchParams.get('createStory') === '1') {
      window.dispatchEvent(new CustomEvent('black:open-status-composer'));
      setSearchParams(params => { params.delete('createStory'); return params; }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  async function like(post: FeedPost) {
    if (!user) return;
    const liked = !!post.likes?.some(item => item.user_id === user.id);
    setPosts(current => current.map(item => item.id === post.id ? {...item, likes: liked ? (item.likes || []).filter(like => like.user_id !== user.id) : [...(item.likes || []), {user_id:user.id}]} : item));
    try { await toggleLike(post.id, user.id, liked); setNotice(liked ? 'Like removed.' : 'Post liked.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update like.'); void load(true); }
  }

  async function bookmark(post: FeedPost) {
    if (!user) return;
    const wasSaved = !!post.saved;
    setPosts(current => savedOnly && wasSaved ? current.filter(item => item.id !== post.id) : current.map(item => item.id === post.id ? {...item, saved:!wasSaved} : item));
    try { await toggleBookmark(post.id, user.id, wasSaved); setNotice(wasSaved ? 'Removed from your saved posts.' : 'Post saved.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update bookmark.'); void load(true); }
  }

  async function repost(post:FeedPost,quote?:string){
    if(!user)return;
    try{
      const s=requireApi();
      if(post.reposted){
        const{error:removeError}=await s.from('post_reposts').delete().eq('post_id',post.id).eq('user_id',user.id);
        if(removeError)throw removeError;
        const{error:removePostError}=await s.from('posts').delete().eq('user_id',user.id).eq('quoted_post_id',post.id).in('intent',['Repost','Quote post']);
        if(removePostError)throw removePostError;
        if(!quote){setPosts(current=>current.map(item=>item.id===post.id?{...item,reposted:false,repostCount:Math.max(0,(item.repostCount||1)-1)}:item));setQuotePost(null);return;}
      }
      const{data:timelinePost,error:timelineError}=await s.from('posts').insert({user_id:user.id,content:quote||'Reposted a post.',intent:quote?'Quote post':'Repost',category:null,quoted_post_id:post.id}).select('id').single();
      if(timelineError)throw timelineError;
      const{error}=await s.from('post_reposts').insert({post_id:post.id,user_id:user.id,quote_content:quote||null});
      if(error){await s.from('posts').delete().eq('id',timelinePost.id);throw error;}
      setPosts(current=>current.map(item=>item.id===post.id?{...item,reposted:true,repostCount:(item.repostCount||0)+(post.reposted?0:1)}:item));
      setQuotePost(null);setQuoteText('');
      void load(true);
    }catch(err){setError(err instanceof Error?err.message:'Could not repost this post.');}
  }

  async function sharePost(post: FeedPost) {
    const url = `${window.location.origin}/post/${post.id}`;
    try {
      if (navigator.share) await navigator.share({title: 'BLACK post', text: post.content.slice(0, 180), url});
      else { await navigator.clipboard.writeText(url); setNotice('Post link copied.'); }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') setError('Could not share this post. Please copy the page link.');
    }
  }

  const heading = savedOnly ? 'Saved posts' : postId ? 'Post' : 'Home';
  return <>
    {(savedOnly||postId)&&<header className="page-header">{postId&&<button type="button" className="secondary-button" onClick={()=>{if(window.history.length>1)navigate(-1);else navigate('/profile');}}><ArrowLeft size={15}/> Back</button>}<div><p className="eyebrow">{savedOnly ? 'YOUR COLLECTION' : 'POST DETAILS'}</p><h1>{heading}</h1></div></header>}
    {!savedOnly && !postId && <StatusStories/>}
    {!savedOnly && !postId && bookPublications.length>0 && <section className="black-feed-publications"><div className="black-feed-publications-heading"><div><span className="black-eyebrow">FROM STORYBOOK</span><h2>Ideas worth exploring</h2></div><Link to="/storybook">Explore all →</Link></div><div>{bookPublications.map(book=><BookFeedCard key={book.id} book={book} authorName={book.authorName} onOpen={()=>navigate(`/storybook/books/${book.id}`)}/>)}</div></section>}
    {!savedOnly && !postId && <div className="feed-tabs"><button className={tab==='for-you'?'selected':''} onClick={() => setTab('for-you')}>For you</button><button className={tab==='following'?'selected':''} onClick={() => setTab('following')}>Following</button></div>}
    
    {error && <p className="inline-error">{error}</p>}{notice && <p className="form-success dismiss-notice" onClick={() => setNotice('')}>{notice} ×</p>}
    {loading ? <div className="loading-state"><LoaderCircle className="spin"/> Loading…</div> : posts.length === 0 ? <div className="empty-state"><div className="empty-symbol">{savedOnly ? '▣' : '✳'}</div><h2>{savedOnly ? 'Nothing saved yet.' : tab === 'following' ? 'Your circle starts here.' : 'A fresh page.'}</h2><p>{savedOnly ? 'Save posts that you want to come back to.' : tab === 'following' ? 'Follow people whose ideas you want to keep up with.' : 'No posts to show yet. Be the first to share something.'}</p>{!savedOnly && !postId && <button className="primary-button" onClick={() => navigate('/create')}>Create your first post</button>}</div> : posts.map(post => <article className={`post-card ${postId===post.id ? "post-focused" : ""}`} data-post-id={post.id} key={post.id}>
      <div className="post-top"><Link className="avatar post-author-avatar-link" to={`/profile/${post.profiles?.username || ''}`} aria-label={`View ${post.profiles?.display_name||'member'} profile`}>{(post.profiles as any)?.avatar_display_url ? <img src={(post.profiles as any).avatar_display_url} alt="" loading="lazy"/> : post.profiles?.display_name?.[0] || 'B'}</Link><div className="post-author"><b><Link to={`/profile/${post.profiles?.username || ''}`}>{post.profiles?.display_name || 'BLACK member'}</Link> {(post.profiles as any)?.is_verified&&<VerifiedBadge/>}</b><span><Link to={`/profile/${post.profiles?.username || ''}`}>@{post.profiles?.username || 'member'}</Link> · {new Date(post.created_at).toLocaleDateString()}</span></div><span className="post-intent">{post.intent || 'POST'}</span></div>
      {post.intent!=='Repost'&&<p className="post-content">{post.content}</p>}{post.quotedPost&&<div className="quoted-post-card"><b>{post.quotedPost.profiles?.display_name||'BLACK member'} {(post.quotedPost.profiles as any)?.is_verified&&<VerifiedBadge/>} <small>@{post.quotedPost.profiles?.username||'member'}</small></b><p>{post.quotedPost.content}</p></div>}{post.post_media?.length ? <div className={`post-media count-${Math.min(post.post_media.length,3)}`}>{post.post_media.map(media => <img key={media.id} src={media.url} alt="Post attachment" loading="lazy" decoding="async"/>)}</div> : null}
      <div className="post-actions"><button className={post.likes?.some(item => item.user_id === user?.id) ? 'liked' : ''} onClick={() => void like(post)} aria-label="Like post"><Heart size={18}/><span>{post.likes?.length || 0}</span></button><button onClick={() => setCommentPost(post)}><MessageCircle size={18}/><span>{post.comments?.length || 0}</span></button><button className={post.reposted?'reposted':''} onClick={()=>void repost(post)} title={post.reposted?'Undo repost':'Repost'}><Repeat2 size={18}/><span>{post.repostCount||0}</span></button><button onClick={()=>{setQuotePost(post);setQuoteText('');}} title="Quote post"><MessageSquareQuote size={17}/></button><span className="post-view-count" title="Qualified views" aria-label={`${post.viewCount||0} views`}><Eye size={17}/><span>{post.viewCount||0}</span></span><button onClick={() => void sharePost(post)} title="Share post"><Share2 size={18}/><span>Share</span></button><button className={post.saved ? 'saved' : ''} onClick={() => void bookmark(post)} title={post.saved ? 'Remove bookmark' : 'Save post'} aria-label={post.saved ? 'Remove bookmark' : 'Save post'}><Bookmark size={18} fill={post.saved ? 'currentColor' : 'none'}/></button></div>
    </article>)}
    {!loading && !postId && hasMore && posts.length > 0 && <div className="load-more" ref={loadMoreRef}><button className="secondary-button" disabled={loadingMore} onClick={() => void load(false)}>{loadingMore ? 'Loading…' : 'Load more posts'}</button></div>}
    {commentPost && <CommentsPanel post={commentPost} onClose={() => setCommentPost(null)}/>}
    {quotePost&&<div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setQuotePost(null);}}><section className="composer-modal"><header><b>Quote this post</b><button className="icon-button" onClick={()=>setQuotePost(null)} aria-label="Close"><X/></button></header><form className="modal-form" onSubmit={event=>{event.preventDefault();void repost(quotePost,quoteText.trim());}}><textarea value={quoteText} onChange={event=>setQuoteText(event.target.value)} rows={4} maxLength={12000} placeholder="Add your perspective…"/><blockquote className="quoted-post">{quotePost.content}</blockquote><button className="primary-button" disabled={!quoteText.trim()}>Publish quote</button></form></section></div>}
  </>;
}

function CommentsPanel({post, onClose}: {post: Post; onClose: () => void}) {
  const {user, profile} = useAuth();
  const [items, setItems] = useState<any[]>([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async () => { const s = requireApi(); const {data,error} = await s.from('comments').select('*').eq('post_id',post.id).order('created_at',{ascending:true}); if(error){setError(error.message);return;} const ids=[...new Set((data||[]).map(row=>row.user_id))]; const {data:people}=ids.length?await s.from('profiles').select('id,username,display_name,is_verified').in('id',ids):{data:[]}; const byId=new Map((people||[]).map(person=>[person.id,person])); setItems((data||[]).map(row=>({...row,profiles:byId.get(row.user_id)}))); },[post.id]);
  useEffect(()=>{void load();},[load]);
  async function submit(event: FormEvent){event.preventDefault();if(!text.trim()||!user)return;setBusy(true);const{error}=await requireApi().from('comments').insert({post_id:post.id,user_id:user.id,content:text.trim()});if(error)setError(error.message);else{setText('');await load();window.dispatchEvent(new CustomEvent('black:toast',{detail:'Comment posted.'}));}setBusy(false);}
  return <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}><section className="composer-modal comments-modal" role="dialog" aria-modal="true"><header><b>Thoughts & replies</b><button className="icon-button" onClick={onClose} aria-label="Close"><X/></button></header><div className="comments-list">{items.length?items.map(comment=><article className="comment-row" key={comment.id}><Link className="avatar" to={`/profile/${comment.profiles?.username||''}`} aria-label="View commenter profile">{comment.profiles?.display_name?.[0]||'B'}</Link><div><b><Link to={`/profile/${comment.profiles?.username||''}`}>{comment.profiles?.display_name||'BLACK member'}</Link> {(comment.profiles as any)?.is_verified&&<VerifiedBadge/>} <small><Link to={`/profile/${comment.profiles?.username||''}`}>@{comment.profiles?.username||'member'}</Link></small></b><p>{comment.content}</p><small>{new Date(comment.created_at).toLocaleString()}</small></div></article>):<p className="muted">No thoughts yet. Start the conversation.</p>}</div>{error&&<p className="form-error">{error}</p>}<form className="chat-compose" onSubmit={submit}><div className="avatar">{profile?.display_name?.[0]||'B'}</div><input value={text} onChange={event=>setText(event.target.value)} placeholder="Add your thoughts…" required/><button className="primary-button" disabled={busy||!text.trim()}><Send size={16}/></button></form></section></div>;
}
