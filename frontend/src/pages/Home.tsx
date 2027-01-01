import {
  ArrowRight,
  CalendarDays,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Video,
  Activity,
  Clock3,
  HeartPulse,
  Pill,
  type LucideIcon,
} from 'lucide-react';

import { Link } from 'react-router-dom';

const services: Array<[string, string, string, LucideIcon]> = [
  [
    '/appointments',
    'Appointments',
    'Book a doctor\'s appointment at a connected facility.',
    CalendarDays,
  ],
  [
    '/nearby',
    'Nearby care',
    'Find Arovia-connected centres and pharmacies.',
    MapPin,
  ],
  [
    '/reminders',
    'Medicine reminders',
    'Keep every dose visible and on time.',
    Clock3,
  ],
  [
    '/medicines',
    'Order medicines',
    'Browse availability and build your cart.',
    Activity,
  ],
  [
    '/health-log',
    'Health Log Book',
    'Your care journey, organized chronologically.',
    ShieldCheck,
  ],
  [
    '/dashboard',
    'Care dashboard',
    'Role-aware tools for patients and care teams.',
    Stethoscope,
  ],
];

export default function Home() {
  return (
    <div>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="pulse" /> PUBLIC HEALTHCARE • RURAL ACCESS
          </span>

          <h1>
            Continuity of care,
            <br />
            <em>wherever you are.</em>
          </h1>

          <p>
            Arovia connects patients, frontline workers, specialists and
            facilities so care can move with the person — from sub-centre to
            district hospital.
          </p>

          <div className="hero-actions">
            <Link className="primary-btn" to="/appointments">
              Book an appointment <ArrowRight size={18} />
            </Link>

            <Link className="secondary-btn" to="/nearby">
              Find nearby care
            </Link>
          </div>

          <div className="trust-row">
            <span>
              <ShieldCheck /> Secure access
            </span>

            <span>
              <Activity /> Connected records
            </span>

            <span>
              <Video /> Teleconsultation ready
            </span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="orbit o1" />
          <div className="orbit o2" />

          <div className="health-card">
            <div className="card-top">
              <span className="status-dot" /> AROVIA CARE
            </div>

            <div className="card-visual">
              <div className="card-heart"><Activity size={72} /></div>
              <div className="record-stack">
                <div className="record-row"><span className="record-icon"><HeartPulse size={16} /></span><span><b>Care record</b><small>Updated today</small></span><strong>98%</strong></div>
                <div className="record-row"><span className="record-icon"><CalendarDays size={16} /></span><span><b>Next appointment</b><small>Specialist consultation</small></span><strong>10:30</strong></div>
                <div className="record-row"><span className="record-icon"><Pill size={16} /></span><span><b>Medicine plan</b><small>All doses on track</small></span><strong>✓</strong></div>
              </div>
            </div>

            <div className="card-stats">
              <div>
                <small>CARE NETWORK</small>
                <strong>Connected</strong>
              </div>

              <div>
                <small>ACCESS</small>
                <strong>24 / 7</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="video-section">
        <div className="section-kicker">SEE IT IN ACTION</div>

        <div className="video-frame">
          <div className="video-scene">
            <div className="scene-topbar"><span className="scene-dot" /><span>AROVIA CARE • LIVE WALKTHROUGH</span><span className="scene-time">02:18</span></div>
            <div className="scene-grid">
              <div className="scene-sidebar"><span className="scene-logo">A</span><i></i><i></i><i></i><i></i></div>
              <div className="scene-main">
                <div className="scene-heading"><div><small>CARE DASHBOARD</small><h3>Today's care journey</h3></div><span className="scene-live">● Connected</span></div>
                <div className="scene-cards"><div><small>APPOINTMENT</small><b>Dr. General Medicine</b><span>10:30 AM • Confirmed</span></div><div><small>HEALTH RECORD</small><b>Vitals updated</b><span>BP • Pulse • Oxygen</span></div><div><small>MEDICINES</small><b>3 doses today</b><span>All on schedule</span></div></div>
                <div className="scene-chart"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
              </div>
            </div>
            <div className="video-overlay">
              <button className="play" type="button" aria-label="Demo walkthrough preview"><Video size={22} /></button>
              <div><h2>One care journey. One connected system.</h2><p>Arovia brings appointments, records, medicines and care teams together.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">WHAT AROVIA DOES</span>

            <h2>
              Healthcare should feel <em>closer.</em>
            </h2>
          </div>

          <p>
            Designed for real public-health workflows, low-connectivity
            environments and people who should not need to understand the
            system to use it.
          </p>
        </div>

        <div className="service-grid">
          {services.map(([p, t, d, Icon]) => (
            <Link
              className="service-card"
              to={p}
              key={p}
            >
              <div className="service-icon">
                <Icon />
              </div>

              <div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>

              <ArrowRight className="service-arrow" />
            </Link>
          ))}
        </div>
      </section>

      <section className="impact">
        <div>
          <span className="section-kicker">BUILT AROUND THE PROBLEM</span>

          <h2>
            Less travel. Less waiting. <em>More continuity.</em>
          </h2>

          <p>
            Arovia brings appointments, triage, referrals, diagnostics,
            records, follow-ups and care-team coordination into one connected
            experience.
          </p>
        </div>

        <div className="impact-pills">
          <span>Digital triage</span>
          <span>Referral tracking</span>
          <span>Clinical timeline</span>
          <span>Low-connectivity sync</span>
          <span>Multilingual UX</span>
          <span>Teleconsultation</span>
        </div>
      </section>
    </div>
  );
}