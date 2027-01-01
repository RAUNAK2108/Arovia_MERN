import {useQuery} from '@tanstack/react-query';
import {Bell,CheckCircle2,Info} from 'lucide-react';
import {api} from '../lib/api';

export default function Notifications(){
 const q=useQuery({queryKey:['notifications'],queryFn:api.notifications});
 const items=q.data?.items||[];
 return <div className="page"><div className="page-hero"><span className="section-kicker">NOTIFICATION CENTER</span><h1>Everything important, in one place.</h1><p>Appointment, referral and care updates from Arovia. Demo entries are clearly marked.</p></div><section className="panel"><div className="panel-head"><div><h2><Bell size={20}/> Recent notifications</h2><span>{q.isLoading?'Loading…':`${q.data?.total||items.length} updates`}</span></div></div>{q.isLoading?<div className="skeleton-list"><i/><i/><i/></div>:items.length?items.map((n:any)=><article className="list-row" key={n.id}><div className="row-icon"><Bell/></div><div><b>{n.title}</b><span>{n.body}</span><small>{n.channel} · {n.status} · {new Date(n.created_at).toLocaleString()}</small></div><span className="soft-badge"><CheckCircle2 size={13}/>{n.status}</span></article>):<div className="empty large"><Info/><h3>No notifications yet</h3><p>Care updates will appear here when the backend creates them.</p></div>}</section></div>
}
