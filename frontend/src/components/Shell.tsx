import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ShoppingCart,Sun,Moon,ChevronDown,Menu,X,LogIn,UserPlus,LogOut,LayoutDashboard,HeartPulse,CalendarDays,Users,Package,MapPin,Activity,GitBranch,FileText,Bell,Settings,MessageCircle,PhoneCall,BookHeart,ClipboardList,Radar,Stethoscope,ScanText,Ambulance} from 'lucide-react';
import {useEffect,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useTranslation} from 'react-i18next';
import {api} from '../lib/api';
import {startMedicineAlertMonitor} from '../lib/medicineAlerts';
import {useApp} from '../context/AppContext';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';

type NavItem={path:string;labelKey:string;icon:any};

// IMPORTANT: These are the complete existing Arovia routes, only reorganized
// into the video-inspired sidebar. No feature/page is removed here.
// Labels are translation keys (see src/i18n/locales) resolved at render time.
const patientWorkspace:NavItem[]=[
  {path:'/dashboard',labelKey:'nav.overview',icon:LayoutDashboard},
  {path:'/',labelKey:'nav.home',icon:HeartPulse},
  {path:'/appointments',labelKey:'nav.appointments',icon:CalendarDays},
  {path:'/health-log',labelKey:'nav.healthLog',icon:BookHeart},
  {path:'/prescriptions',labelKey:'nav.prescriptions',icon:ScanText},
  {path:'/nearby',labelKey:'nav.nearby',icon:MapPin},
  {path:'/medicines',labelKey:'nav.medicines',icon:Package},
  {path:'/reminders',labelKey:'nav.reminders',icon:Activity},
  {path:'/messages',labelKey:'nav.messages',icon:MessageCircle},
  {path:'/ambulance-dispatch',labelKey:'nav.ambulanceDispatch',icon:Ambulance},
  {path:'/orders',labelKey:'nav.orders',icon:ClipboardList},
  {path:'/cart',labelKey:'nav.cart',icon:ShoppingCart},
  {path:'/notifications',labelKey:'nav.notifications',icon:Bell},
];

const patientSupport:NavItem[]=[
  {path:'/transactions',labelKey:'nav.transactions',icon:FileText},
  {path:'/contact',labelKey:'nav.contact',icon:PhoneCall},
  {path:'/settings',labelKey:'nav.settings',icon:Settings},
];

const clinicalWorkspace:NavItem[]=[
  {path:'/dashboard',labelKey:'nav.overview',icon:LayoutDashboard},
  {path:'/appointments',labelKey:'nav.appointmentsQueue',icon:CalendarDays},
  {path:'/patients',labelKey:'nav.patients',icon:Users},
  {path:'/triage',labelKey:'nav.triage',icon:Activity},
  {path:'/referrals',labelKey:'nav.referrals',icon:GitBranch},
  {path:'/diagnostics',labelKey:'nav.diagnostics',icon:FileText},
  {path:'/gap-map',labelKey:'nav.gapMap',icon:Radar},
  {path:'/messages',labelKey:'nav.messages',icon:MessageCircle},
  {path:'/ambulance-dispatch',labelKey:'nav.ambulanceDispatch',icon:Ambulance},
  {path:'/notifications',labelKey:'nav.notifications',icon:Bell},
];

const chwWorkspace:NavItem[]=[
  {path:'/chw',labelKey:'nav.chwDashboard',icon:Stethoscope},
  {path:'/appointments',labelKey:'nav.appointmentsQueue',icon:CalendarDays},
  {path:'/patients',labelKey:'nav.patients',icon:Users},
  {path:'/referrals',labelKey:'nav.referrals',icon:GitBranch},
  {path:'/gap-map',labelKey:'nav.gapMap',icon:Radar},
  {path:'/messages',labelKey:'nav.messages',icon:MessageCircle},
  {path:'/ambulance-dispatch',labelKey:'nav.ambulanceDispatch',icon:Ambulance},
  {path:'/notifications',labelKey:'nav.notifications',icon:Bell},
];

const clinicalSupport:NavItem[]=[
  {path:'/transactions',labelKey:'nav.transactions',icon:FileText},
  {path:'/contact',labelKey:'nav.contact',icon:PhoneCall},
  {path:'/settings',labelKey:'nav.settings',icon:Settings},
];

function NavGroup({title,items,onNavigate}:{title:string;items:NavItem[];onNavigate:()=>void}){
  const loc=useLocation();
  const {t}=useTranslation();
  return <div className="sidebar-group">
    <span className="sidebar-group-title">{title}</span>
    {items.map(({path,labelKey,icon:Icon})=>{
      const active=loc.pathname===path||(path!=='/'&&loc.pathname.startsWith(path+'/'));
      return <Link key={path} to={path} className={`sidebar-link ${active?'active':''}`} onClick={onNavigate}>
        <Icon size={17}/><span>{t(labelKey)}</span>{labelKey==='nav.notifications'&&<i className="nav-live-dot"/>}
      </Link>;
    })}
  </div>;
}

export default function Shell({children}:{children:React.ReactNode}){
  const {user,guest,theme,toggleTheme,logout,enterGuest}=useApp();
  const {t}=useTranslation();
  const cart=useQuery({queryKey:['cart'],queryFn:api.cart,enabled:user?.role==='PATIENT',refetchInterval:30000});
  useEffect(()=>startMedicineAlertMonitor(),[user]);
  const [mobile,setMobile]=useState(false),[account,setAccount]=useState(false);
  const navg=useNavigate();
  const authenticated=!!user;
  const isPatient=user?.role==='PATIENT';
  const isCHW=user?.role==='HEALTH_WORKER';
  const workspace=isPatient?patientWorkspace:isCHW?chwWorkspace:clinicalWorkspace;
  const support=isPatient?patientSupport:clinicalSupport;
  const roleLabel=user?String(user.role).replaceAll('_',' '):'Guest';
  const initials=user?.full_name?.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()||'AR';
  const cartCount=cart.data?.items?.reduce((sum:any,item:any)=>sum+Number(item.quantity||0),0)||0;

  return <div className={`app-shell ${authenticated?'authenticated-shell':''}`}>
    {authenticated ? <>
      <aside className={`sidebar ${mobile?'mobile-open':''}`}>
        <div className="sidebar-brand">
          <Link to="/dashboard" onClick={()=>setMobile(false)}><Logo/></Link>
          <button className="sidebar-close" onClick={()=>setMobile(false)} aria-label="Close navigation"><X size={20}/></button>
        </div>

        <div className="sidebar-network"><span className="network-pulse"/><div><b>Care network</b><small>Connected & secure</small></div></div>

        <div className="sidebar-profile">
          <div className="profile-avatar">{initials}</div>
          <div className="profile-copy"><b>{user?.full_name}</b><span>{roleLabel}</span></div>
          <ChevronDown size={15}/>
        </div>

        <nav className="sidebar-nav">
          <NavGroup title="CARE WORKSPACE" items={workspace} onNavigate={()=>setMobile(false)}/>
          <NavGroup title="ACCOUNT & SUPPORT" items={support} onNavigate={()=>setMobile(false)}/>
        </nav>

        <div className="sidebar-bottom">
          <button className="sidebar-logout" onClick={logout}><LogOut size={17}/>{t('header.signOut')}</button>
          <span className="sidebar-version">Arovia • Care continuity</span>
        </div>
      </aside>

      {mobile&&<button className="sidebar-backdrop" onClick={()=>setMobile(false)} aria-label="Close navigation"/>}

      <div className="app-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-toggle" aria-label="Open navigation" onClick={()=>setMobile(true)}><Menu/></button>
            <div className="crumb"><span>Care workspace</span><b> / </b><strong>{isPatient?'Patient care':'Clinical operations'}</strong></div>
          </div>

          <div className="topbar-actions">
            <span className="top-network"><span className="network-pulse"/> Care network is connected</span>
            <LanguageSwitcher/>
            <Link className="top-icon" to="/notifications" aria-label="Notifications"><Bell size={18}/></Link>
            {isPatient&&<Link className="top-icon cart-top" to="/cart" aria-label="Medicine cart"><ShoppingCart size={18}/><i>{cartCount}</i></Link>}
            <button className="top-icon" aria-label="Toggle theme" onClick={toggleTheme}>{theme==='light'?<Moon size={18}/>:<Sun size={18}/>}</button>

            <div className="account-wrap">
              <button className={`top-profile ${account?'open':''}`} onClick={()=>setAccount(!account)} aria-expanded={account}>
                <span className="mini-avatar">{initials}</span><span>{user?.full_name?.split(' ')[0]}</span><ChevronDown size={14}/>
              </button>
              {account&&<div className="account-menu">
                <div className="account-menu-head">
                  <span className="account-avatar large"><HeartPulse size={18}/></span>
                  <div><b>{user?.full_name}</b><small>{roleLabel}</small></div>
                </div>
                <Link to="/dashboard" onClick={()=>setAccount(false)}><LayoutDashboard/> {t('nav.overview')}</Link>
                <Link to="/appointments" onClick={()=>setAccount(false)}><CalendarDays/> {t('nav.appointments')}</Link>
                {isPatient&&<Link to="/health-log" onClick={()=>setAccount(false)}><BookHeart/> {t('nav.healthLog')}</Link>}
                {!isPatient&&<Link to="/patients" onClick={()=>setAccount(false)}><Users/> {t('nav.patients')}</Link>}
                <Link to="/notifications" onClick={()=>setAccount(false)}><Bell/> {t('nav.notifications')}</Link>
                <Link to="/settings" onClick={()=>setAccount(false)}><Settings/> {t('nav.settings')}</Link>
                <div className="menu-divider"/>
                <button onClick={()=>{setAccount(false);logout()}}><LogOut/> {t('header.signOut')}</button>
              </div>}
            </div>
          </div>
        </header>

        {guest&&!user&&<div className="guest-bar"><span>Browsing as a guest</span><Link to="/login">Sign in</Link><span className="guest-sep">to unlock saved care features.</span></div>}
        <main>{children}</main>

        {/* Previous footer preserved intentionally. */}
        <footer>
          <div className="footer-left">
            <a href="https://www.linkedin.com" target="_blank" rel="noreferrer">LinkedIn</a>
            <a href="https://www.instagram.com" target="_blank" rel="noreferrer">Instagram</a>
            <Link to="/contact">Contact</Link>
          </div>
          <div className="footer-right">
            <span>© {new Date().getFullYear()} Arovia</span>
            <span>Public healthcare access • Continuity of care</span>
            <Logo/>
          </div>
        </footer>
      </div>
    </> : <>
      <header className="header public-header">
        <Link to="/" className="logo-link"><Logo/></Link>
        <nav className="nav">
          <Link to="/appointments">{t('nav.appointments')}</Link>
          <Link to="/nearby">{t('nav.nearby')}</Link>
          <Link to="/medicines">{t('nav.medicines')}</Link>
          <Link to="/reminders">{t('nav.reminders')}</Link>
          <Link to="/contact">{t('nav.contact')}</Link>
        </nav>
        <div className="header-actions">
          <LanguageSwitcher/>
          <Link className="top-public-login" to="/login"><LogIn size={16}/> {t('header.signIn')}</Link>
          <Link className="public-join" to="/register">{t('header.joinArovia')} <span aria-hidden="true">→</span></Link>
          <button className="icon-btn theme-btn" aria-label="Toggle theme" onClick={toggleTheme}>{theme==='light'?<Moon/>:<Sun/>}</button>
        </div>
      </header>
      {guest&&<div className="guest-bar"><span>Browsing as a guest</span><Link to="/login">Sign in</Link><span className="guest-sep">to unlock saved care features.</span></div>}
      <main>{children}</main>
      <footer>
        <div className="footer-left">
          <a href="https://www.linkedin.com" target="_blank" rel="noreferrer">LinkedIn</a>
          <a href="https://www.instagram.com" target="_blank" rel="noreferrer">Instagram</a>
          <Link to="/contact">Contact</Link>
        </div>
        <div className="footer-right">
          <span>© {new Date().getFullYear()} Arovia</span>
          <span>Public healthcare access • Continuity of care</span>
          <Logo/>
        </div>
      </footer>
    </>}
  </div>;
}
