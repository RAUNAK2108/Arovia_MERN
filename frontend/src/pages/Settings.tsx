import {useState} from 'react';
import {Bell,Globe2,LogOut,Moon,ShieldCheck,Sun,UserRound} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {useApp} from '../context/AppContext';
import {SUPPORTED_LANGUAGES} from '../i18n';

export default function Settings(){
  const {user,theme,toggleTheme,logout}=useApp();
  const {t,i18n}=useTranslation();
  const [alerts,setAlerts]=useState(localStorage.getItem('arovia.alerts.enabled')==='1');
  const toggleAlerts=()=>{const next=!alerts;setAlerts(next);localStorage.setItem('arovia.alerts.enabled',next?'1':'0');};
  return <div className="page"><div className="page-hero"><span className="section-kicker">ACCOUNT & PREFERENCES</span><h1>Settings</h1><p>Manage your Arovia preferences on this device. Clinical data remains protected by your account permissions.</p></div>
    <div className="settings-grid">
      <section className="panel settings-card"><div className="settings-icon"><UserRound/></div><div><h2>Account</h2><p className="muted">{user?.full_name}</p><p className="muted">{user?.email}</p><span className="soft-badge">{String(user?.role||'USER').replace('_',' ')}</span></div></section>
      <section className="panel settings-card"><div className="settings-icon"><Globe2/></div><div className="settings-grow"><h2>{t('settings.languageTitle')}</h2><p className="muted">{t('settings.languageDescription')}</p><select value={i18n.language} onChange={e=>i18n.changeLanguage(e.target.value)}>{SUPPORTED_LANGUAGES.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}</select></div></section>
      <section className="panel settings-card"><div className="settings-icon">{theme==='light'?<Sun/>:<Moon/>}</div><div className="settings-grow"><h2>Appearance</h2><p className="muted">Switch between Arovia's light and dark themes.</p><button className="secondary-btn" onClick={toggleTheme}>{theme==='light'?'Use dark theme':'Use light theme'}</button></div></section>
      <section className="panel settings-card"><div className="settings-icon"><Bell/></div><div className="settings-grow"><h2>Medicine alerts</h2><p className="muted">Browser alarms are enabled on this device: <b>{alerts?'Yes':'No'}</b>.</p><button className="secondary-btn" onClick={toggleAlerts}>{alerts?'Disable browser alerts':'Enable browser alerts'}</button></div></section>
      <section className="panel settings-card"><div className="settings-icon"><ShieldCheck/></div><div><h2>Privacy & safety</h2><p className="muted">Arovia only displays records available to your authenticated role. Demo records are clearly seeded for presentation accounts.</p></div></section>
    </div>
    <section className="panel danger-card"><button className="secondary-btn" onClick={()=>logout()}><LogOut size={16}/> Sign out</button></section>
  </div>
}
