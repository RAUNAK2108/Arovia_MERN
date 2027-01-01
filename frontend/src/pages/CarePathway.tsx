import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Route, CheckCircle2, Clock, XCircle, Circle, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

type PathwayStep = {
  key: string;
  label: string;
  status: 'completed' | 'pending' | 'not_started' | 'cancelled';
  detail: string | null;
  facility_name: string | null;
  occurred_at: string | null;
};
type PathwayChain = { referral_id: string | null; title: string; steps: PathwayStep[] };
type PathwayResponse = { patient_name: string; chains: PathwayChain[] };

const STEP_ICON: Record<string, any> = {
  completed: CheckCircle2,
  pending: Clock,
  cancelled: XCircle,
  not_started: Circle,
};

export default function CarePathway() {
  const { patientId } = useParams<{ patientId: string }>();
  const [activeChain, setActiveChain] = useState(0);
  const query = useQuery<PathwayResponse>({
    queryKey: ['care-pathway', patientId],
    queryFn: () => api.carePathway(patientId as string),
    enabled: !!patientId,
  });

  const chains = query.data?.chains ?? [];
  const chain = chains[activeChain];

  return (
    <div className="page">
      <Link to="/patients" className="back-link"><ArrowLeft size={16} /> Back to patients</Link>

      <div className="page-hero">
        <span className="section-kicker">INTEROPERABILITY</span>
        <h1>{query.data ? `${query.data.patient_name}'s care pathway` : 'Care pathway'}</h1>
        <p className="lead">
          A single view of the patient's journey across facilities — PHC visit, referral, receiving facility,
          specialist consultation, required test, treatment and follow-up — reconstructed from records that already
          exist elsewhere in Arovia, so staff don't have to re-collect information a patient already gave.
        </p>
      </div>

      {query.isLoading && <div className="skeleton-list"><i /><i /></div>}

      {query.isError && (
        <div className="empty large">
          <h3>Unable to load this patient's care pathway</h3>
          <p>Check that the patient ID is correct and that you have access to their record.</p>
        </div>
      )}

      {!query.isLoading && !query.isError && chains.length === 0 && (
        <div className="empty large">
          <Route size={32} />
          <h3>No care history yet</h3>
          <p>This patient has no recorded visits, referrals or diagnostics yet.</p>
        </div>
      )}

      {chains.length > 1 && (
        <div className="pathway-picker">
          {chains.map((c, i) => (
            <button key={c.referral_id ?? i} className={i === activeChain ? 'active' : ''} onClick={() => setActiveChain(i)}>
              {c.title}
            </button>
          ))}
        </div>
      )}

      {chain && (
        <div className="pathway-chain">
          <div className="pathway-chain-title"><Route size={16} /> {chain.title}</div>
          <div className="pathway-steps">
            {chain.steps.map((step) => {
              const Icon = STEP_ICON[step.status] ?? Circle;
              return (
                <div key={step.key} className={`pathway-step ${step.status}`}>
                  <div className="pathway-node"><Icon size={18} /></div>
                  <b>{step.label}</b>
                  {step.facility_name && <em>{step.facility_name}</em>}
                  <small>{step.detail || (step.status === 'not_started' ? 'Not started yet' : '—')}</small>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
