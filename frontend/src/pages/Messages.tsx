import {useEffect,useMemo,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {Ambulance,Building2,MessageCircle,Phone,RefreshCw,Send,ShieldPlus,Stethoscope,UserRound,Video} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {api} from '../lib/api';

type Contact={id?:string;name:string;role:string;specialty?:string|null;relationship?:string|null;designation?:string|null;phone?:string|null;patient_id?:string;facility_id?:string;appointment_id?:string;can_message?:boolean};

const serviceIcons:Record<string,any>={
  'Hospital Receptionist':Building2,
  'Nursing Desk':ShieldPlus,
  'Hospital Support / Peon':UserRound,
  'Ambulance Dispatch':Ambulance,
};

export default function Messages(){
  const {user}=useApp();
  const qc=useQueryClient();
  const [selected,setSelected]=useState<Contact|null>(null);
  const [body,setBody]=useState('');
  const contactsQuery=useQuery({queryKey:['care-contacts'],queryFn:api.careContacts,enabled:!!user});
  const contacts=useMemo<Contact[]>(()=>Array.isArray(contactsQuery.data)?contactsQuery.data:[],[contactsQuery.data]);
  useEffect(()=>{if(!selected&&contacts[0])setSelected(contacts[0])},[contacts,selected]);
  const messages=useQuery({queryKey:['conversation',selected?.id],queryFn:()=>api.messages(selected!.id!),enabled:!!selected?.id&&selected?.can_message!==false});
  const send=useMutation({mutationFn:()=>api.sendMessage({recipient_user_id:selected!.id,patient_id:selected?.patient_id,body:body.trim()}),onSuccess:()=>{setBody('');qc.invalidateQueries({queryKey:['conversation',selected?.id]})}});
  const call=useMutation({mutationFn:()=>api.initiateCall({patient_id:selected?.patient_id,callee_user_id:selected?.id}),onSuccess:(c)=>{if(c.provider==='twilio'&&c.provider_call_id){alert('Automated voice call queued with Twilio. This is a spoken notification, not a live video/teleconsultation.');}else{alert('Call log created, but no real call was placed. Configure VOICE_PROVIDER=twilio and valid Twilio credentials to enable outbound voice calls.');}},onError:(e)=>alert(e instanceof Error?e.message:'Unable to start call')});
  if(!user)return null;

  const clinical=contacts.filter(c=>c.role==='DOCTOR'||c.role==='PATIENT');
  const staff=contacts.filter(c=>c.role==='CARE STAFF');
  const services=contacts.filter(c=>c.role==='CARE SERVICE');

  const ContactRow=({c}:{c:Contact})=>{
    const Icon=c.role==='DOCTOR'?Stethoscope:c.role==='CARE SERVICE'?(serviceIcons[c.name]||Building2):UserRound;
    return <button className={`contact-item ${selected?.id===c.id&&selected?.name===c.name?'active':''}`} onClick={()=>setSelected(c)}>
      <span className="contact-avatar"><Icon size={18}/></span>
      <span><b>{c.name}</b><small>{c.relationship||c.specialty||c.role}</small>{c.specialty&&c.role==='DOCTOR'&&<em>{c.specialty}</em>}</span>
      {c.can_message!==false?<MessageCircle size={16}/>:c.phone?<Phone size={16}/>:null}
    </button>;
  };

  let SelectedIcon: any=UserRound;
  if(selected?.role==='DOCTOR') SelectedIcon=Stethoscope;
  else if(selected?.role==='CARE SERVICE') SelectedIcon=serviceIcons[selected.name]||Building2;

  return <div className="page messages-page">
    <div className="page-hero"><span className="section-kicker">CARE COMMUNICATION</span><h1>Talk to your care team.</h1><p>One place for your personal doctor, specialists, nursing desk, hospital support and emergency transport.</p></div>
    <div className="messages-layout">
      <aside className="panel contact-panel">
        <div className="panel-head"><h2>Care contacts</h2><button className="icon-btn" onClick={()=>contactsQuery.refetch()} title="Refresh contacts"><RefreshCw size={16}/></button></div>
        {clinical.length>0&&<div className="contact-section"><span>CLINICAL TEAM</span>{clinical.map(c=><ContactRow key={`${c.id||c.name}`} c={c}/>)}</div>}
        {staff.length>0&&<div className="contact-section"><span>CARE STAFF</span>{staff.map(c=><ContactRow key={`${c.id||c.name}`} c={c}/>)}</div>}
        {services.length>0&&<div className="contact-section"><span>HOSPITAL & EMERGENCY</span>{services.map(c=><ContactRow key={`${c.id||c.name}`} c={c}/>)}</div>}
        {contactsQuery.isLoading&&<div className="empty">Loading care contacts…</div>}
        {!contactsQuery.isLoading&&!contacts.length&&<div className="empty"><MessageCircle/><h3>No linked contacts</h3><p>Your care team will appear after an appointment is created.</p></div>}
      </aside>

      <section className="panel chat-panel">
        {selected&&<>
          <div className="chat-head">
            <span className="contact-avatar"><SelectedIcon/></span>
            <div><b>{selected.name}</b><small>{selected.relationship||selected.specialty||selected.role}</small></div>
            <div className="chat-actions">
              {selected.phone&&<a href={`tel:${selected.phone}`} title={`Call ${selected.name}`}><Phone size={17}/></a>}
              {selected.can_message!==false&&user.role!=='PATIENT'&&<button onClick={()=>call.mutate()} title="Start call"><Video size={17}/></button>}
            </div>
          </div>

          {selected.can_message!==false?<>
            <div className="chat-messages">
              {messages.isLoading?<div className="empty">Loading conversation…</div>:messages.data?.items?.length?messages.data.items.map((m:any)=><div className={`bubble ${m.sender_user_id===user.id?'mine':''}`} key={m.id}>{m.body}<small>{new Date(m.created_at).toLocaleString()}</small></div>):<div className="empty"><MessageCircle/><h3>Start the conversation</h3><p>Send a message about an appointment or care question.</p></div>}
            </div>
            <form className="chat-compose" onSubmit={e=>{e.preventDefault();if(body.trim())send.mutate()}}><input value={body} onChange={e=>setBody(e.target.value)} placeholder="Write a message…"/><button className="primary-btn" disabled={!body.trim()||send.isPending}><Send size={17}/></button></form>
          </>:<div className="service-detail"><span className="service-big-icon"><SelectedIcon/></span><h2>{selected.name}</h2><p>{selected.relationship}</p><a className="primary-btn" href={`tel:${selected.phone}`}>Call {selected.phone}</a><small>Hospital and emergency contacts are service-directory entries, not fake chat accounts.</small></div>}
        </>}
      </section>
    </div>
  </div>;
}
