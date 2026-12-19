import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {api, currentSession, type BlackSession, type BlackUser} from '@/lib/api';
import {apiRequest} from '@/lib/api';
type AuthState={session:BlackSession|null;user:BlackUser|null;loading:boolean;profile:any;refreshProfile:()=>Promise<void>};
const Ctx=createContext<AuthState>({session:null,user:null,loading:true,profile:null,refreshProfile:async()=>{}});
export function AuthProvider({children}:{children:ReactNode}){
 const[session,setSession]=useState<BlackSession|null>(()=>currentSession());
 const[authReady,setAuthReady]=useState(false);const[profileReady,setProfileReady]=useState(false);const[profile,setProfile]=useState<any>(null);
 const refreshProfile=async()=>{if(!session?.user){setProfile(null);setProfileReady(true);return;}try{const [profileData,userData]=await Promise.all([apiRequest<any>('/profiles/me'),apiRequest<any>('/users/me')]);setProfile({...profileData,account_status:userData?.status,email:userData?.email,email_verified:userData?.email_verified});}finally{setProfileReady(true);}};
 useEffect(()=>{let active=true;api.auth.getSession().then(({data})=>{if(!active)return;setSession(data.session);setAuthReady(true);if(!data.session)setProfileReady(true);}).catch(()=>{if(active){setSession(null);setAuthReady(true);setProfileReady(true);}});const{data:{subscription}}=api.auth.onAuthStateChange((_event,next)=>{if(!active)return;setSession(next);setAuthReady(true);setProfile(null);setProfileReady(!next?.user);});return()=>{active=false;subscription.unsubscribe();};},[]);
 useEffect(()=>{let active=true;async function load(){if(!session?.user){setProfile(null);setProfileReady(true);return;}setProfileReady(false);try{const [profileData,userData]=await Promise.all([apiRequest<any>('/profiles/me'),apiRequest<any>('/users/me')]);if(active)setProfile({...profileData,account_status:userData?.status,email:userData?.email,email_verified:userData?.email_verified});}catch{if(active)setProfile(null);}finally{if(active)setProfileReady(true);}}void load();return()=>{active=false;};},[session?.user?.id]);
 const loading=!authReady||!!session?.user&&!profileReady;
 return <Ctx.Provider value={{session,user:session?.user??null,loading,profile,refreshProfile}}>{children}</Ctx.Provider>;
}
export const useAuth=()=>useContext(Ctx);
