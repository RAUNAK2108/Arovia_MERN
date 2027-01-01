import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Users, Stethoscope, Building2, Pill, Sun, Moon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import Logo from '../components/Logo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import '../auth-v2.css';

const benefits = [
  [Users, 'Patients', 'Better access'],
  [Stethoscope, 'Doctors', 'Stronger care'],
  [Building2, 'Facilities', 'Connected network'],
  [Pill, 'Medicines', 'On time, always'],
] as const;

export function Login() {
  const { login } = useApp();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const nav = useNavigate();
  const [sp] = useSearchParams();

  return (
    <AuthLayout mode="login" title={t('auth.welcomeBack')} subtitle={t('auth.signInSubtitle')}>
      <form onSubmit={async e => {
        e.preventDefault(); setErr('');
        try { await login(email, password); nav(sp.get('next') || '/dashboard'); }
        catch (e) { setErr(e instanceof Error ? e.message : 'Unable to sign in'); }
      }}>
        <Field label={t('auth.email')} value={email} onChange={setEmail} type="email" placeholder="you@example.com" />
        <div className="field">
          <label>{t('auth.password')}</label>
          <div className="input-wrap">
            <input value={password} onChange={e => setPassword(e.target.value)} type={show ? 'text' : 'password'} required placeholder="Enter your password" />
            <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
        <div className="auth-options">
          <label className="remember"><input type="checkbox" defaultChecked /> <span>Remember me</span></label>
          <span>Secure access</span>
        </div>
        {err && <div className="form-error">{err}</div>}
        <button className="primary-btn wide auth-submit">{t('header.signIn')} <ArrowRight size={18} /></button>
      </form>
      <div className="auth-divider"><span>Secure Arovia access</span></div>
      <div className="auth-secure-row"><ShieldCheck size={17} /><span>Your care data stays within your secure Arovia session.</span></div>
      <p className="auth-switch">{t('auth.newToArovia')} <Link to="/register">Create an account</Link></p>
    </AuthLayout>
  );
}

export function Register() {
  const { register } = useApp();
  const { t } = useTranslation();
  const nav = useNavigate();
  const [d, setD] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');

  return (
    <AuthLayout mode="register" title={t('auth.createAccountTitle')} subtitle={t('auth.createAccountSubtitle')}>
      <form onSubmit={async e => {
        e.preventDefault(); setErr('');
        try { await register(d); nav('/dashboard'); }
        catch (e) { setErr(e instanceof Error ? e.message : 'Unable to create account'); }
      }}>
        <Field label={t('auth.fullName')} value={d.full_name} onChange={v => setD({ ...d, full_name: v })} placeholder="Your full name" />
        <Field label={t('auth.email')} value={d.email} onChange={v => setD({ ...d, email: v })} type="email" placeholder="you@example.com" />
        <Field label={t('auth.phone')} value={d.phone} onChange={v => setD({ ...d, phone: v })} placeholder="10-digit mobile number" />
        <Field label={t('auth.password')} value={d.password} onChange={v => setD({ ...d, password: v })} type="password" placeholder="At least 8 characters" />
        {err && <div className="form-error">{err}</div>}
        <button className="primary-btn wide auth-submit">{t('header.createAccount')} <ArrowRight size={18} /></button>
      </form>
      <div className="auth-divider"><span>Secure Arovia access</span></div>
      <div className="auth-secure-row"><ShieldCheck size={17} /><span>Built for patients. Doctors and healthcare workers are added by your facility admin — <Link to="/contact">contact us</Link> to get set up.</span></div>
      <p className="auth-switch">{t('auth.alreadyHaveAccount')} <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    const root = document.documentElement;
    return root.classList.contains('dark') || document.body.classList.contains('dark') || document.body.classList.contains('dark-mode') || root.dataset.theme === 'dark';
  });

  const toggle = () => {
    const next = !dark;
    const root = document.documentElement;
    const body = document.body;
    root.classList.toggle('dark', next);
    body.classList.toggle('dark', next);
    body.classList.toggle('dark-mode', next);
    root.dataset.theme = next ? 'dark' : 'light';
    localStorage.setItem('arovia.theme', next ? 'dark' : 'light');
    setDark(next);
  };

  return (
    <button className="arovia-auth-v2-theme-toggle" type="button" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light mode' : 'Dark mode'}>
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder = '' }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return <div className="field"><label>{label}</label><input required value={value} onChange={e => onChange(e.target.value)} type={type} placeholder={placeholder} /></div>;
}

function AuthLayout({ mode, title, subtitle, children }: { mode: 'login' | 'register'; title: string; subtitle: string; children: ReactNode }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousMargin = document.body.style.margin;
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.margin = previousMargin;
    };
  }, []);

  const screen = (
    <div className="arovia-auth-v2" data-auth-screen="true">
      <header className="arovia-auth-v2-global-nav">
        <Link className="arovia-auth-v2-global-brand" to="/" aria-label="Arovia home"><Logo /></Link>
        <nav aria-label="Arovia navigation">
          <Link to="/">Home</Link>
          <LanguageSwitcher />
          <ThemeToggle />
          <Link className="arovia-auth-v2-global-cta" to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create account' : 'Sign in'}</Link>
        </nav>
      </header>

      <main className="arovia-auth-v2-main">
        <section className="arovia-auth-v2-brand">
          <div className="arovia-auth-v2-brand-inner">
            <span className="arovia-auth-v2-kicker">WELCOME {mode === 'login' ? 'BACK' : 'TO AROVIA'}</span>
            <h1>Continuity of care,<br /><em>wherever you are.</em></h1>
            <p>Access your appointments, medicines, reminders and care team — all in one secure place.</p>
            <div className="arovia-auth-v2-benefits">
              {benefits.map(([Icon, name, text]) => <div className="arovia-auth-v2-benefit" key={name}><Icon size={25} strokeWidth={1.8} /><span><b>{name}</b><small>{text}</small></span></div>)}
            </div>
          </div>
        </section>

        <section className="arovia-auth-v2-form">
          <div className="arovia-auth-v2-card">
            <div className="arovia-auth-v2-tabs"><Link className={mode === 'login' ? 'active' : ''} to="/login">Sign In</Link><Link className={mode === 'register' ? 'active' : ''} to="/register">Create Account</Link></div>
            <div className="arovia-auth-v2-heading"><span>AROVIA CARE</span><h2>{title}</h2><p>{subtitle}</p></div>
            {children}
          </div>
        </section>
      </main>

      <footer className="arovia-auth-v2-global-footer">
        <span>© 2026 Arovia</span>
        <span className="arovia-auth-v2-footer-sep">•</span>
        <Link to="/contact">Contact care support</Link>
        <span className="arovia-auth-v2-footer-note">Secure connected healthcare</span>
      </footer>
    </div>
  );

  return createPortal(screen, document.body);
}
