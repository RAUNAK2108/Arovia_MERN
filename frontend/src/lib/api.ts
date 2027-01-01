import type {Tokens,User} from '../types/api';
const BASE=import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
const ACCESS='arovia.access';
// The refresh token is no longer stored here at all — the backend sets
// it as an HttpOnly cookie (scoped to /api/v1/auth) that this code can
// never read, by design (see arovia-mern's src/utils/authCookies.js).
// Only the short-lived access token still lives in localStorage.
export const authStore={get access(){return localStorage.getItem(ACCESS)},set(t:Tokens){localStorage.setItem(ACCESS,t.access_token)},clear(){localStorage.removeItem(ACCESS)}};

// The CSRF cookie is deliberately NOT HttpOnly (see authCookies.js) —
// this is the one cookie the frontend is meant to read, so it can echo
// the value back in the X-CSRF-Token header on the two cookie-
// authenticated routes (refresh, logout).
function csrfToken():string{
 const match=document.cookie.match(/(?:^|; )csrf_token=([^;]*)/);
 return match?decodeURIComponent(match[1]):'';
}

async function raw(path:string,init:RequestInit={},retry=true){
 const headers=new Headers(init.headers); const isFormData=init.body instanceof FormData; if(!isFormData) headers.set('Content-Type','application/json'); if(authStore.access) headers.set('Authorization',`Bearer ${authStore.access}`);
 // credentials:'include' is required on every call now, not just the
 // auth ones: the refresh-token cookie must be sent on /auth/refresh
 // (triggered below, from any 401), and the browser only attaches it at
 // all when the request opts in via `credentials`.
 const res=await fetch(`${BASE}${path}`,{...init,headers,credentials:'include'});
 // Only ever auto-retry-via-refresh for a call that isn't itself one of
 // the auth endpoints — a 401 from a bad login/register/refresh attempt
 // is a real auth failure to surface, not a stale-access-token case to
 // paper over.
 const isAuthEndpoint=path.startsWith('/auth/');
 if(res.status===401 && retry && !isAuthEndpoint){
  const rr=await fetch(`${BASE}/auth/refresh`,{method:'POST',credentials:'include',headers:{'X-CSRF-Token':csrfToken()}});
  if(rr.ok){authStore.set(await rr.json());return raw(path,init,false)}
  authStore.clear();
 }
 if(!res.ok){let detail='Request failed';try{const j=await res.json();detail=j.detail||detail}catch{} throw new Error(detail)}
 if(res.status===204)return null; return res.json();
}
export const api={
 login:(email:string,password:string)=>raw('/auth/login',{method:'POST',body:JSON.stringify({email,password})}) as Promise<Tokens>,
 register:(data:Record<string,unknown>)=>raw('/auth/register',{method:'POST',body:JSON.stringify(data)}) as Promise<User>,
 me:()=>raw('/auth/me') as Promise<User>,
 logout:()=>raw('/auth/logout',{method:'POST',headers:{'X-CSRF-Token':csrfToken()}}),
 facilities:()=>raw('/facilities?page=1&page_size=50') as Promise<{items:any[];total:number}>,
  nearbyFacilities:(lat:number,lon:number,radius=10000)=>fetch(`${BASE}/facilities/nearby?lat=${lat}&lon=${lon}&radius_m=${radius}`).then(async r=>{if(!r.ok) throw new Error('Nearby facilities unavailable'); return r.json()}) as Promise<{items:any[];total:number;source:string}>,
 appointments:(qs='')=>raw(`/appointments?page=1&page_size=50${qs}`) as Promise<{items:any[];total:number}>,
 createAppointment:(data:Record<string,unknown>)=>raw('/appointments',{method:'POST',body:JSON.stringify(data)}),
 updateAppointment:(id:string,data:Record<string,unknown>)=>raw(`/appointments/${id}`,{method:'PATCH',body:JSON.stringify(data)}),
 patientMe:()=>raw('/patients/me') as Promise<any>,
 timeline:(id:string)=>raw(`/records/patients/${id}/timeline`) as Promise<any>,
 dashboard:(id:string)=>raw(`/dashboard/facilities/${id}`) as Promise<any>,
 chatbotStart:(message:string,patient_id?:string)=>raw('/chatbot/conversations',{method:'POST',body:JSON.stringify({message,patient_id})}) as Promise<any>,
 chatbotSend:(id:string,message:string,patient_id?:string)=>raw(`/chatbot/conversations/${id}/messages`,{method:'POST',body:JSON.stringify({message,patient_id})}) as Promise<any>,
  patients:(search='')=>raw(`/patients?page=1&page_size=50${search?`&search=${encodeURIComponent(search)}`:''}`) as Promise<any>,
  facilityDoctors:(facilityId:string)=>raw(`/facilities/${facilityId}/doctors`) as Promise<any[]>,
  triage:()=>raw('/triage/pending-review?page=1&page_size=50') as Promise<any>,
  referrals:()=>raw('/referrals?page=1&page_size=50') as Promise<any>,
  diagnostics:(patientId:string)=>raw(`/diagnostics/patients/${patientId}?page=1&page_size=50`) as Promise<any>,
  medicines:(q='')=>raw(`/medicine_catalog?page=1&page_size=50${q?`&q=${encodeURIComponent(q)}`:''}`) as Promise<any>,
  cart:()=>raw('/cart') as Promise<any>,
  addCart:(medicine_id:string,quantity=1)=>raw('/cart/items',{method:'POST',body:JSON.stringify({medicine_id,quantity})}) as Promise<any>,
  removeCart:(medicine_id:string)=>raw(`/cart/items/${medicine_id}`,{method:'DELETE'}) as Promise<any>,
  checkout:(data:Record<string,unknown>)=>raw('/orders/checkout',{method:'POST',body:JSON.stringify(data)}) as Promise<any>,
  orders:()=>raw('/orders?page=1&page_size=50') as Promise<any>,
  transactions:()=>raw('/transactions?page=1&page_size=50') as Promise<any>,
  pharmacies:()=>raw('/pharmacies?page=1&page_size=50') as Promise<any>,
  messages:(otherUserId:string)=>raw(`/messages/conversations/${otherUserId}?page=1&page_size=100`) as Promise<any>,
  careContacts:()=>raw('/messages/contacts') as Promise<any[]>,
  sendMessage:(data:Record<string,unknown>)=>raw('/messages',{method:'POST',body:JSON.stringify(data)}) as Promise<any>,
  markMessageRead:(id:string)=>raw(`/messages/${id}/read`,{method:'POST'}) as Promise<any>,
  initiateCall:(data:Record<string,unknown>)=>raw('/calls',{method:'POST',body:JSON.stringify(data)}) as Promise<any>,
  callStatus:(id:string,status:string)=>raw(`/calls/${id}/status?status=${encodeURIComponent(status)}`,{method:'POST'}) as Promise<any>,
  myDocuments:async ()=>{const me=await raw('/patients/me') as any; return raw(`/documents/patients/${me.id}?page=1&page_size=50`) as Promise<{items:any[];total:number}>;},
  patientDocuments:(patientId:string)=>raw(`/documents/patients/${patientId}?page=1&page_size=50`) as Promise<{items:any[];total:number}>,
  uploadDocument:(data:{patient_id:string;facility_id?:string;document_type:string;file:File})=>{
    const form=new FormData();
    form.append('patient_id',data.patient_id);
    if(data.facility_id) form.append('facility_id',data.facility_id);
    form.append('document_type',data.document_type);
    form.append('file',data.file);
    return raw('/documents',{method:'POST',body:form}) as Promise<any>;
  },
  documentExtraction:(documentId:string)=>raw(`/documents/${documentId}/extraction`) as Promise<any>,
  verifyExtraction:(documentId:string,corrected_data:Record<string,unknown>)=>raw(`/documents/${documentId}/extraction/verify`,{method:'POST',body:JSON.stringify({corrected_data})}) as Promise<any>,
  patientCalls:(patientId:string)=>raw(`/calls/patients/${patientId}?page=1&page_size=50`) as Promise<any>,
  ambulanceDispatches:()=>raw('/ambulance-dispatch?page=1&page_size=100') as Promise<any>,
  createAmbulanceDispatch:(data:Record<string,unknown>)=>raw('/ambulance-dispatch',{method:'POST',body:JSON.stringify(data)}) as Promise<any>,
  updateAmbulanceDispatch:(id:string,status:string)=>raw(`/ambulance-dispatch/${id}/status`,{method:'PATCH',body:JSON.stringify({status})}) as Promise<any>,
  notifications:()=>raw('/notifications?page=1&page_size=50') as Promise<any>,
  reminders:()=>raw('/reminders?page=1&page_size=50') as Promise<any>,
  createReminder:(data:Record<string,unknown>)=>raw('/reminders',{method:'POST',body:JSON.stringify(data)}) as Promise<any>,
  updateReminder:(id:string,data:Record<string,unknown>)=>raw(`/reminders/${id}`,{method:'PATCH',body:JSON.stringify(data)}) as Promise<any>,
  todayDoses:()=>raw('/reminders/today?page=1&page_size=100') as Promise<any>,
  markDose:(id:string,status:string)=>raw(`/reminders/doses/${id}`,{method:'PATCH',body:JSON.stringify({status})}) as Promise<any>,
  gapMap:()=>raw('/gap-analysis/villages') as Promise<any>,
  carePathway:(patientId:string)=>raw(`/care-pathway/patients/${patientId}`) as Promise<any>,
  chwDashboard:()=>raw('/chw/dashboard') as Promise<any>,
  chwHomeVisits:()=>raw('/chw/home-visits?page=1&page_size=50') as Promise<any>,
  createHomeVisit:(data:Record<string,unknown>)=>raw('/chw/home-visits',{method:'POST',body:JSON.stringify(data)}) as Promise<any>,
  updateHomeVisit:(id:string,data:Record<string,unknown>)=>raw(`/chw/home-visits/${id}`,{method:'PATCH',body:JSON.stringify(data)}) as Promise<any>,
};
