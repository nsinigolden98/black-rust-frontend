import { BrandMark } from '@/components/BrandMark';
import {Navigate,Route,Routes,useParams} from 'react-router-dom';
import {useCallback,useEffect,useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {useAuth} from './AuthProvider';
import {Shell} from '@/components/Shell';
import {AuthPage} from '@/features/auth/AuthPage';
import {LandingPage} from '@/features/public/LandingPage';
import {FeedPage} from '@/features/feed/FeedPage';
import {CreatePost} from '@/features/feed/CreatePost';
import {ExplorePage} from '@/features/explore/ExplorePage';
import {CommunitiesPage} from '@/features/communities/CommunitiesPage';
import {OpportunitiesPage} from '@/features/opportunities/OpportunitiesPage';
import {MessagesPage} from '@/features/messages/MessagesPage';
import {NotificationsPage} from '@/features/notifications/NotificationsPage';
import {ProfilePage} from '@/features/profile/ProfilePage';
import {SettingsPage} from '@/features/settings/SettingsPage';
import {OnboardingPage} from '@/features/auth/OnboardingPage';
import {DownloadPage} from '@/features/download/DownloadPage';
import {LegalPage} from '@/features/download/LegalPage';
import {AdminPage} from '@/features/admin/AdminPage';
import { StorybookPage } from '@/features/storybook/StorybookPage';
import { BookEditor } from '@/features/storybook/books/BookEditor';
import { BookDetailPage } from '@/features/storybook/books/BookDetailPage';
import { BookReader } from '@/features/storybook/books/BookReader';
import {AccountRestricted} from '@/components/AccountRestricted';
import {isApiConfigured} from '@/lib/api';
import {SetupNotice} from '@/components/SetupNotice';
import {SplashScreenPage} from '@/features/public/SplashScreenPage';
import {PullToRefreshPage} from '@/features/public/PullToRefreshPage';

export default function App(){
 const{user,loading,profile}=useAuth();
 const isNative=Capacitor.isNativePlatform();
 const[nativeSplashVisible,setNativeSplashVisible]=useState(isNative);
 const[refreshKey,setRefreshKey]=useState(0);
 const refreshCurrentPage=useCallback(()=>{setRefreshKey(value=>value+1);},[]);

 useEffect(()=>{
  if(!isNative||!nativeSplashVisible)return;
  const readySections=new Set<string>();
  const onSectionReady=(event:Event)=>{
   const section=(event as CustomEvent<string>).detail;
   if(section)readySections.add(section);
   if(readySections.has('feed')&&readySections.has('status')&&readySections.has('books'))setNativeSplashVisible(false);
  };
  window.addEventListener('black:startup-section-ready',onSectionReady);
  const fallback=window.setTimeout(()=>setNativeSplashVisible(false),60000);
  return()=>{
   window.removeEventListener('black:startup-section-ready',onSectionReady);
   window.clearTimeout(fallback);
  };
 },[isNative,nativeSplashVisible]);

 useEffect(()=>{
  if(isNative&&!loading&&(!user||!profile?.username))setNativeSplashVisible(false);
 },[isNative,loading,user?.id,profile?.username]);

 if(!isApiConfigured)return <SetupNotice/>;
 if(loading&&isNative&&nativeSplashVisible)return <SplashScreenPage/>;
 if(loading)return <div className="boot-screen" role="status" aria-label="BLACK is loading"><BrandMark className="boot-brand-mark"/><span>BLACK</span><i/></div>;
 if(user&&profile&&profile.account_status&&profile.account_status!=='active')return <AccountRestricted/>;

 return <>
  <Routes>
  <Route path="/" element={user?(profile?.username?<Shell refreshKey={refreshKey}><FeedPage/></Shell>:<OnboardingPage/>):isNative?<Navigate to="/login" replace/>:<LandingPage/>}/>
  <Route path="/login" element={user?<Navigate to="/" replace/>:<AuthPage initialMode="login"/>}/>
  <Route path="/signup" element={user?<Navigate to="/" replace/>:<AuthPage initialMode="signup"/>}/>
  <Route path="/download" element={<DownloadPage/>}/>
  <Route path="/privacy" element={<LegalPage/>}/>
  <Route path="/terms" element={<LegalPage/>}/>
  <Route path="/admin" element={user?(profile?.username?(profile?.is_verified?<Shell refreshKey={refreshKey}><AdminPage/></Shell>:<Navigate to="/" replace/>):<OnboardingPage/>):<Navigate to="/login?next=%2Fadmin" replace/>}/>
  <Route path="*" element={!user?<Navigate to={isNative?'/login':'/'} replace/>:!profile?.username?<OnboardingPage/>:<Shell refreshKey={refreshKey}><AuthenticatedRoutes/></Shell>}/>
  </Routes>
  {isNative&&nativeSplashVisible&&user&&profile?.username&&<SplashScreenPage/>}
  <PullToRefreshPage enabled={!!user&&!!profile?.username&&!loading&&!nativeSplashVisible} onRefresh={refreshCurrentPage}/>
 </>;
}
function AuthenticatedRoutes(){return <Routes><Route path="/home" element={<FeedPage/>}/><Route path="/create" element={<CreatePost/>}/><Route path="/storybook" element={<StorybookPage/>}/><Route path="/storybook/editor" element={<BookEditor/>}/><Route path="/storybook/books/:bookId" element={<BookDetailPage/>}/><Route path="/storybook/books/:bookId/read" element={<BookReader/>}/><Route path="/post/:postId" element={<PostRoute/>}/><Route path="/bookmarks" element={<Navigate to="/profile?tab=saved" replace/>}/><Route path="/explore" element={<ExplorePage/>}/><Route path="/communities" element={<CommunitiesPage/>}/><Route path="/opportunities" element={<OpportunitiesPage/>}/><Route path="/messages" element={<MessagesPage/>}/><Route path="/notifications" element={<NotificationsPage/>}/><Route path="/profile" element={<ProfilePage/>}/><Route path="/profile/:username" element={<ProfilePage/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>}
function PostRoute(){const{postId}=useParams();return <FeedPage postId={postId}/>;}
