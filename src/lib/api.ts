/** BLACK Rust API client. No hosted-backend SDK or direct database access. */
export type ApiError = Error & { status?: number; code?: string };
export type ApiResult<T> = { data: T; error: ApiError | null; count?: number | null };
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '');
const ACCESS_KEY = 'black.access';
const REFRESH_KEY = 'black.refresh';
const USER_KEY = 'black.user';
let accessToken: string | null = typeof localStorage !== 'undefined' ? localStorage.getItem(ACCESS_KEY) : null;
let refreshToken: string | null = typeof localStorage !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null;
let refreshFlight: Promise<boolean> | null = null;
const listeners = new Set<(event: string, session: BlackSession | null) => void>();

export type BlackUser = { id: string; email: string; [key: string]: unknown };
export type BlackSession = { access_token: string; refresh_token: string; token_type: 'bearer'; expires_in?: number; user: BlackUser };
function errorOf(message: string, status = 0, code?: string): ApiError { const e = new Error(message) as ApiError; e.status = status; e.code = code; return e; }
function saveTokens(session: Partial<BlackSession> | null) {
  accessToken = session?.access_token || null; refreshToken = session?.refresh_token || null;
  if (typeof localStorage !== 'undefined') {
    if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken); else localStorage.removeItem(ACCESS_KEY);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken); else localStorage.removeItem(REFRESH_KEY);
    if (session?.user) localStorage.setItem(USER_KEY, JSON.stringify(session.user)); else localStorage.removeItem(USER_KEY);
  }
}
function userFromToken(token: string): BlackUser | null { try { const part = token.split('.')[1]; const payload = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))); return { id: payload.sub, email: payload.email || '' }; } catch { return null; } }
export function getAccessToken() { return accessToken; }
async function raw(path: string, init: RequestInit = {}, retry = true): Promise<any> {
  const headers = new Headers(init.headers || {}); if (!(init.body instanceof FormData) && init.body != null) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let response: Response;
  try { response = await fetch(`${API_URL}/v1${path.startsWith('/') ? path : `/${path}`}`, { ...init, headers }); }
  catch { throw errorOf(`Cannot reach BLACK API at ${API_URL}. Start the Rust backend and check VITE_API_URL.`); }
  if (response.status === 401 && retry && refreshToken && !path.startsWith('/auth/')) {
    const ok = await refreshSession(); if (ok) return raw(path, init, false);
  }
  const text = await response.text(); let body: any = null; try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) throw errorOf(body?.error || body?.message || (typeof body === 'string' ? body : `BLACK API request failed (${response.status}).`), response.status, body?.code);
  return body;
}
export async function apiRequest<T = any>(path: string, init: RequestInit = {}): Promise<T> { return raw(path, init); }
export async function refreshSession(): Promise<boolean> {
  if (!refreshToken) return false; if (refreshFlight) return refreshFlight;
  refreshFlight = (async () => { try { const previous=currentSession()?.user; const result = await raw('/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) }, false); const resolvedUser=userFromToken(result.access_token)||previous; if(!resolvedUser)throw errorOf('Session refresh did not return a usable user identity.'); const session:BlackSession={access_token:result.access_token,refresh_token:result.refresh_token,token_type:'bearer',expires_in:result.expires_in,user:resolvedUser}; saveTokens(session); listeners.forEach(fn => fn('TOKEN_REFRESHED', session)); return true; } catch { saveTokens(null); listeners.forEach(fn => fn('SIGNED_OUT', null)); return false; } finally { refreshFlight = null; } })(); return refreshFlight;
}
export async function signOut() { const token = refreshToken; try { if (token) await raw('/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token: token }) }, false); } finally { saveTokens(null); listeners.forEach(fn => fn('SIGNED_OUT', null)); } }
export function currentSession(): BlackSession | null { if (!accessToken || !refreshToken) return null; let user=userFromToken(accessToken); if(!user&&typeof localStorage!=='undefined'){try{user=JSON.parse(localStorage.getItem(USER_KEY)||'null');}catch{user=null;}} return user ? { access_token: accessToken, refresh_token: refreshToken, token_type: 'bearer', user } : null; }

const routes: Record<string, { base: string; id?: string; mode?: string }> = {
 profiles:{base:'/profiles',id:'id'}, posts:{base:'/posts',id:'id'}, comments:{base:'/comments',id:'id'}, likes:{base:'/likes',id:'post_id'}, bookmarks:{base:'/bookmarks',id:'post_id'}, follows:{base:'/follows',id:'following_id'}, follow_requests:{base:'/follows/requests',id:'id'}, communities:{base:'/communities',id:'id'}, community_members:{base:'/communities',id:'community_id',mode:'members'}, community_posts:{base:'/communities',id:'community_id',mode:'posts'}, community_messages:{base:'/communities',id:'community_id',mode:'messages'}, conversations:{base:'/messages/conversations',id:'id'}, conversation_members:{base:'/messages/conversations',id:'conversation_id',mode:'members'}, messages:{base:'/messages/conversations',id:'conversation_id',mode:'messages'}, notifications:{base:'/notifications',id:'id'}, notification_preferences:{base:'/notifications/preferences'}, opportunities:{base:'/opportunities',id:'id'}, black_status_stories:{base:'/status-stories',id:'id'}, black_storybook_books:{base:'/storybook/books',id:'id'}, black_storybook_series:{base:'/storybook/books',id:'book_id',mode:'series'}, black_storybook_chapters:{base:'/storybook/books',id:'book_id',mode:'chapters'}, black_storybook_social_stories:{base:'/storybook/stories',id:'id'}, black_storybook_saved_books:{base:'/storybook/saved'}, black_storybook_reading_progress:{base:'/storybook/progress'}, app_releases:{base:'/download/release'}, app_reviews:{base:'/download/reviews'}, user_preferences:{base:'/users/preferences'}, verification_requests:{base:'/users/verification'}, push_devices:{base:'/notifications/devices'}, post_media:{base:'/media'}, post_reposts:{base:'/posts'}, muted_users:{base:'/users/mute'}, blocks:{base:'/users/block'}, black_storybook_book_views:{base:'/storybook/books'}, black_storybook_story_views:{base:'/storybook/stories'}, black_feed_impressions:{base:'/feed/impressions'}
};
class Query {
  private table: string; private action = 'select'; private payload: any; private filters: Array<[string,string,any]> = []; private orders: Array<{column:string;ascending:boolean}> = []; private limitValue?: number; private offset?: number; private singleMode: 'single'|'maybe'|null = null;
  constructor(table: string) { this.table = table; }
  select(_columns = '*', _options?: any) { return this; }
  insert(values: any) { this.action = 'insert'; this.payload = values; return this; }
  upsert(values: any, _options?: any) { this.action = 'upsert'; this.payload = values; return this; }
  update(values: any) { this.action = 'update'; this.payload = values; return this; }
  delete() { this.action = 'delete'; return this; }
  eq(k:string,v:any) { this.filters.push([k,'eq',v]); return this; }
  filter(k:string,op:string,v:any){this.filters.push([k,op,v]);return this;}
  neq(k:string,v:any) { this.filters.push([k,'neq',v]); return this; }
  in(k:string,v:any[]) { this.filters.push([k,'in',v]); return this; }
  is(k:string,v:any) { this.filters.push([k,'is',v]); return this; }
  not(k:string,op:string,v:any) { this.filters.push([k,`not.${op}`,v]); return this; }
  ilike(k:string,v:any) { this.filters.push([k,'ilike',v]); return this; }
  gte(k:string,v:any){this.filters.push([k,'gte',v]);return this;} gt(k:string,v:any){this.filters.push([k,'gt',v]);return this;} lte(k:string,v:any){this.filters.push([k,'lte',v]);return this;} lt(k:string,v:any){this.filters.push([k,'lt',v]);return this;} or(v:string){this.filters.push(['__or','or',v]);return this;}
  order(column:string,opts?:any) { this.orders.push({column,ascending:opts?.ascending!==false}); return this; }
  limit(n:number) { this.limitValue=n; return this; }
  range(a:number,b:number) { this.offset=a; this.limitValue=b-a+1; return this; }
  single() { this.singleMode='single'; return this; }
  maybeSingle() { this.singleMode='maybe'; return this; }
  then(resolve:any,reject:any) { return this.execute().then(resolve,reject); }
  private async execute(): Promise<ApiResult<any>> {
    try { const route=routes[this.table]; if(!route) throw errorOf(`No Rust API mapping exists for resource "${this.table}".`);
      const value=(key:string)=>this.filters.find(x=>x[0]===key&&x[1]==='eq')?.[2];
      let path=route.base; let method='GET'; let body:any=undefined; const id=value(route.id||'id');
      if(this.table==='profiles' && id) path=this.action==='update'?'/profiles/me':`/profiles/${encodeURIComponent(String(id))}`;
      if(this.table==='profiles' && !id && this.action==='select'){const ids=this.filters.find(x=>x[0]==='id'&&x[1]==='in')?.[2] as string[]|undefined;const usernameLike=this.filters.find(x=>x[0]==='username'&&x[1]==='ilike')?.[2] as string|undefined;if(ids?.length){const records=await Promise.all(ids.map(async value=>{try{return await raw(`/profiles/${encodeURIComponent(value)}`);}catch{return null;}}));return {data:records.filter(Boolean),error:null,count:records.filter(Boolean).length};}if(usernameLike){const term=usernameLike.replace(/%/g,'').trim();const found=await raw(`/search?q=${encodeURIComponent(term)}&kind=users`);return {data:found.users||[],error:null,count:(found.users||[]).length};}throw errorOf('The Rust API requires a profile ID or a username search.');}
      else if(['comments','likes','bookmarks','follows','opportunities','black_status_stories'].includes(this.table) && id) path=`${route.base}/${encodeURIComponent(String(id))}`;
      else if(['community_members','community_posts','community_messages'].includes(this.table) && id) path=`/communities/${id}/${route.mode}`;
      else if(['black_storybook_series','black_storybook_chapters'].includes(this.table) && id) path=`/storybook/books/${id}/${route.mode}`;
      else if(this.table==='messages' && value('conversation_id')) path=`/messages/conversations/${value('conversation_id')}/messages`;
      if(this.table==='posts' && this.action==='delete' && value('id')) path=`/posts/${value('id')}`;
      if(this.table==='comments' && value('post_id')) path=`/comments/${value('post_id')}`;
      if(this.table==='comments' && this.action==='delete' && value('id')) path=`/comments/item/${value('id')}`;
      if(this.table==='follows' && this.action==='select' && value('follower_id')) path=`/follows/${value('follower_id')}/following`;
      if(this.table==='follows' && this.action==='select' && value('following_id')) path=`/follows/${value('following_id')}/followers`;
      if(this.table==='post_media' && this.action==='insert') {const row=Array.isArray(this.payload)?this.payload[0]:this.payload;path=`/posts/${row?.post_id}/media`;body={media_id:row?.media_id};method='POST';}
      if(this.table==='post_reposts' && this.action==='insert') {const row=Array.isArray(this.payload)?this.payload[0]:this.payload;path=`/posts/${row?.post_id}/repost`;body={quote_content:row?.quote_content};method='POST';}
      if(this.table==='post_reposts' && this.action==='delete') path=`/posts/${value('post_id')}/repost`;
      if(this.table==='black_storybook_saved_books' && this.action==='select') path='/storybook/saved';
      if(this.table==='black_storybook_saved_books' && this.action==='insert') {const row=Array.isArray(this.payload)?this.payload[0]:this.payload;path=`/storybook/books/${row?.book_id}/save`;method='POST';body={};}
      if(this.table==='black_storybook_saved_books' && this.action==='delete') path=`/storybook/books/${value('book_id')}/save`;
      if(this.table==='black_storybook_chapters' && this.action==='insert') {const row=Array.isArray(this.payload)?this.payload[0]:this.payload;path=`/storybook/books/${row?.book_id}/series/${row?.series_id}/chapters`;method='POST';}
      if(this.table==='community_members' && this.action==='select' && value('community_id')) path=`/communities/${value('community_id')}/members`;
      if(this.table==='community_members' && this.action==='insert') {const row=Array.isArray(this.payload)?this.payload[0]:this.payload;path=`/communities/${row?.community_id}/join`;method='POST';body={};}
      if(this.table==='community_posts' && this.action==='select' && value('community_id')) {path=`/communities/${value('community_id')}/posts`;const result=await raw(path);return {data:(result||[]).map((row:any)=>({post_id:row.id,created_at:row.created_at,post:row})),error:null,count:(result||[]).length};}
      if(this.table==='community_messages' && this.action==='select' && value('community_id')) path=`/communities/${value('community_id')}/messages`;
      if(this.table==='conversations' && this.action==='select') path='/messages/conversations';
      else if(this.table==='conversation_members' && id) path=`/messages/conversations/${id}`;
      if(this.table==='conversation_members' && this.action==='select') path='/messages/conversations';
      if(this.table==='community_members' && this.action==='select' && value('user_id')) {const all=await raw('/communities');const rows=(all||[]).filter((row:any)=>row.joined).map((row:any)=>({community_id:row.id,user_id:value('user_id')}));return {data:rows,error:null,count:rows.length};}
      if(this.table==='community_members' && this.action==='select' && value('community_id')) {const rows=await raw(`/communities/${value('community_id')}/members`);return {data:(rows||[]).map((row:any)=>({...row,user_id:row.id,community_id:value('community_id')})),error:null,count:(rows||[]).length};}
      if(this.table==='posts' && this.action==='select') path=value('user_id')?`/profiles/${value('user_id')}/posts`:'/feed';
      if(this.action==='insert'||this.action==='upsert'){method='POST';body=this.payload;if(Array.isArray(body)&&body.length!==1)throw errorOf('This API operation accepts one record at a time.');if(Array.isArray(body))body=body[0];}
      if(this.action==='update'){method='PATCH';body=this.payload;}
      if(this.action==='delete')method='DELETE';
      if(this.table==='post_media' && this.action==='insert'){const row=Array.isArray(this.payload)?this.payload[0]:this.payload;body={media_id:row?.media_id};method='POST';}
      if(this.table==='community_members' && this.action==='insert'){body={};method='POST';}
      if(this.table==='black_storybook_saved_books' && (this.action==='insert'||this.action==='delete')){body={};method=this.action==='insert'?'POST':'DELETE';}
      if(this.table==='black_storybook_chapters' && this.action==='insert'){const row=Array.isArray(this.payload)?this.payload[0]:this.payload;body={title:row?.title,content:row?.content,position:row?.position};method='POST';}
      if(this.table==='black_feed_impressions' && (this.action==='insert'||this.action==='upsert')){const row=Array.isArray(this.payload)?this.payload[0]:this.payload;body={post_id:row?.post_id,dwell_ms:row?.dwell_ms||0};method='POST';}
      if(this.table==='post_reposts' && this.action==='insert'){const row=Array.isArray(this.payload)?this.payload[0]:this.payload;body={quote_content:row?.quote_content};method='POST';}
      if(this.table==='notifications' && this.action==='update'){if(value('id'))path=`/notifications/${value('id')}/read`;else path='/notifications/read-all';body={};method='POST';}
      if(this.table==='conversation_members' && this.action==='update'){path=`/messages/conversations/${value('conversation_id')}/read`;body={};method='POST';}
      if(this.table==='push_devices' && this.action==='upsert'){path='/notifications/devices';const row=Array.isArray(this.payload)?this.payload[0]:this.payload;body={device_token:row?.device_token,platform:row?.platform||'android'};method='POST';}
      if(this.table==='push_devices' && this.action==='update'){path='/notifications/devices';body={};method='DELETE';}
      if(this.table==='blocks' && this.action==='delete'){path='/users/unblock';body={user_id:value('blocked_id')};method='POST';}
      if(this.table==='muted_users' && this.action==='delete'){path='/users/unmute';body={user_id:value('muted_id')};method='POST';}
      if(this.table==='user_preferences' && (this.action==='update'||this.action==='upsert')){path='/users/preferences';method='PUT';}
      if(this.table==='notification_preferences' && (this.action==='update'||this.action==='upsert')){path='/notifications/preferences';method='PUT';}
      if(this.table==='likes' && this.action==='insert') method='POST';
      if(this.table==='likes' && this.action==='delete') method='DELETE';
      if(this.table==='bookmarks' && this.action==='insert') method='POST';
      if(this.table==='bookmarks' && this.action==='delete') method='DELETE';
      if(this.table==='follows' && this.action==='insert') method='POST';
      if(this.table==='follows' && this.action==='delete') method='DELETE';
      if(this.table==='comments' && this.action==='insert') method='POST';
      if(this.table==='opportunities' && this.action==='insert') method='POST';
      if(this.table==='black_status_stories' && this.action==='insert') method='POST';
      if(this.table==='black_storybook_books' && this.action==='insert') method='POST';
      if(this.table==='notifications' && this.action==='update' && value('id')) {path=`/notifications/${value('id')}/read`;method='POST';body={};}
      if(this.table==='user_preferences' && (this.action==='update'||this.action==='upsert')) {path='/users/preferences';method='PUT';}
      if(this.table==='notification_preferences' && (this.action==='update'||this.action==='upsert')) {path='/notifications/preferences';method='PUT';}
      if(this.table==='notifications' && this.action==='update' && !value('id')) {path='/notifications/read-all';method='POST';body={};}
      if(this.table==='blocks' && this.action==='delete') {path='/users/unblock';method='POST';body={user_id:value('blocked_id')};}
      if(this.table==='muted_users' && this.action==='delete') {path='/users/unmute';method='POST';body={user_id:value('muted_id')};}
      if(this.table==='community_members' && this.action==='delete') {path=`/communities/${value('community_id')}/leave`;method='DELETE';}
      if(this.table==='conversation_members' && this.action==='update') {path=`/messages/conversations/${value('conversation_id')}/read`;method='POST';body={};}

      if(this.table==='push_devices' && this.action==='upsert') {path='/notifications/devices';body={device_token:this.payload?.device_token,platform:this.payload?.platform||'android'};}
      if(this.table==='push_devices' && this.action==='update') {path='/notifications/devices';method='DELETE';body={};}
      if(this.table==='black_storybook_reading_progress' && this.action==='upsert') path='/storybook/progress';
      if(this.table==='black_feed_impressions' && (this.action==='insert'||this.action==='upsert')) {path='/feed/impressions';method='POST';const row=Array.isArray(this.payload)?this.payload[0]:this.payload;body={post_id:row?.post_id,dwell_ms:row?.dwell_ms||0};}
      const params=new URLSearchParams(); for(const [k,op,v] of this.filters){if(op==='eq'&&k===route.id)continue;params.set(k,op==='eq'?String(v):op==='in'?`in.${(v||[]).join(',')}`:op==='is'?`is.${v===null?'null':v}`:op==='not.in'?`not.in.${v}`:`${op}.${v}`);} if(this.limitValue!==undefined)params.set('limit',String(this.limitValue)); if(this.offset!==undefined)params.set('offset',String(this.offset)); if(this.orders.length)params.set('order',this.orders.map(x=>`${x.column}.${x.ascending?'asc':'desc'}`).join(',')); if(params.toString()&&method==='GET')path+=`?${params}`;
      const data=await raw(path,{method,body:body===undefined?undefined:JSON.stringify(body)}); let result=data?.data??data;
      if(Array.isArray(result)&&this.action==='select'){result=result.filter((row:any)=>this.filters.every(([key,op,val])=>{if(key==='__or')return true;const actual=row?.[key];if(op==='eq')return actual===val;if(op==='neq')return actual!==val;if(op==='in')return (val||[]).includes(actual);if(op==='is')return val===null?actual==null:actual===val;if(op==='ilike')return String(actual??'').toLowerCase().includes(String(val).replace(/%/g,'').toLowerCase());if(op==='gt')return actual>val;if(op==='gte')return actual>=val;if(op==='lt')return actual<val;if(op==='lte')return actual<=val;return true;}));}
      if(this.singleMode){if(Array.isArray(result)){if(this.singleMode==='single'&&result.length!==1)throw errorOf('Expected exactly one record.');result=result[0]??null;}}
      return {data:result,error:null,count:data?.count??(Array.isArray(result)?result.length:null)};
    } catch(e) { return {data:null,error:e instanceof Error?e:errorOf('Request failed.')}; }
  }
}

const auth = {
  async getSession(){return {data:{session:currentSession()},error:null};},
  onAuthStateChange(callback:(event:string,session:BlackSession|null)=>void){listeners.add(callback);return {data:{subscription:{unsubscribe(){listeners.delete(callback);}}}};},
  async signUp({email,password}:{email:string;password:string}){try{const d=await raw('/auth/register',{method:'POST',body:JSON.stringify({email,password})},false);return {data:{user:null,session:null,message:d.message},error:null};}catch(e){return {data:{user:null,session:null},error:e as ApiError};}},
  async signInWithPassword({email,password}:{email:string;password:string}){try{const d=await raw('/auth/login',{method:'POST',body:JSON.stringify({email,password})},false);const session={...d,user:userFromToken(d.access_token)||{id:d.user_id,email}};saveTokens(session);listeners.forEach(fn=>fn('SIGNED_IN',session));return {data:{user:session.user,session},error:null};}catch(e){return {data:{user:null,session:null},error:e as ApiError};}},
  async verifyEmail(email:string,code:string){const d=await raw('/auth/verify-email',{method:'POST',body:JSON.stringify({email,code})},false);const session={...d,user:userFromToken(d.access_token)||{id:d.user_id,email}};saveTokens(session);listeners.forEach(fn=>fn('SIGNED_IN',session));return session;},
  async resendVerification(email:string){return raw('/auth/resend-verification',{method:'POST',body:JSON.stringify({email})},false);},
  async resetPasswordForEmail(email:string,_options?:unknown){return raw('/auth/forgot-password',{method:'POST',body:JSON.stringify({email})},false);},
  async resetPassword(email:string,code:string,new_password:string){return raw('/auth/reset-password',{method:'POST',body:JSON.stringify({email,code,new_password})},false);},
  async updateUser(_input:{password:string}){throw errorOf('Use the password-reset verification flow to change a password.');},
  async signOut(){await signOut();return {error:null};}
};

const rpcRoutes: Record<string,(args:any)=>Promise<any>> = {
 black_public_announcement:()=>raw('/public/announcement'), black_submit_opportunity_response:a=>raw(`/opportunities/${a.p_opportunity_id}/apply`,{method:'POST',body:JSON.stringify({message:a.p_message})}), black_record_post_view:a=>raw(`/posts/${a.p_post_id}/view`,{method:'POST',body:JSON.stringify(a)}), black_get_post_view_counts:a=>raw('/posts/view-counts',{method:'POST',body:JSON.stringify({post_ids:a.p_post_ids||[]})}), black_add_post_mentions:a=>raw(`/posts/${a.p_post_id}/mentions`,{method:'POST',body:JSON.stringify({usernames:a.p_usernames})}), black_storybook_record_book_view:a=>raw(`/storybook/books/${a.p_book_id}/view`,{method:'POST'}), black_storybook_record_story_view:a=>raw(`/storybook/stories/${a.p_story_id}/view`,{method:'POST'}), black_community_stats:a=>raw(`/communities/stats?ids=${(a.p_community_ids||[]).join(',')}`), black_create_conversation:a=>raw('/messages/conversations',{method:'POST',body:JSON.stringify({member_ids:a.p_member_ids,type:a.p_type,title:a.p_title})}), black_download_stats:()=>raw('/download/stats'), black_record_download:a=>raw(`/download/releases/${a.p_release_id}/download`,{method:'POST'}), black_admin_stats:()=>raw('/admin/stats'), black_admin_search_users:a=>raw(`/admin/users?q=${encodeURIComponent(a.p_query||'')}`), black_admin_list_reports:()=>raw('/admin/reports'), black_admin_list_audit:()=>raw('/admin/audit'), black_admin_list_reviews:()=>raw('/admin/reviews'), black_admin_list_admins:()=>raw('/admin/roles'), black_bootstrap_owner:a=>raw('/admin/bootstrap-owner',{method:'POST',body:JSON.stringify({email:a.p_email})}), black_admin_set_user_status:a=>raw(`/admin/users/${a.p_user_id}/status`,{method:'PATCH',body:JSON.stringify({status:a.p_status,reason:a.p_reason,until:a.p_until})}), black_admin_update_report:a=>raw(`/admin/reports/${a.p_report_id}`,{method:'PATCH',body:JSON.stringify({status:a.p_status,note:a.p_note})}), black_admin_moderate_content:a=>raw(`/admin/content/${a.p_target_id}/moderate`,{method:'POST',body:JSON.stringify({target_type:a.p_target_type,status:a.p_status,reason:a.p_reason})}), black_admin_grant_role:a=>raw('/admin/roles',{method:'POST',body:JSON.stringify({email:a.p_email,role:a.p_role})}), black_admin_revoke_role:a=>raw('/admin/roles',{method:'DELETE',body:JSON.stringify({email:a.p_email})}), black_admin_set_announcement:a=>raw('/admin/announcement',{method:'POST',body:JSON.stringify({message:a.p_message,enabled:a.p_enabled})}), black_admin_update_review:a=>raw(`/admin/reviews/${a.p_review_id}`,{method:'PATCH',body:JSON.stringify({status:a.p_status})}), black_admin_publish_release:a=>raw('/admin/releases',{method:'POST',body:JSON.stringify({version:a.p_version,build_number:a.p_build_number,notes:a.p_notes,minimum_os:a.p_minimum_os,download_url:a.p_download_url,publish:a.p_publish})}), black_is_admin:async()=>{const d=await raw('/admin/status');return !!d?.is_admin;}, black_admin_role:async()=>{const d=await raw('/admin/status');return d?.role||'';}
};

export const api = {
 auth,
 from(table:string){return new Query(table);},
 async rpc(name:string,args:any={}){try{const fn=rpcRoutes[name];if(!fn)throw errorOf(`The Rust API does not expose the ${name} operation.`);return {data:await fn(args),error:null};}catch(e){return {data:null,error:e instanceof Error?e:errorOf('Request failed.')};}},
 channel(name:string){return new RealtimeChannel(name);},
 removeChannel(channel:RealtimeChannel){channel.close();return Promise.resolve('ok');},
 storage:{from(_bucket:string){return {async upload(path:string,file:File){const intent=await raw('/media/upload-intents',{method:'POST',body:JSON.stringify({file_name:path.split('/').pop(),mime_type:file.type,size_bytes:file.size})});await fetch(intent.upload_url,{method:intent.method||'PUT',headers:intent.headers||{'Content-Type':file.type},body:file});await raw('/media/complete',{method:'POST',body:JSON.stringify({upload_id:intent.upload_id})});return {error:null};},async remove(paths:string[]){for(const path of paths)await raw(`/media/${encodeURIComponent(path)}`,{method:'DELETE'});return {error:null};},async createSignedUrl(path:string){const d=await raw(`/media/${encodeURIComponent(path)}/access`);return {data:{signedUrl:d.url||d.signed_url}};},async createSignedUrls(paths:string[]){const d=await raw('/media/access-batch',{method:'POST',body:JSON.stringify({paths})});return {data:d.items||d};}};}},
 functions:{async invoke(name:string,{body}:{body:any}){try{if(name==='delete-account')return {data:await raw('/users/delete-account',{method:'POST',body:JSON.stringify(body||{confirmation:'DELETE'})}),error:null};return {data:await raw('/documents/extract',{method:'POST',body}),error:null};}catch(e){return {data:null,error:e as ApiError};}}}
};
export function requireApi(){return api;}

class RealtimeChannel {
 private socket:WebSocket|null=null; private handlers:Array<{table:string;event:string;callback:(payload:any)=>void}>=[]; private stopped=false; private presence:Record<string,any[]>={};
 constructor(_name:string){}
 on(_type:string,filter:any,callback:(payload:any)=>void){this.handlers.push({table:filter?.table||'',event:filter?.event||'*',callback});return this;}
 subscribe(callback?:(status:string)=>void){if(!accessToken){callback?.('CLOSED');return this;}const url=new URL(`${API_URL.replace(/^http/,'ws')}/v1/realtime/ws`);this.socket=new WebSocket(url,['black.v1',`black-bearer.${accessToken}`]);this.socket.onopen=()=>callback?.('SUBSCRIBED');this.socket.onclose=()=>{if(!this.stopped)callback?.('CLOSED');};this.socket.onerror=()=>callback?.('CHANNEL_ERROR');this.socket.onmessage=e=>{try{const payload=JSON.parse(e.data);for(const h of this.handlers){if((!h.table||payload.table===h.table)&&(!h.event||h.event==='*'||payload.event===h.event))h.callback({new:payload.record||payload.new,old:payload.old||{},eventType:payload.event});}}catch{/* ignore malformed event */}};return this;}
 async track(value:any){this.presence.local=[value];return 'ok';}
 presenceState(){return this.presence;}
 close(){this.stopped=true;this.socket?.close();this.socket=null;}
}
export const isApiConfigured = Boolean(API_URL);
