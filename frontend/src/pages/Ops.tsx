import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Users, Activity, GitBranch, ChevronRight, Route, LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

type RecordItem = {
  id?: string | number;
  patient_id?: string;
  full_name?: string;
  name?: string;
  reason?: string;
  diagnosis_summary?: string;
  status?: string;
  facility_type?: string;
  priority?: string;
  order_type?: string;
};

type OpsResponse = {
  items: RecordItem[];
  total?: number;
};

type OpsConfig = {
  title: string;
  desc: string;
  icon: LucideIcon;
  path: () => Promise<OpsResponse>;
};

const cfg: Record<string, OpsConfig> = {
  patients: {
    title: 'Patients',
    desc: 'Search and manage connected patient records.',
    icon: Users,
    path: async () => (await api.patients()) as OpsResponse,
  },

  triage: {
    title: 'Triage',
    desc: 'Review triage assessments and priority signals.',
    icon: Activity,
    path: async () => (await api.triage()) as OpsResponse,
  },

  referrals: {
    title: 'Referrals',
    desc: 'Track facility-to-facility referral workflows.',
    icon: GitBranch,
    path: async () => (await api.referrals()) as OpsResponse,
  },
};

export default function Ops({ kind }: { kind: keyof typeof cfg }) {
  const config = cfg[kind];

  const [search, setSearch] = useState('');

  const query = useQuery<OpsResponse>({
    queryKey: ['ops', kind],
    queryFn: config.path,
  });

  const records = query.data?.items ?? [];

  const filteredRecords = records.filter((item) =>
    JSON.stringify(item)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const Icon = config.icon;

  return (
    <div className="page">
      <div className="page-hero">
        <span className="section-kicker">CARE OPERATIONS</span>

        <h1>{config.title}</h1>

        <p>{config.desc}</p>
      </div>

      <div className="ops-toolbar">
        <div className="ops-search">
          <Search size={18} />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Search ${config.title.toLowerCase()}...`}
          />
        </div>

        <span>
          {query.isLoading
            ? 'Loading...'
            : `${query.data?.total ?? filteredRecords.length} records`}
        </span>
      </div>

      <div className="ops-list">
        {query.isLoading &&
          [1, 2, 3, 4].map((item) => (
            <div className="ops-skeleton" key={item} />
          ))}

        {!query.isLoading && filteredRecords.length > 0 &&
          filteredRecords.map((item, index) => {
            const pathwayPatientId = kind === 'patients' ? item.id : kind === 'referrals' ? item.patient_id : undefined;
            return (
              <div className="ops-row" key={item.id ?? index}>
                <div className="row-icon">
                  <Icon size={20} />
                </div>

                <div>
                  <b>
                    {item.full_name ||
                      item.name ||
                      item.reason ||
                      item.diagnosis_summary ||
                      item.status ||
                      'Record'}
                  </b>

                  <span>
                    {item.status ||
                      item.facility_type ||
                      item.priority ||
                      item.order_type ||
                      'Connected Arovia record'}
                  </span>
                </div>

                {pathwayPatientId ? (
                  <Link to={`/care-pathway/${pathwayPatientId}`} className="row-actions" title="View care pathway">
                    <button type="button"><Route size={16} /></button>
                  </Link>
                ) : (
                  <ChevronRight size={18} />
                )}
              </div>
            );
          })}

        {!query.isLoading && filteredRecords.length === 0 && (
          <div className="empty large">
            <Icon size={32} />

            <h3>No records found</h3>

            <p>
              The backend returned no matching records for this view.
            </p>
          </div>
        )}

        {query.isError && (
          <div className="empty large">
            <h3>Unable to load records</h3>

            <p>
              Please check that the backend API is running.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}