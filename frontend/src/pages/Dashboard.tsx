import {useQuery} from '@tanstack/react-query';
import {api} from '../lib/api';
import {useApp} from '../context/AppContext';
import {ArrowUpRight,CalendarDays,Users,ClipboardList,GitBranch,Activity,Stethoscope,Clock3,Package,MapPin,HeartPulse,FileText} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';

export default function Dashboard(){
  const {user}=useApp();
  const patient=useQuery({queryKey:['patient'],queryFn:api.patientMe,enabled:!!user&&user.role==='PATIENT'});
  const facility=useQuery({queryKey:['dash',user?.facility_id],queryFn:()=>api.dashboard(user!.facility_id!),enabled:!!user?.facility_id&&user?.role!=='PATIENT'});
  const doctorAppointments=useQuery({queryKey:['doctor-appointments',user?.id],queryFn:()=>api.appointments(`&doctor_user_id=${user!.id}`),enabled:user?.role==='DOCTOR'});
  const medicines=useQuery({queryKey:['dashboard-medicines'],queryFn:()=>api.medicines(''),enabled:user?.role==='PATIENT'});

  if(user?.role==='PATIENT') return <PatientDash user={user} patient={patient.data} medicines={medicines.data} />;
  if(user?.role==='DOCTOR') return <DoctorDash user={user} data={facility.data} appointments={doctorAppointments.data} loading={facility.isLoading||doctorAppointments.isLoading}/>;
  return <StaffDash user={user} data={facility.data} loading={facility.isLoading}/>;
}

function PatientDash({user,patient,medicines}:{user:any;patient:any;medicines:any}){
  const {t}=useTranslation();
  const available=medicines?.items?.filter((m:any)=>m.stock_quantity>0).slice(0,3)||[];
  return <div className="page">
    <div className="dashboard-top"><div><span className="section-kicker">PATIENT CARE HUB</span><h1>{t('dashboard.patientGreeting',{name:user?.full_name?.split(' ')[0]||'there'})}</h1><p>{t('dashboard.patientSubtitle')}</p></div><div className="role-chip"><HeartPulse size={15}/> PATIENT</div></div>
    <div className="metric-grid">
      <Metric icon={CalendarDays} title="Appointments" value="Manage" text="Upcoming and past care" link="/appointments"/>
      <Metric icon={Activity} title="Health Log" value="Timeline" text="Your connected health history" link="/health-log"/>
      <Metric icon={Package} title="Medicines" value={available.length?`${available.length}+ available`:'Browse'} text="Check local medicine availability" link="/medicines"/>
      <Metric icon={MapPin} title="Nearby Care" value="Find care" text="Hospitals and clinics near you" link="/nearby"/>
    </div>
    <div className="dashboard-split">
      <div className="panel patient-card"><div><span className="section-kicker">HEALTH PROFILE</span><h2>{patient?.full_name||t('dashboard.healthProfile')}</h2><p>{patient?.village_or_ward||patient?.address||'Keep your care information connected.'}</p></div><div className="profile-facts"><span><b>{t('dashboard.status')}</b>{patient?.status||'—'}</span><span><b>{t('dashboard.bloodGroup')}</b>{patient?.blood_group||'—'}</span><span><b>{t('dashboard.allergies')}</b>{patient?.known_allergies||t('dashboard.noneRecorded')}</span></div></div>
      <div className="panel"><div className="panel-head"><div><span className="section-kicker">QUICK CARE</span><h2>{t('dashboard.quickCareTitle')}</h2></div></div><div className="shortcut-grid"><Link to="/appointments"><CalendarDays/>{t('dashboard.bookAppointment')}<ArrowUpRight/></Link><Link to="/nearby"><MapPin/>{t('dashboard.findNearbyCare')}<ArrowUpRight/></Link><Link to="/medicines"><Package/>{t('dashboard.orderMedicines')}<ArrowUpRight/></Link><Link to="/reminders"><Clock3/>{t('dashboard.medicineReminders')}<ArrowUpRight/></Link></div></div>
    </div>
    <div className="panel"><div className="panel-head"><div><span className="section-kicker">LOCAL MEDICINES</span><h2>Available in the demo catalog</h2></div><Link className="secondary-btn small" to="/medicines">View catalog <ArrowUpRight size={14}/></Link></div>{available.length?<div className="mini-list">{available.map((m:any)=><div className="list-row" key={m.id}><div><b>{m.name}</b><span>{m.generic_name||m.form||'Medicine'} · {m.stock_quantity} in stock</span></div><strong>₹{m.price}</strong></div>)}</div>:<div className="empty"><Package/><h3>No catalog data yet</h3><p>Run the demo seed to populate medicines.</p></div>}</div>
  </div>
}

function DoctorDash({user,data,appointments,loading}:{user:any;data:any;appointments:any;loading:boolean}){
  const list=appointments?.items||[];
  return <div className="page">
    <div className="dashboard-top"><div><span className="section-kicker">CLINICAL WORKSPACE</span><h1>Good morning, Dr. {user?.full_name?.split(' ').slice(0,2).join(' ')||'Doctor'}.</h1><p>A focused workspace for your patients, queue, consultations and follow-ups.</p></div><div className="role-chip"><Stethoscope size={15}/> DOCTOR</div></div>
    <div className="metric-grid">
      <ClinicalMetric icon={CalendarDays} title="Today's appointments" value={data?.appointments_today} loading={loading}/>
      <ClinicalMetric icon={Users} title="Patients at facility" value={data?.total_patients} loading={loading}/>
      <ClinicalMetric icon={ClipboardList} title="Active queue" value={data?.active_queue_length} loading={loading}/>
      <ClinicalMetric icon={GitBranch} title="Pending referrals" value={data?.pending_incoming_referrals} loading={loading}/>
    </div>
    <div className="dashboard-split">
      <div className="panel"><div className="panel-head"><div><span className="section-kicker">MY SCHEDULE</span><h2>Upcoming appointments</h2></div><Link className="secondary-btn small" to="/appointments">Open schedule <ArrowUpRight size={14}/></Link></div>{list.length?<div className="mini-list">{list.slice(0,6).map((a:any)=><div className="list-row" key={a.id}><div><b>{new Date(a.scheduled_at).toLocaleString([], {hour:'numeric',minute:'2-digit',day:'numeric',month:'short'})}</b><span>{a.reason||'General consultation'} · {String(a.status).replaceAll('_',' ')}</span></div><span className="soft-badge">{a.appointment_type==='TELECONSULTATION'?'Teleconsult':'In person'}</span></div>)}</div>:<div className="empty"><CalendarDays/><h3>{loading?'Loading schedule…':'No appointments yet'}</h3><p>Seeded demo appointments will appear here.</p></div>}</div>
      <div className="panel"><div className="panel-head"><div><span className="section-kicker">CLINICAL ACTIONS</span><h2>Doctor shortcuts</h2></div></div><div className="shortcut-grid"><Link to="/patients"><Users/>Patients<ArrowUpRight/></Link><Link to="/triage"><Activity/>Triage review<ArrowUpRight/></Link><Link to="/diagnostics"><FileText/>Diagnostics<ArrowUpRight/></Link><Link to="/referrals"><GitBranch/>Referrals<ArrowUpRight/></Link></div></div>
    </div>
    <div className="panel doctor-note"><Stethoscope/><div><b>Clinical-first view</b><span>Patient shopping, nearby-care discovery and medication reminders are intentionally kept out of the doctor navigation.</span></div></div>
  </div>
}

function StaffDash({user,data,loading}:{user:any;data:any;loading:boolean}){const m=[['Patients',data?.total_patients,Users],['Appointments today',data?.appointments_today,CalendarDays],['Active queue',data?.active_queue_length,ClipboardList],['Pending referrals',data?.pending_incoming_referrals,GitBranch],['Triage review',data?.pending_triage_reviews,Activity]];return <div className="page"><div className="dashboard-top"><div><span className="section-kicker">OPERATIONS DASHBOARD</span><h1>Good to see you, {user?.full_name?.split(' ')[0]||'there'}.</h1><p>Operational visibility across the connected care network.</p></div><div className="role-chip">{String(user?.role).replaceAll('_',' ')}</div></div><div className="metric-grid">{m.map(([t,v,I])=><div className="metric" key={t as string}><div className="metric-icon"><I/></div><span>{t as string}</span><strong>{loading?'—':String(v??0)}</strong><small>Live backend metric</small></div>)}</div><div className="panel"><div className="panel-head"><h2>Operational shortcuts</h2></div><div className="shortcut-grid"><Link to="/patients">Patients <ArrowUpRight/></Link><Link to="/triage">Triage <ArrowUpRight/></Link><Link to="/referrals">Referrals <ArrowUpRight/></Link><Link to="/diagnostics">Diagnostics <ArrowUpRight/></Link></div></div></div>}
function Metric({icon:Icon,title,value,text,link}:{icon:any;title:string;value:string;text:string;link:string}){return <Link to={link} className="metric"><div className="metric-icon"><Icon/></div><span>{title}</span><strong>{value}</strong><small>{text}</small></Link>}
function ClinicalMetric({icon:Icon,title,value,loading}:{icon:any;title:string;value:any;loading:boolean}){return <div className="metric"><div className="metric-icon"><Icon/></div><span>{title}</span><strong>{loading?'—':String(value??0)}</strong><small>Facility-backed clinical metric</small></div>}
