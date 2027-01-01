import {useRef,useState} from 'react';import {useQuery,useQueryClient} from '@tanstack/react-query';import {api} from '../lib/api';import {useApp} from '../context/AppContext';import {Camera,CheckCircle2,Clock,FileText,Loader2,ScanText,Upload,XCircle} from 'lucide-react';import CameraCapture from '../components/CameraCapture';import {useTranslation} from 'react-i18next';

const STATUS_META:Record<string,{label:string;icon:any;tone:string}>={
  UPLOADED:{label:'Uploaded — waiting to scan',icon:Clock,tone:'muted'},
  OCR_PROCESSING:{label:'Reading your prescription…',icon:Loader2,tone:'accent'},
  OCR_FAILED:{label:'Could not read this file',icon:XCircle,tone:'danger'},
  EXTRACTION_PROCESSING:{label:'Finding your medicines…',icon:Loader2,tone:'accent'},
  EXTRACTION_FAILED:{label:'Could not find medicine details',icon:XCircle,tone:'danger'},
  PENDING_REVIEW:{label:'Read — waiting for your care team to confirm',icon:ScanText,tone:'accent'},
  REVIEWED:{label:'Confirmed by your care team',icon:CheckCircle2,tone:'ok'},
};

export default function Prescriptions(){
  const {user}=useApp();
  const {t}=useTranslation();
  const qc=useQueryClient();
  const fileRef=useRef<HTMLInputElement>(null);
  const [uploading,setUploading]=useState(false);
  const [error,setError]=useState('');
  const [openId,setOpenId]=useState<string|null>(null);
  const [cameraOpen,setCameraOpen]=useState(false);

  const docs=useQuery({queryKey:['my-documents'],queryFn:api.myDocuments,enabled:!!user,refetchInterval:d=>{
    const items=(d.state.data as any)?.items||[];
    const stillProcessing=items.some((doc:any)=>doc.status==='OCR_PROCESSING'||doc.status==='EXTRACTION_PROCESSING'||doc.status==='UPLOADED');
    return stillProcessing?4000:false; // poll while OCR/extraction is running, stop once settled
  }});

  const extraction=useQuery({
    queryKey:['document-extraction',openId],
    queryFn:()=>api.documentExtraction(openId as string),
    enabled:!!openId,
    retry:false,
  });

  async function handleFile(file:File|null){
    if(!file||!user)return;
    setError('');setUploading(true);
    try{
      const patient=await api.patientMe();
      await api.uploadDocument({patient_id:patient.id,document_type:'PRESCRIPTION',file});
      await qc.invalidateQueries({queryKey:['my-documents']});
    }catch(e){setError(e instanceof Error?e.message:'Could not upload this file. Please try again.');}
    finally{setUploading(false); if(fileRef.current)fileRef.current.value='';}
  }

  if(!user)return <div className="page center"><h1>Sign in to scan a prescription</h1><p>Upload a photo of your prescription once you're signed in.</p></div>;

  return <div className="page">
    <div className="page-hero"><span className="section-kicker">HEALTH RECORDS</span><h1>{t('prescriptions.title')}</h1><p>{t('prescriptions.subtitle')}</p></div>

    <section className="panel">
      <div className="upload-drop">
        <ScanText size={30}/>
        <h2>{t('prescriptions.addTitle')}</h2>
        <p className="muted">{t('prescriptions.addHint')}</p>
        <div className="upload-actions">
          <button className="primary-btn" disabled={uploading} onClick={()=>fileRef.current?.click()}>{uploading?<Loader2 size={16} className="spin"/>:<Upload size={16}/>} {uploading?t('prescriptions.uploading'):t('prescriptions.uploadFile')}</button>
          <button className="secondary-btn" disabled={uploading} onClick={()=>setCameraOpen(true)}><Camera size={16}/> {t('prescriptions.useCamera')}</button>
        </div>
        <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={e=>handleFile(e.target.files?.[0]||null)}/>
        {error&&<div className="form-error">{error}</div>}
      </div>
    </section>

    {cameraOpen&&<CameraCapture onClose={()=>setCameraOpen(false)} onCapture={file=>{setCameraOpen(false);handleFile(file);}}/>}

    <section className="panel">
      <div className="panel-head"><h2>{t('prescriptions.yourPrescriptions')}</h2></div>
      {docs.isLoading?<div className="skeleton-list"><i/><i/></div>:docs.data?.items?.length?<div className="list">
        {docs.data.items.map((doc:any)=>{
          const meta=STATUS_META[doc.status]||STATUS_META.UPLOADED;
          const Icon=meta.icon;
          return <div key={doc.id}>
            <button className="list-row rx-row" onClick={()=>setOpenId(openId===doc.id?null:doc.id)}>
              <div className="row-icon"><FileText/></div>
              <div><b>{doc.original_filename}</b><span>{new Date(doc.created_at).toLocaleString()}</span></div>
              <span className={`status-pill rx-tone-${meta.tone}`}><Icon size={12} className={doc.status.includes('PROCESSING')?'spin':''}/> {meta.label}</span>
            </button>
            {openId===doc.id&&<div className="rx-detail">
              {extraction.isLoading&&<p className="muted">Loading what we found…</p>}
              {extraction.isError&&<p className="muted">Nothing to show yet — check back once it's finished scanning.</p>}
              {extraction.data&&<ExtractionView data={extraction.data}/>}
            </div>}
          </div>;
        })}
      </div>:<div className="empty">{t('prescriptions.noneYet')}</div>}
    </section>
  </div>;
}

function ExtractionView({data}:{data:any}){
  const medicines=data.extracted_data?.medicines||[];
  return <div className="rx-extraction">
    {!data.is_human_verified&&<div className="form-note">This was read automatically and hasn't been confirmed by your care team yet — treat it as a first read, not a final record.</div>}
    {medicines.length>0?<div className="rx-medicines">
      {medicines.map((m:any,i:number)=><div className="rx-medicine" key={i}>
        <b>{m.name}</b>
        <span>{[m.dosage,m.frequency,m.schedule].filter(Boolean).join(' • ')||'Dosage not detected — please confirm with your doctor'}</span>
      </div>)}
    </div>:<p className="muted">We couldn't confidently match any medicines yet on this one — your care team will review it directly.</p>}
    {data.extracted_data?.prescribing_doctor&&<p className="muted">Prescribed by {data.extracted_data.prescribing_doctor}</p>}
  </div>;
}
