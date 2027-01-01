import {useQuery,useQueryClient} from '@tanstack/react-query';import {api} from '../lib/api';import {CalendarDays,Check,CheckCheck,Clock,MapPin,Stethoscope,UserX,X} from 'lucide-react';import {Link} from 'react-router-dom';import {useApp} from '../context/AppContext';import {useMemo,useState} from 'react';import {useTranslation} from 'react-i18next';

const NEXT_ACTIONS:Record<string,{label:string;status:string;icon:any}[]>={
  SCHEDULED:[{label:'Confirm',status:'CONFIRMED',icon:Check},{label:'No-show',status:'NO_SHOW',icon:UserX},{label:'Cancel',status:'CANCELLED',icon:X}],
  CONFIRMED:[{label:'Check in',status:'CHECKED_IN',icon:Check},{label:'No-show',status:'NO_SHOW',icon:UserX},{label:'Cancel',status:'CANCELLED',icon:X}],
  CHECKED_IN:[{label:'Start consultation',status:'IN_PROGRESS',icon:Check}],
  IN_PROGRESS:[{label:'Mark completed',status:'COMPLETED',icon:CheckCheck}],
};

export default function Appointments(){
  const {user}=useApp();
  const {t}=useTranslation();
  const qc=useQueryClient();
  const facilities=useQuery({queryKey:['facilities'],queryFn:api.facilities});
  const appts=useQuery({queryKey:['appointments'],queryFn:()=>api.appointments(),enabled:!!user});
  const isDoctor=user?.role==='DOCTOR';
  const isBookingStaff=!!user&&!isDoctor&&user.role!=='PATIENT';
  // Doctors and booking staff both need patient names against an
  // appointment_id-only payload — reuse the existing facility-scoped
  // patient list rather than adding a new backend endpoint for this.
  const patients=useQuery({queryKey:['patients-lookup'],queryFn:()=>api.patients(),enabled:!!user&&user.role!=='PATIENT'});
  const patientName=useMemo(()=>{const m=new Map<string,string>();(patients.data?.items||[]).forEach((p:any)=>m.set(p.id,p.full_name));return m;},[patients.data]);
  const [actingOn,setActingOn]=useState<string|null>(null);

  async function setStatus(appointmentId:string,status:string){
    setActingOn(appointmentId);
    try{await api.updateAppointment(appointmentId,{status});await qc.invalidateQueries({queryKey:['appointments']});}
    finally{setActingOn(null);}
  }

  if(isDoctor)return <div className="page">
    <div className="page-hero"><div><span className="section-kicker">YOUR SCHEDULE</span><h1>{t('appointments.doctorQueueTitle')}</h1><p>{t('appointments.doctorQueueSubtitle')}</p></div></div>
    <section className="panel"><div className="panel-head"><h2>{t('appointments.todayUpcoming')}</h2></div>
      {appts.isLoading?<Skeleton/>:appts.data?.items?.length?<div className="list">{appts.data.items.map((a:any)=>{
        const actions=NEXT_ACTIONS[a.status]||[];
        return <div className="list-row queue-row" key={a.id}>
          <div className="row-icon"><CalendarDays/></div>
          <div><b>{patientName.get(a.patient_id)||'Patient'}</b><span>{new Date(a.scheduled_at).toLocaleString()} • {a.appointment_type.replaceAll('_',' ')}</span></div>
          <span className={`status-pill status-${a.status.toLowerCase()}`}>{a.status.replaceAll('_',' ')}</span>
          <div className="queue-actions">{actions.map(({label,status,icon:Icon})=><button key={status} className="secondary-btn small" disabled={actingOn===a.id} onClick={()=>setStatus(a.id,status)}><Icon size={14}/> {label}</button>)}</div>
        </div>;
      })}</div>:<div className="empty">{t('appointments.noQueueYet')}</div>}
    </section>
  </div>;

  return <div className="page"><div className="page-hero"><div><span className="section-kicker">APPOINTMENT</span><h1>{t('appointments.title')}</h1><p>{isBookingStaff?t('appointments.staffSubtitle'):t('appointments.patientSubtitle')}</p></div></div><div className="choice-grid choice-grid-single"><Link to="/appointments/create" className="choice-card"><div className="service-icon"><Stethoscope/></div><h2>{t('appointments.title')}</h2><p>Select facility, doctor, date, time and reason — in person or by teleconsultation.</p><span>{t('appointments.startBooking')} →</span></Link></div><section className="panel"><div className="panel-head"><h2>{isBookingStaff?t('appointments.facilityUpcoming'):t('appointments.yourUpcoming')}</h2>{!user&&<span className="soft-badge">{t('common.signInToView')}</span>}</div>{user&&appts.isLoading?<Skeleton/>:user&&appts.data?.items?.length?<div className="list">{appts.data.items.map((a:any)=><div className="list-row" key={a.id}><div className="row-icon"><CalendarDays/></div><div><b>{isBookingStaff?(patientName.get(a.patient_id)||'Patient'):new Date(a.scheduled_at).toLocaleString()}</b><span>{isBookingStaff?new Date(a.scheduled_at).toLocaleString():`${a.appointment_type.replaceAll('_',' ')} • ${a.status}`}</span></div><Clock/><span>{a.reason||'General consultation'}</span></div>)}</div>:<div className="empty">{t('appointments.noneYet')}</div>}</section><section className="panel"><div className="panel-head"><h2>{t('appointments.connectedFacilities')}</h2></div>{facilities.isLoading?<Skeleton/>:<div className="facility-mini-grid">{facilities.data?.items?.slice(0,6).map((f:any)=><div className="facility-mini" key={f.id}><MapPin/><div><b>{f.name}</b><span>{f.facility_type.replaceAll('_',' ')}</span><small>{f.district||f.address||'Maharashtra'}</small></div></div>)}</div>}</section></div>;
}
function Skeleton(){return <div className="skeleton-list"><i/><i/><i/></div>}
