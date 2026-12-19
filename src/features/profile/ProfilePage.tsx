import {useCallback,useEffect,useRef,useState,type ChangeEvent} from 'react';
import {useParams,useSearchParams,Link,useNavigate} from 'react-router-dom';
import {requireApi} from '@/lib/api';
import {signedMedia,signedMediaMany,uploadImage,updateProfile,deleteStoredImage} from '@/lib/data';
import {UserPlus,UserCheck,Share2,Camera,LoaderCircle,ShieldBan,VolumeX} from 'lucide-react';
import {useAuth} from '@/app/AuthProvider';
import {VerifiedBadge} from '@/components/VerifiedBadge';
import { getStorybookAnalytics, type StorybookAnalytics } from '@/features/storybook/services/analyticsService';
import { ProfileBooks } from './components/ProfileBooks';
import { ProfileAnalytics } from './components/ProfileAnalytics';
import { getPostViewCounts } from '@/features/feed/services/impressionService';

type ProfileTab='posts'|'replies'|'media'|'likes'|'saved'|'storybook'|'drafts';
export function ProfilePage(){
  const{username}=useParams();const{user,profile,refreshProfile}=useAuth();const[params,setParams]=useSearchParams();const navigate=useNavigate();
  const tab=(params.get('tab') as ProfileTab)||'posts';
  const[person,setPerson]=useState<any>(null);const profileOffsetRef=useRef(0);const profileSentinelRef=useRef<HTMLDivElement|null>(null);const[profileHasMore,setProfileHasMore]=useState(true);const[profileLoadingMore,setProfileLoadingMore]=useState(false);const[posts,setPosts]=useState<any[]>([]);const[books,setBooks]=useState<any[]>([]);const[storybookStats,setStorybookStats]=useState<StorybookAnalytics|null>(null);const[replies,setReplies]=useState<any[]>([]);const[followRequests,setFollowRequests]=useState<any[]>([]);const[following,setFollowing]=useState(false);const[pending,setPending]=useState(false);const[blocked,setBlocked]=useState(false);const[muted,setMuted]=useState(false);
  const[followers,setFollowers]=useState(0);const[followingCount,setFollowingCount]=useState(0);const[postCount,setPostCount]=useState(0);const[networkType,setNetworkType]=useState<'followers'|'following'|null>(null);const[networkUsers,setNetworkUsers]=useState<any[]>([]);const[networkLoading,setNetworkLoading]=useState(false);const[avatarUrl,setAvatarUrl]=useState('');const[coverUrl,setCoverUrl]=useState('');
  const[uploading,setUploading]=useState<'avatar'|'cover'|null>(null);const[error,setError]=useState('');const[notice,setNotice]=useState('');
  const own=!username||username===profile?.username;
  const selectedTab:ProfileTab=(!own&&(tab==='likes'||tab==='saved'||tab==='drafts'))?'posts':(['posts','replies','media','likes','saved','storybook','drafts'].includes(tab)?tab:'posts');
  const load=useCallback(async(append=false)=>{
    if(!user)return;
    const start=append?profileOffsetRef.current:0;
    if(append)setProfileLoadingMore(true);
    else{profileOffsetRef.current=0;setProfileHasMore(true);setBooks([]);setPosts([]);setReplies([]);}
    setError('');
    try{
      const s=requireApi();let current=profile;
      if(!own){const{data,error}=await s.from('profiles').select('*').eq('username',username).single();if(error)throw error;current=data;}
      setPerson(current);if(!current){setProfileHasMore(false);return;}
      let postIds:string[]|null=null;
      if(selectedTab==='storybook'||selectedTab==='drafts'){const query=s.from('black_storybook_books').select('id,title,description,category,cover_path,status,updated_at').eq('author_id',current.id).order('updated_at',{ascending:false}).range(start,start);const{data:bookRows,error:bookError}=selectedTab==='drafts'?await query.eq('status','draft'):await query.eq('status','published');if(bookError)throw bookError;setBooks(currentBooks=>append?[...currentBooks,...(bookRows||[])]:bookRows||[]);profileOffsetRef.current=start+(bookRows||[]).length;setProfileHasMore((bookRows||[]).length===1);setPosts([]);if(!append&&own&&selectedTab==='storybook'){setStorybookStats(await getStorybookAnalytics(current.id));}else if(!append)setStorybookStats(null);}
      if(selectedTab==='replies'){
        const{data:comments,error:commentsError}=await s.from('comments').select('id,post_id,content,created_at').eq('user_id',current.id).order('created_at',{ascending:false}).range(start,start);if(commentsError)throw commentsError;
        const replyPostIds=[...new Set((comments||[]).map(row=>row.post_id))];const{data:parentPosts}=replyPostIds.length?await s.from('posts').select('id,user_id,content').in('id',replyPostIds):{data:[]};const authorIds=[...new Set((parentPosts||[]).map(row=>row.user_id))];const{data:authors}=authorIds.length?await s.from('profiles').select('id,username,display_name').in('id',authorIds):{data:[]};const authorMap=new Map((authors||[]).map(author=>[author.id,author]));const postMap=new Map((parentPosts||[]).map(post=>[post.id,{...post,profiles:authorMap.get(post.user_id)}]));const nextReplies=(comments||[]).filter(row=>postMap.has(row.post_id)).map(row=>({...row,parentPost:postMap.get(row.post_id)}));setReplies(currentReplies=>append?[...currentReplies,...nextReplies]:nextReplies);profileOffsetRef.current=start+(comments||[]).length;setProfileHasMore((comments||[]).length===1);postIds=[];
      }else setReplies([]);
      if(selectedTab==='storybook'||selectedTab==='drafts'){postIds=[];}
      if(selectedTab==='saved'||selectedTab==='likes'){
        if(!own){setPosts([]);return;}
        const table=selectedTab==='saved'?'bookmarks':'likes';const{data,error}=await s.from(table).select('post_id').eq('user_id',user.id).order('created_at',{ascending:false}).range(start,start);if(error)throw error;
        postIds=(data||[]).map(row=>row.post_id);
      }
      let rows:any[]=[];
      if(postIds===null||postIds.length){let query=s.from('posts').select('*,likes(user_id),comments(id),post_media(id,storage_path)').order('created_at',{ascending:false});if(postIds!==null)query=query.in('id',postIds).range(0,0);else query=query.eq('user_id',current.id).range(start,start);const{data,error:postError}=await query;if(postError)throw postError;rows=data||[];}
      const filtered=selectedTab==='media'?(rows||[]).filter(post=>(post.post_media||[]).length>0):(rows||[]);if(selectedTab!=='replies'&&selectedTab!=='storybook'&&selectedTab!=='drafts'){profileOffsetRef.current=start+rows.length;setProfileHasMore(rows.length===1);}
      const quoteIds=[...new Set(filtered.map(post=>post.quoted_post_id).filter(Boolean))] as string[];
      const{data:quotedRows}=quoteIds.length?await s.from('posts').select('id,user_id,content,created_at').in('id',quoteIds):{data:[]};
      const quoteAuthorIds=[...new Set((quotedRows||[]).map(post=>post.user_id))];const{data:quotePeople}=quoteAuthorIds.length?await s.from('profiles').select('id,username,display_name').in('id',quoteAuthorIds):{data:[]};const quotePeopleMap=new Map((quotePeople||[]).map(person=>[person.id,person]));const quoteMap=new Map((quotedRows||[]).map(post=>[post.id,{...post,profiles:quotePeopleMap.get(post.user_id)}]));
      const mediaRows=filtered.flatMap(post=>post.post_media||[]);const mediaUrls=mediaRows.length?await signedMediaMany(mediaRows.map((media:any)=>media.storage_path)):[];let mediaIndex=0;const viewCounts=await getPostViewCounts(filtered.map(post=>post.id)).catch(()=>new Map<string,number>());
      const hydratedPosts=filtered.map(post=>({...post,viewCount:viewCounts.get(post.id)||0,quotedPost:post.quoted_post_id?quoteMap.get(post.quoted_post_id):undefined,post_media:(post.post_media||[]).map((media:any)=>({...media,url:mediaUrls[mediaIndex++]}))}));setPosts(currentPosts=>append?[...currentPosts,...hydratedPosts]:hydratedPosts);
      if(!append){
      const[{count:f},{count:fl},{count:pc}]=await Promise.all([
        s.from('follows').select('*',{count:'exact',head:true}).eq('following_id',current.id),
        s.from('follows').select('*',{count:'exact',head:true}).eq('follower_id',current.id),
        s.from('posts').select('id',{count:'exact',head:true}).eq('user_id',current.id)
      ]);setFollowers(f||0);setFollowingCount(fl||0);setPostCount(pc||0);
      setAvatarUrl(current.avatar_path?await signedMedia(current.avatar_path):current.avatar_url||'');setCoverUrl(current.cover_path?await signedMedia(current.cover_path):'');
      if(own){const{data:requests,error:requestError}=await s.from('follow_requests').select('id,requester_id,created_at').eq('target_id',user.id).eq('status','pending').order('created_at',{ascending:false}).limit(30);if(requestError)throw requestError;const requesterIds=(requests||[]).map(row=>row.requester_id);const{data:requesters}=requesterIds.length?await s.from('profiles').select('id,username,display_name,avatar_url').in('id',requesterIds):{data:[]};const byRequester=new Map((requesters||[]).map(person=>[person.id,person]));setFollowRequests((requests||[]).map(row=>({...row,profiles:byRequester.get(row.requester_id)})));}
      if(!own){const[{data:follow},{data:request},{data:block},{data:mute}]=await Promise.all([
        s.from('follows').select('follower_id').eq('follower_id',user.id).eq('following_id',current.id).maybeSingle(),
        s.from('follow_requests').select('id').eq('requester_id',user.id).eq('target_id',current.id).eq('status','pending').maybeSingle(),
        s.from('blocks').select('blocked_id').eq('blocker_id',user.id).eq('blocked_id',current.id).maybeSingle(),
        s.from('muted_users').select('muted_id').eq('muter_id',user.id).eq('muted_id',current.id).maybeSingle()
      ]);setFollowing(!!follow);setPending(!!request);setBlocked(!!block);setMuted(!!mute);}
      }
    }catch(err){setError(err instanceof Error?err.message:'Could not load profile.');if(append)setProfileHasMore(false);}finally{if(append)setProfileLoadingMore(false);}
  },[username,user?.id,profile?.id,profile?.username,own,selectedTab]);
  useEffect(()=>{void load(false);},[load]);
  useEffect(()=>{
    const sentinel=profileSentinelRef.current;
    const root=document.querySelector<HTMLElement>('.main-column');
    if(!sentinel||!root||!person||!profileHasMore||profileLoadingMore||typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting))void load(true);
    },{root,rootMargin:'180px 0px',threshold:0});
    observer.observe(sentinel);
    return()=>observer.disconnect();
  },[person?.id,profileHasMore,profileLoadingMore,selectedTab,load]);
  async function openNetwork(type:'followers'|'following'){
    if(!person)return;
    setNetworkType(type);setNetworkUsers([]);setNetworkLoading(true);setError('');
    try{
      const s=requireApi();
      
      const match=type==='followers'?'following_id':'follower_id';
      const{data,error}=await s.from('follows').select('follower_id,following_id,created_at').eq(match,person.id).order('created_at',{ascending:false}).limit(200);
      if(error)throw error;
      const ids=(data||[]).map(row=>type==='followers'?row.follower_id:row.following_id).filter((id:string)=>id!==person.id);
      const uniqueIds=[...new Set(ids)];
      const{data:people,error:peopleError}=uniqueIds.length?await s.from('profiles').select('id,username,display_name,bio,avatar_url,avatar_path,is_verified').in('id',uniqueIds):{data:[],error:null};
      if(peopleError)throw peopleError;
      const byId=new Map((people||[]).map(item=>[item.id,item]));
      const ordered=uniqueIds.map(id=>byId.get(id)).filter(Boolean) as any[];
      const avatarPaths=ordered.filter(item=>item.avatar_path);
      if(avatarPaths.length){
        const urls=await signedMediaMany(avatarPaths.map(item=>item.avatar_path));
        const urlMap=new Map(avatarPaths.map((item,index)=>[item.id,urls[index]]));
        setNetworkUsers(ordered.map(item=>({...item,avatarDisplay:urlMap.get(item.id)||item.avatar_url||''})));
      }else setNetworkUsers(ordered.map(item=>({...item,avatarDisplay:item.avatar_url||''})));
    }catch(err){setError(err instanceof Error?err.message:'Could not load this list.');}
    finally{setNetworkLoading(false);}
  }
  async function upload(kind:'avatar'|'cover',event:ChangeEvent<HTMLInputElement>){const file=event.target.files?.[0];event.target.value='';if(!file||!user||!person)return;setUploading(kind);setError('');setNotice('');try{const field=kind==='avatar'?'avatar_path':'cover_path';const result=await uploadImage(file,user.id,kind==='avatar'?'avatars':'covers');const oldPath=person[field] as string|null;const updated=await updateProfile(user.id,{[field]:result.path,...(kind==='avatar'?{avatar_url:null}:{})});if(oldPath)await deleteStoredImage(oldPath).catch(()=>undefined);setPerson(updated);if(kind==='avatar')setAvatarUrl(await signedMedia(result.path));else setCoverUrl(await signedMedia(result.path));await refreshProfile();setNotice('Profile image updated.');}catch(err){setError(err instanceof Error?err.message:'Image upload failed.');}finally{setUploading(null);}}
  async function respondToFollowRequest(id:string,status:'accepted'|'declined'){if(!user)return;const{error}=await requireApi().from('follow_requests').update({status}).eq('id',id).eq('target_id',user.id);if(error)setError(error.message);else{setFollowRequests(current=>current.filter(request=>request.id!==id));if(status==='accepted')setFollowers(value=>value+1);}}
  async function toggleFollow(){if(!person||own||!user)return;try{const s=requireApi();if(following){const{error}=await s.from('follows').delete().eq('follower_id',user.id).eq('following_id',person.id);if(error)throw error;setFollowing(false);setFollowers(value=>Math.max(0,value-1));}else if(person.is_private){const{data:existing,error:checkError}=await s.from('follow_requests').select('id').eq('requester_id',user.id).eq('target_id',person.id).eq('status','pending').maybeSingle();if(checkError)throw checkError;if(!existing){const{error}=await s.from('follow_requests').insert({requester_id:user.id,target_id:person.id,status:'pending'});if(error)throw error;}setPending(true);}else{const{error}=await s.from('follows').insert({follower_id:user.id,following_id:person.id});if(error)throw error;setFollowing(true);setFollowers(value=>value+1);}}catch(err){setError(err instanceof Error?err.message:'Could not update follow status.');}}
  async function toggleBlock(){if(!person||!user||own)return;try{const s=requireApi();if(blocked){const{error}=await s.from('blocks').delete().eq('blocker_id',user.id).eq('blocked_id',person.id);if(error)throw error;setBlocked(false);}else{const{error}=await s.from('blocks').insert({blocker_id:user.id,blocked_id:person.id});if(error)throw error;setBlocked(true);setFollowing(false);}setNotice(blocked?'Account unblocked.':'Account blocked.');}catch(err){setError(err instanceof Error?err.message:'Could not update block settings.');}}
  async function toggleMute(){if(!person||!user||own)return;try{const s=requireApi();if(muted){const{error}=await s.from('muted_users').delete().eq('muter_id',user.id).eq('muted_id',person.id);if(error)throw error;setMuted(false);}else{const{error}=await s.from('muted_users').insert({muter_id:user.id,muted_id:person.id});if(error)throw error;setMuted(true);}setNotice(muted?'Account unmuted.':'Account muted.');}catch(err){setError(err instanceof Error?err.message:'Could not update mute settings.');}}
  async function shareProfile(){if(!person)return;const url=`${window.location.origin}/profile/${person.username}`;try{if(navigator.share)await navigator.share({title:`${person.display_name} on BLACK`,url});else{await navigator.clipboard.writeText(url);setNotice('Profile link copied.');}}catch(err){if(err instanceof Error&&err.name!=='AbortError')setError('Could not share this profile.');}}
  if(!person&&!error)return <div className="loading-state"><LoaderCircle className="spin"/> Loading profile…</div>;
  const tabs:[ProfileTab,string][]=[['posts','Posts'],['storybook','Storybook'],...(own?[['drafts','Drafts']] as [ProfileTab,string][]:[]),['replies','Replies'],['media','Media'],...(own?[['likes','Likes'],['saved','Saved']] as [ProfileTab,string][]:[])];
  return <div className="profile-page"><header className="page-header profile-page-heading"><div><h1>{person?.display_name||'Profile'}</h1></div>{person&&<button className="secondary-button" onClick={()=>void shareProfile()}><Share2 size={15}/> Share</button>}</header>
    {error&&<p className="inline-error">{error}</p>}{notice&&<p className="form-success">{notice}</p>}
    {person&&<><section className="profile-hero profile-centered"><div className="profile-cover" style={coverUrl?{backgroundImage:`linear-gradient(#07101a30,#07101a70),url("${coverUrl}")`}:undefined}>{own&&<label className="cover-upload secondary-button"><Camera size={15}/>{uploading==='cover'?'Uploading…':'Edit cover'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={event=>void upload('cover',event)}/></label>}</div>
      <div className="profile-details"><div className="avatar profile-avatar">{avatarUrl?<img src={avatarUrl} alt={`${person.display_name} profile`} loading="lazy"/>:person.display_name?.[0]||' '}</div>{own?<label className="avatar-upload secondary-button"><Camera size={15}/>{uploading==='avatar'?'Uploading…':'Edit picture'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={event=>void upload('avatar',event)}/></label>:<button className="secondary-button follow-button" onClick={()=>void toggleFollow()}>{following?<><UserCheck size={16}/> Following</>:pending?'Requested':<><UserPlus size={16}/> {person.is_private?'Request to follow':'Follow'}</>}</button>} {!own&&<div className="profile-safety-actions"><button className="secondary-button" onClick={()=>void toggleMute()}><VolumeX size={14}/>{muted?'Unmute':'Mute'}</button><button className="secondary-button" onClick={()=>void toggleBlock()}><ShieldBan size={14}/>{blocked?'Unblock':'Block'}</button></div>}
        <h2>{person.display_name} {person.is_verified&&<VerifiedBadge/>}</h2><p className="muted">@{person.username}</p><p>{person.bio||'Building something worth sharing.'}</p><div className="profile-stats"><button type="button" onClick={()=>setParams({})}><b>{postCount}</b> posts</button><button type="button" onClick={()=>void openNetwork('followers')}><b>{followers}</b> followers</button><button type="button" onClick={()=>void openNetwork('following')}><b>{followingCount}</b> following</button></div>{own&&<p className="profile-edit-hint"><Link to="/settings">Edit profile and username in Settings</Link></p>}
      </div></section>
      {own&&followRequests.length>0&&<section className="follow-requests-panel"><h2>Follow requests <span>{followRequests.length}</span></h2>{followRequests.map(request=><div className="follow-request-row" key={request.id}><div className="avatar">{request.profiles?.display_name?.[0]||' '}</div><div><b>{request.profiles?.display_name||'BLACK member'}</b><small>@{request.profiles?.username||'member'}</small></div><button className="secondary-button" onClick={()=>void respondToFollowRequest(request.id,'declined')}>Decline</button><button className="primary-button" onClick={()=>void respondToFollowRequest(request.id,'accepted')}>Accept</button></div>)}</section>}
      <nav className="profile-tabs" aria-label="Profile content">{tabs.map(([value,label])=><button key={value} className={selectedTab===value?'selected':''} onClick={()=>setParams(value==='posts'?{}:{tab:value})}>{label}</button>)}</nav>
      <div className={`profile-posts profile-posts-${selectedTab}`}>{(selectedTab==='storybook'||selectedTab==='drafts')?(<>{selectedTab==='storybook'&&own&&storybookStats&&<ProfileAnalytics stats={storybookStats}/>}<ProfileBooks books={books} drafts={selectedTab==='drafts'}/></>):selectedTab==='replies'?(replies.length?replies.map(reply=><article className="post-card profile-reply-card profile-clickable-post" key={reply.id} role="link" tabIndex={0} onClick={()=>navigate(`/post/${reply.post_id}`)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate(`/post/${reply.post_id}`);}}}><p className="post-content">{reply.content}</p><small className="muted">Reply to {reply.parentPost.profiles?.display_name||'a BLACK member'}’s post</small><blockquote>{reply.parentPost.content}</blockquote></article>):<div className="empty-state"><h2>No replies yet.</h2><p>Your conversations on other posts will appear here.</p></div>):(posts.length?posts.map(post=><article className="post-card profile-clickable-post" key={post.id} role="link" tabIndex={0} onClick={()=>navigate(`/post/${post.id}`)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate(`/post/${post.id}`);}}}>{post.intent!=='Repost'&&<p className="post-content">{post.content}</p>}{post.quotedPost&&<div className="quoted-post-card"><b>{post.quotedPost.profiles?.display_name||'BLACK member'} <small>@{post.quotedPost.profiles?.username||'member'}</small></b><p>{post.quotedPost.content}</p></div>}{post.post_media?.length>0&&<div className="post-media">{post.post_media.map((media:any)=><img key={media.id} src={media.url} alt="Post attachment" loading="lazy" decoding="async"/>)}</div>}<small className="muted">{new Date(post.created_at).toLocaleDateString()} · {post.likes?.length||0} likes · {post.viewCount||0} views</small></article>):<div className="empty-state"><h2>{selectedTab==='saved'?'No saved posts yet.':selectedTab==='likes'?'No liked posts yet.':selectedTab==='media'?'No media yet.':'No posts yet.'}</h2><p>{own?'Your activity will appear here.':'When this person shares something, it will appear here.'}</p></div>)}{profileHasMore||profileLoadingMore?<div className="profile-load-more" ref={profileSentinelRef} aria-live="polite">{profileLoadingMore?'Loading…':'Loading more'}</div>:null}</div>
    </>}
    {networkType&&<div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setNetworkType(null);}}><section className="composer-modal profile-network-modal" role="dialog" aria-modal="true" aria-label={networkType}><header><b>{networkType==='followers'?'Followers':'Following'} · {networkType==='followers'?followers:followingCount}</b><button type="button" className="icon-button" onClick={()=>setNetworkType(null)} aria-label="Close">×</button></header><div className="profile-network-list">{networkLoading?<div className="loading-state"><LoaderCircle className="spin"/> Loading…</div>:networkUsers.length?networkUsers.map(item=><Link className="profile-network-row" key={item.id} to={`/profile/${item.username}`} onClick={()=>setNetworkType(null)}><div className="avatar">{item.avatarDisplay?<img src={item.avatarDisplay} alt="" loading="lazy"/>:item.display_name?.[0]||'B'}</div><div><b>{item.display_name||'BLACK member'} {item.is_verified&&<VerifiedBadge/>}</b><span>@{item.username||'member'}</span>{item.bio&&<small>{item.bio}</small>}</div></Link>):<p className="muted">No {networkType} to show yet.</p>}</div></section></div>}
  </div>;
}
