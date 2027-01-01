import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import {
  Stethoscope, Users, GitBranch, CalendarClock, Home as HomeIcon,
  AlertTriangle, Pill, Plus, Check,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

type CHWDashboard = {
  chw_name: string;
  coverage_area: string | null;
  facility_name: string;
  registered_patients: { patient_id: string; full_name: string; village_or_ward: string | null; phone: string | null }[];
  total_registered_patients: number;
  pending_referrals: { referral_id: string; patient_name: string; referred_to_facility: string; urgency: string; status: string }[];
  follow_ups_due: { followup_id: string; patient_name: string; reason: string; due_date: string; is_overdue: boolean }[];
  home_visits_due: { home_visit_id: string; patient_name: string; reason: string; scheduled_for: string; is_overdue: boolean }[];
  high_priority_cases: { patient_name: string; village_or_ward: string | null; source: string; priority: string; detail: string }[];
  medicine_diagnostic_issues: { patient_name: string; kind: string; detail: string }[];
};

export default function CHWDashboard() {
  const { user } = useApp();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ patient_id: '', reason: '', scheduled_for: '' });

  const query = useQuery<CHWDashboard>({ queryKey: ['chw-dashboard'], queryFn: api.chwDashboard });

  const createVisit = useMutation({
    mutationFn: () => api.createHomeVisit({
      patient_id: form.patient_id,
      reason: form.reason,
      scheduled_for: new Date(form.scheduled_for).toISOString(),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chw-dashboard'] });
      setForm({ patient_id: '', reason: '', scheduled_for: '' });
      setShowForm(false);
    },
  });

  const completeVisit = useMutation({
    mutationFn: (id: string) => api.updateHomeVisit(id, { status: 'COMPLETED' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chw-dashboard'] }),
  });

  if (user?.role !== 'HEALTH_WORKER') {
    return (
      <div className="page center">
        <div className="locked-card">
          <Stethoscope />
          <span className="section-kicker">CHW MODE</span>
          <h1>Community health worker accounts only</h1>
          <p>CHW Mode is scoped to accounts with the health worker role, so patient outreach data stays with the right care team.</p>
        </div>
      </div>
    );
  }

  const d = query.data;

  return (
    <div className="page">
      <div className="page-hero">
        <span className="section-kicker">CHW MODE</span>
        <h1>{d ? `Hello, ${d.chw_name.split(' ')[0]}` : 'CHW Dashboard'}</h1>
        <p className="lead">Track your patients' healthcare journey, follow up on pending cases, and plan home visits — all in one place.</p>
        {d && (
          <div className="chw-hero-stats">
            <span><Stethoscope size={14} /> {d.facility_name}</span>
            {d.coverage_area && <span><Users size={14} /> {d.coverage_area}</span>}
            <span><Users size={14} /> {d.total_registered_patients} registered patients</span>
          </div>
        )}
      </div>

      {query.isLoading && <div className="skeleton-list"><i /><i /><i /></div>}
      {query.isError && <div className="empty large"><h3>Unable to load your dashboard</h3><p>Please check that the backend API is running.</p></div>}

      {d && (
        <>
          <div className="metric-grid">
            <div className="metric">
              <div className="metric-icon"><GitBranch size={20} /></div>
              <span>Pending referrals</span>
              <strong>{d.pending_referrals.length}</strong>
            </div>
            <div className="metric">
              <div className="metric-icon"><CalendarClock size={20} /></div>
              <span>Follow-ups due</span>
              <strong>{d.follow_ups_due.length}</strong>
            </div>
            <div className="metric">
              <div className="metric-icon"><HomeIcon size={20} /></div>
              <span>Home visits due</span>
              <strong>{d.home_visits_due.length}</strong>
            </div>
            <div className="metric">
              <div className="metric-icon"><AlertTriangle size={20} /></div>
              <span>High-priority cases</span>
              <strong>{d.high_priority_cases.length}</strong>
            </div>
          </div>

          <div className="chw-grid">
            <div className="panel">
              <div className="panel-head">
                <h2><GitBranch size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Pending referrals</h2>
              </div>
              {d.pending_referrals.length === 0 ? <div className="chw-panel-empty">No referrals awaiting a response.</div> : (
                <div className="mini-list">
                  {d.pending_referrals.map((r) => (
                    <div className="list-row" key={r.referral_id}>
                      <div className="row-icon"><GitBranch size={16} /></div>
                      <div><b>{r.patient_name}</b><span>To {r.referred_to_facility} • {r.urgency.toLowerCase()}</span></div>
                      <span className={`status-badge ${r.status.toLowerCase()}`}>{r.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2><AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />High-priority cases</h2>
              </div>
              {d.high_priority_cases.length === 0 ? <div className="chw-panel-empty">No high-priority cases flagged right now.</div> : (
                <div className="mini-list">
                  {d.high_priority_cases.map((c, i) => (
                    <div className="list-row" key={i}>
                      <div className="row-icon"><AlertTriangle size={16} /></div>
                      <div><b>{c.patient_name}</b><span>{c.village_or_ward || 'No village recorded'} • {c.detail}</span></div>
                      <span className="status-badge gap">{c.priority}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2><CalendarClock size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Follow-ups due</h2>
              </div>
              {d.follow_ups_due.length === 0 ? <div className="chw-panel-empty">No follow-ups due in the next 7 days.</div> : (
                <div className="mini-list">
                  {d.follow_ups_due.map((f) => (
                    <div className="list-row" key={f.followup_id}>
                      <div className="row-icon"><CalendarClock size={16} /></div>
                      <div><b>{f.patient_name}</b><span>{f.reason}</span></div>
                      <span className={`status-badge ${f.is_overdue ? 'overdue' : 'pending'}`}>{f.is_overdue ? 'Overdue' : 'Due soon'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2><Pill size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Medicine & diagnostic issues</h2>
              </div>
              {d.medicine_diagnostic_issues.length === 0 ? <div className="chw-panel-empty">Nothing stuck right now.</div> : (
                <div className="mini-list">
                  {d.medicine_diagnostic_issues.map((m, i) => (
                    <div className="list-row" key={i}>
                      <div className="row-icon"><Pill size={16} /></div>
                      <div><b>{m.patient_name}</b><span>{m.detail}</span></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2><HomeIcon size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Home visits</h2>
              <button className="secondary-btn small" onClick={() => setShowForm((s) => !s)}>
                <Plus size={15} /> Log a visit
              </button>
            </div>

            {d.home_visits_due.length === 0 ? <div className="chw-panel-empty">No home visits planned in the next 3 days.</div> : (
              <div className="mini-list">
                {d.home_visits_due.map((v) => (
                  <div className="list-row" key={v.home_visit_id}>
                    <div className="row-icon"><HomeIcon size={16} /></div>
                    <div><b>{v.patient_name}</b><span>{v.reason} • {new Date(v.scheduled_for).toLocaleString()}</span></div>
                    <div className="row-actions">
                      <span className={`status-badge ${v.is_overdue ? 'overdue' : 'planned'}`}>{v.is_overdue ? 'Overdue' : 'Planned'}</span>
                      <button onClick={() => completeVisit.mutate(v.home_visit_id)} aria-label="Mark visit completed"><Check size={16} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showForm && (
              <form
                className="visit-form"
                onSubmit={(e) => { e.preventDefault(); createVisit.mutate(); }}
              >
                <div className="field">
                  <label>Patient</label>
                  <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                    <option value="">Select a registered patient…</option>
                    {d.registered_patients.map((p) => (
                      <option key={p.patient_id} value={p.patient_id}>{p.full_name}{p.village_or_ward ? ` — ${p.village_or_ward}` : ''}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Reason</label>
                  <input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Follow-up on chronic condition" />
                </div>
                <div className="field">
                  <label>Scheduled for</label>
                  <input required type="datetime-local" value={form.scheduled_for} onChange={(e) => setForm({ ...form, scheduled_for: e.target.value })} />
                </div>
                <button className="primary-btn" type="submit" disabled={createVisit.isPending}>
                  {createVisit.isPending ? 'Saving…' : 'Save home visit'}
                </button>
                {createVisit.isError && <div className="form-error">Could not save this visit. Please check the details and try again.</div>}
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
