import {createContext,useContext,useEffect,useMemo,useState} from 'react';
import {api,authStore} from '../lib/api'; import type {User} from '../types/api';
type Theme='light'|'dark';
interface Ctx{user:User|null;guest:boolean;loading:boolean;theme:Theme;toggleTheme:()=>void;login:(e:string,p:string)=>Promise<void>;register:(d:Record<string,unknown>)=>Promise<void>;logout:()=>Promise<void>;enterGuest:()=>void}
const C=createContext<Ctx|null>(null);
export function AppProvider({children}:{children:React.ReactNode}){const [user,setUser]=useState<User|null>(null);const [loading,setLoading]=useState(true);const [guest,setGuest]=useState(localStorage.getItem('arovia.guest')==='1');const [theme,setTheme]=useState<Theme>(()=>(localStorage.getItem('arovia.theme') as Theme)||'light');
 useEffect(()=>{document.documentElement.classList.toggle('dark',theme==='dark');localStorage.setItem('arovia.theme',theme)},[theme]);
 useEffect(()=>{(async()=>{if(authStore.access){try{setUser(await api.me());setGuest(false)}catch{authStore.clear()}}setLoading(false)})()},[]);
 const value=useMemo<Ctx>(()=>({user,guest,loading,theme,toggleTheme:()=>setTheme(t=>t==='light'?'dark':'light'),login:async(e,p)=>{const t=await api.login(e,p);authStore.set(t);setUser(await api.me());setGuest(false);localStorage.removeItem('arovia.guest')},register:async d=>{await api.register(d);await (async()=>{const t=await api.login(String(d.email),String(d.password));authStore.set(t);setUser(await api.me());setGuest(false);localStorage.removeItem('arovia.guest')})()},logout:async()=>{try{await api.logout()}finally{authStore.clear();setUser(null)}},enterGuest:()=>{localStorage.setItem('arovia.guest','1');setGuest(true)}}),[user,guest,loading,theme]);return <C.Provider value={value}>{children}</C.Provider>}
export const useApp=()=>{const c=useContext(C);if(!c)throw new Error('useApp outside provider');return c};
