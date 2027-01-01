import { useQuery } from '@tanstack/react-query';
import { Radar, AlertTriangle, MapPinOff } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

type GapAxis = { status: string; detail: string };
type VillageGap = {
  village_or_ward: string;
  facility_name: string;
  district: string | null;
  patient_count: number;
  doctor_access: GapAxis;
  diagnostic_access: GapAxis;
  medicine_access: GapAxis;
  referral_responsiveness: GapAxis;
  follow_up_continuity: GapAxis;
  overall_status: string;
  issues: string[];
};
type GapMapResponse = {
  villages: VillageGap[];
  summary: { good_count: number; limited_count: number; gap_count: number; total_villages: number };
};

const AXIS_LABELS: [keyof VillageGap, string][] = [
  ['doctor_access', 'Doctor access'],
  ['diagnostic_access', 'Diagnostics'],
  ['medicine_access', 'Medicine stock'],
  ['referral_responsiveness', 'Referral response'],
  ['follow_up_continuity', 'Follow-up continuity'],
];

export default function GapMap() {
  const { user } = useApp();
  const query = useQuery<GapMapResponse>({ queryKey: ['gap-map'], queryFn: api.gapMap });

  if (user?.role === 'PATIENT') {
    return (
      <div className="page center">
        <div className="locked-card">
          <Radar />
          <span className="section-kicker">HEALTHCARE GAP MAP</span>
          <h1>Staff-only view</h1>
          <p>The Healthcare Availability Gap Map is a facility/system-level accountability tool for clinical and administrative staff, not a patient-facing screen.</p>
        </div>
      </div>
    );
  }

  const summary = query.data?.summary;
  const villages = query.data?.villages ?? [];

  return (
    <div className="page">
      <div className="page-hero">
        <span className="section-kicker">HEALTHCARE GAP MAP</span>
        <h1>Where access is actually missing</h1>
        <p className="lead">
          Combines doctor staffing, diagnostic turnaround, medicine stock, referral responsiveness and follow-up
          continuity for every village your facility serves — so the system flags exactly where access is limited,
          not just where a facility happens to exist.
        </p>
      </div>

      {query.isLoading && (
        <div className="skeleton-list">
          {[1, 2, 3].map((i) => <i key={i} />)}
        </div>
      )}

      {query.isError && (
        <div className="empty large">
          <AlertTriangle size={32} />
          <h3>Unable to load the gap map</h3>
          <p>Please check that the backend API is running.</p>
        </div>
      )}

      {!query.isLoading && !query.isError && (
        <>
          <div className="gap-summary">
            <div className="gap-stat good"><span>Good access</span><strong>{summary?.good_count ?? 0}</strong></div>
            <div className="gap-stat limited"><span>Limited</span><strong>{summary?.limited_count ?? 0}</strong></div>
            <div className="gap-stat gap"><span>Gap</span><strong>{summary?.gap_count ?? 0}</strong></div>
            <div className="gap-stat"><span>Villages tracked</span><strong>{summary?.total_villages ?? 0}</strong></div>
          </div>

          <div className="gap-legend">
            <span><i className="status-dot-sm good" /> Good — no significant barrier detected</span>
            <span><i className="status-dot-sm limited" /> Limited — one or more strained resources</span>
            <span><i className="status-dot-sm gap" /> Gap — an access barrier needs attention</span>
          </div>

          {villages.length === 0 ? (
            <div className="empty large">
              <MapPinOff size={32} />
              <h3>No village data yet</h3>
              <p>Patients need a recorded village/ward for the gap map to group them. Register patients with that field set to populate this view.</p>
            </div>
          ) : (
            <div className="gap-grid">
              {villages.map((v) => (
                <div key={`${v.facility_name}-${v.village_or_ward}`} className={`gap-card ${v.overall_status.toLowerCase()}`}>
                  <div className="gap-card-head">
                    <div>
                      <h3>{v.village_or_ward}</h3>
                      <small>{v.facility_name}{v.district ? ` • ${v.district}` : ''} • {v.patient_count} patient{v.patient_count === 1 ? '' : 's'}</small>
                    </div>
                    <span className={`status-badge ${v.overall_status.toLowerCase()}`}>{v.overall_status}</span>
                  </div>

                  <div className="gap-axes">
                    {AXIS_LABELS.map(([key, label]) => {
                      const axis = v[key] as unknown as GapAxis;
                      return (
                        <div className="gap-axis" key={key as string}>
                          <span className={`status-dot-sm ${axis.status.toLowerCase()}`} style={{ marginTop: 4 }} />
                          <div>
                            <b>{label}</b>
                            <span>{axis.detail}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {v.issues.length > 0 && (
                    <ul className="gap-issues">
                      {v.issues.map((issue, i) => (
                        <li key={i}><AlertTriangle size={13} />{issue}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
