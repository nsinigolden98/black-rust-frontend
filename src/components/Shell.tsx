import { BrandMark } from '@/components/BrandMark';
import {NavLink,useNavigate,useLocation} from 'react-router-dom';
import type {FormEvent} from 'react';
import {Home,Compass,Users,Lightbulb,Mail,Bell,UserRound,Settings,LogOut,Search,Menu,Bookmark,BriefcaseBusiness, X,ShieldCheck,FileText,BookOpen} from 'lucide-react';
import {useAuth} from '@/app/AuthProvider';
import {requireApi} from '@/lib/api';
import {signedMedia} from '@/lib/data';
import {useEffect,useState,type ReactNode} from 'react';
import {disableCurrentPushToken} from '@/lib/push';
import { RightSidebar } from '@/components/layout/RightSidebar';

const links=[['/',Home,'Home'],['/storybook',BookOpen,'Storybook'],['/explore',Compass,'Explore'],['/communities',Users,'Communities'],['/opportunities',Lightbulb,'Opportunities'],['/messages',Mail,'Messages'],['/notifications',Bell,'Notifications'],['/profile',UserRound,'Profile'],['/settings',Settings,'Settings']] as const;
const mobileLinks=[['/',Home,'Home'],['/explore',Compass,'Explore'],['/communities',Users,'Communities'],['/storybook',BookOpen,'Storybook'],['/messages',Mail,'Messages'],['/profile',UserRound,'Profile']] as const;

export function Shell({children,refreshKey=0}:{children:ReactNode;refreshKey?:number}){
  const{profile,user}=useAuth();const location=useLocation();const[avatar,setAvatar]=useState('');const[search,setSearch]=useState('');const[menuOpen,setMenuOpen]=useState(false);const[unread,setUnread]=useState(0);const[announcement,setAnnouncement]=useState('');const[toast,setToast]=useState('');const[signingOut,setSigningOut]=useState(false);const nav=useNavigate();
  useEffect(()=>{let active=true;if(profile?.avatar_path){void signedMedia(profile.avatar_path).then(url=>{if(active)setAvatar(url);}).catch(()=>setAvatar(''));}else setAvatar(profile?.avatar_url||'');return()=>{active=false;};},[profile?.avatar_path,profile?.avatar_url]);
  useEffect(()=>{if(!user)return;let active=true;let media:MediaQueryList|undefined;let onThemeChange:(()=>void)|undefined;const apply=(theme:string)=>{const resolved=theme==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):theme;document.documentElement.dataset.theme=resolved;};void requireApi().from('user_preferences').select('theme').eq('user_id',user.id).maybeSingle().then(({data})=>{if(!active)return;const theme=data?.theme||'dark';apply(theme);if(theme==='system'){media=window.matchMedia('(prefers-color-scheme: dark)');onThemeChange=()=>apply('system');media.addEventListener('change',onThemeChange);}});return()=>{active=false;if(media&&onThemeChange)media.removeEventListener('change',onThemeChange);};},[user?.id]);
  useEffect(()=>{const onToast=(event:Event)=>{const detail=(event as CustomEvent<string>).detail;if(detail)setToast(detail);};window.addEventListener('black:toast',onToast);return()=>window.removeEventListener('black:toast',onToast);},[]);
  useEffect(()=>{let active=true;void requireApi().rpc('black_public_announcement').then(({data,error})=>{if(active&&!error&&data?.enabled&&data?.message)setAnnouncement(data.message);});return()=>{active=false;};},[]);
  useEffect(()=>{if(!user)return;let channel:any;const refreshUnread=async()=>{const s=requireApi();const[{count},{data:prefs}]=await Promise.all([s.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',user.id).is('read_at',null),s.from('notification_preferences').select('in_app_enabled').eq('user_id',user.id).maybeSingle()]);setUnread(prefs?.in_app_enabled===false?0:(count||0));};const load=async()=>{await refreshUnread();channel=requireApi().channel(`black-shell-notifications-${user.id}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${user.id}`},()=>void refreshUnread()).subscribe();};const onPreferences=()=>void refreshUnread();window.addEventListener('black:notification-preferences-updated',onPreferences);void load();return()=>{window.removeEventListener('black:notification-preferences-updated',onPreferences);if(channel)void requireApi().removeChannel(channel);};},[user?.id]);
  async function logout(){if(signingOut)return;setSigningOut(true);try{await new Promise(resolve=>window.setTimeout(resolve,320));await disableCurrentPushToken().catch(()=>undefined);const{error}=await requireApi().auth.signOut();if(error)throw error;nav('/');}catch{setSigningOut(false);window.dispatchEvent(new CustomEvent('black:toast',{detail:'Could not sign out. Please try again.'}));}}
  function submitSearch(event:FormEvent){event.preventDefault();if(search.trim())nav(`/explore?q=${encodeURIComponent(search.trim())}`);}
  const avatarContent=avatar?<img src={avatar} alt=""/>:profile?.display_name?.[0]||' ';
  return <><div className="app-shell">
    <aside className="sidebar">
      <NavLink to="/" className="wordmark" aria-label="BLACK home"><BrandMark className="brand-logo-small" /><span className="brand-wordmark-text">BLACK</span></NavLink>
      <NavLink to="/create" className="create-orb-link" aria-label="Create a post" title="Create a post"><BrandMark className="brand-create-orb"/><span>Create</span></NavLink>
      <nav>{links.map(([to,Icon,label])=><NavLink key={to} to={to} end={to==='/'} className={({isActive})=>`nav-item ${isActive?'active':''}`}><Icon size={20}/><span>{label}</span>{label==='Notifications'&&unread>0&&<small className="nav-count">{unread>99?'99+':unread}</small>}</NavLink>)}</nav>
      <div className="sidebar-user"><div className="avatar">{avatarContent}</div><div className="user-meta"><b>{profile?.display_name||'Your profile'}</b><span>@{profile?.username||'member'}</span></div><button className="icon-button" title="Sign out" onClick={()=>void logout()}><LogOut size={17}/></button></div>
    </aside>
    <main className="main-column">
      <header className="global-topbar">{location.pathname==='/'&&<h1 className="topbar-page-title">Home</h1>}<form className="global-search" onSubmit={submitSearch}><Search size={18}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search people, posts, communities and opportunities" aria-label="Search BLACK"/><kbd>Enter</kbd></form><div className="global-actions"><button className="icon-button top-action" onClick={()=>nav('/notifications')} aria-label="Notifications"><Bell size={20}/>{unread>0&&<i className="notification-dot"/>}</button><button className="icon-button top-action" onClick={()=>nav('/profile')} aria-label="Profile"><UserRound size={20}/></button><button className={`icon-button top-action ${menuOpen?'active':''}`} onClick={()=>setMenuOpen(value=>!value)} aria-label="Open menu">{menuOpen?<X size={20}/>:<Menu size={20}/>}</button></div>{menuOpen&&<div className="global-menu">{[{label:'Profile',Icon:UserRound,path:'/profile'},{label:'Saved posts',Icon:Bookmark,path:'/profile?tab=saved'},{label:'Opportunities',Icon:BriefcaseBusiness,path:'/opportunities'},{label:'Settings',Icon:Settings,path:'/settings'},{label:'Privacy Policy',Icon:ShieldCheck,path:'/privacy'},{label:'Terms & Conditions',Icon:FileText,path:'/terms'}].map(({label,Icon,path})=><button key={label} onClick={()=>{setMenuOpen(false);nav(path);}}><Icon size={17}/>{label}</button>)}<button onClick={()=>void logout()}><LogOut size={17}/>Sign out</button></div>}</header>
      {announcement&&<div className="platform-announcement">{announcement}</div>}
      {toast&&<button type="button" className="global-toast" onClick={()=>setToast('')} role="status">{toast} ×</button>}
      <div className="route-content" key={`${location.pathname}-${refreshKey}`}>{children}</div>
    </main>
    <RightSidebar/>
    <button className="mobile-create-orb" onClick={()=>nav('/create')} aria-label="Create a post"><BrandMark className="mobile-brand-orb-mark"/></button>
    <nav className="mobile-nav">{mobileLinks.map(([to,Icon,label])=><NavLink key={to} to={to} end={to==='/'} aria-label={label} className={({isActive})=>isActive?'active':''}><Icon size={21}/><span>{label}</span></NavLink>)}</nav>
  </div>{signingOut&&<div className="black-signout-overlay" role="status"><BrandMark className="brand-logo-small" /><b>Leaving BLACK</b><span>See you again soon.</span></div>}</>;
}
