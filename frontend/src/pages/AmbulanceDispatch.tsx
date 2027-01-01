import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ambulance, AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

const statuses = ['REQUESTED', 'ACKNOWLEDGED', 'EN_ROUTE', 'ARRIVED', 'COMPLETED', 'CANCELLED'];
export default function AmbulanceDispatchPage() {
  const { user } = useApp();
  const qc = useQueryClient();
  const isPatient = user?.role === 'PATIENT';
  const canUpdate = ['ADMIN', 'FACILITY_ADMIN', 'DOCTOR', 'HEALTH_WORKER'].includes(user?.role || '');
  const [patientId, setPatientId] = useState('');
  const [reason, setReason] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [callbackPhone, setCallbackPhone] = useState('');
  const [priority, setPriority] = useState('URGENT');
  const list = useQuery({ queryKey: ['ambulance-dispatches'], queryFn: api.ambulanceDispatches });
  const create = useMutation({
    mutationFn: () => api.createAmbulanceDispatch({ ...(patientId.trim() ? { patient_id: patientId.trim() } : {}), reason: reason.trim(), pickup_address: pickupAddress.trim(), ...(callbackPhone.trim() ? { callback_phone: callbackPhone.trim() } : {}), priority }),
    onSuccess: () => { setReason(''); setPickupAddress(''); setCallbackPhone(''); setPatientId(''); qc.invalidateQueries({ queryKey: ['ambulance-dispatches'] }); },
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.updateAmbulanceDispatch(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ambulance-dispatches'] }),
  });
  const items = list.data?.items || [];

  return <div className="page">
    <div className="page-hero"><span className="section-kicker">EMERGENCY COORDINATION</span><h1>Ambulance dispatch</h1><p>Create and track an internal transport-coordination record for the care team.</p></div>
    <div className="panel" style={{ marginBottom: 20 }}>
      <div className="panel-head"><h2><Ambulance size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />New request</h2></div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: 12, borderRadius: 12, background: '#fff4e5', color: '#7a3e00', marginBottom: 16 }}><AlertTriangle size={20}/><p style={{ margin: 0 }}>This records a request inside Arovia only. It does <b>not</b> contact an ambulance operator. For a real emergency in India, call 108 or 112 directly now.</p></div>
      <form onSubmit={e => { e.preventDefault(); create.mutate(); }} style={{ display: 'grid', gap: 12 }}>
        {!isPatient && <label>Patient record ID<input value={patientId} onChange={e => setPatientId(e.target.value)} placeholder="Paste patient ID from Patients" required /></label>}
        <label>Reason / situation<textarea value={reason} onChange={e => setReason(e.target.value)} minLength={3} maxLength={1000} required placeholder="Describe the transport need (demo records must be labelled)" /></label>
        <label>Pickup address<input value={pickupAddress} onChange={e => setPickupAddress(e.target.value)} minLength={3} maxLength={500} required placeholder="Village, landmark, facility or full address" /></label>
        <label>Callback phone<input value={callbackPhone} onChange={e => setCallbackPhone(e.target.value)} maxLength={32} placeholder="Optional phone number" /></label>
        <label>Priority<select value={priority} onChange={e => setPriority(e.target.value)}><option value="ROUTINE">Routine</option><option value="URGENT">Urgent</option><option value="EMERGENCY">Emergency</option></select></label>
        <button className="primary-btn" type="submit" disabled={create.isPending}>{create.isPending ? 'Saving…' : 'Create coordination record'}</button>
        {create.isError && <p role="alert">{create.error instanceof Error ? create.error.message : 'Could not create request.'}</p>}
        {create.isSuccess && <p>Coordination record saved.</p>}
      </form>
    </div>
    <div className="panel">
      <div className="panel-head"><h2>Dispatch tracking</h2><button className="icon-btn" onClick={() => list.refetch()} title="Refresh"><RefreshCw size={16}/></button></div>
      {list.isLoading ? <p>Loading dispatch records…</p> : items.length === 0 ? <p>No dispatch records yet.</p> : <div style={{ display: 'grid', gap: 12 }}>
        {items.map((item: any) => <article key={item.id} style={{ border: '1px solid var(--border, #ddd)', borderRadius: 12, padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><b>{item.reason}</b><strong>{item.status}</strong></div>
          <p>{item.pickup_address}</p><small>Priority: {item.priority} · {item.is_demo ? 'Seeded demo record — not a real dispatch' : 'Internal request only'}</small>
          {canUpdate && <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}><select aria-label="Update dispatch status" value={item.status} onChange={e => update.mutate({ id: item.id, status: e.target.value })}>{statuses.map(status => <option key={status} value={status}>{status}</option>)}</select></div>}
        </article>)}
      </div>}
    </div>
  </div>;
}
