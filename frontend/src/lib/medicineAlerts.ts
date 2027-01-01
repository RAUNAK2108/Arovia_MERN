import {api} from './api';

let alarmContext: AudioContext | null = null;
let timer: number | null = null;
let running = false;

function getAudioContext(){
  const Ctx=window.AudioContext||((window as any).webkitAudioContext);
  if(!Ctx) return null;
  alarmContext=alarmContext||new Ctx();
  return alarmContext;
}

export function playMedicineAlarm(){
  try{
    const ctx=getAudioContext();
    if(!ctx) return false;
    if(ctx.state==='suspended') void ctx.resume();
    const now=ctx.currentTime;
    const pattern=[[0,980],[0.28,760],[0.56,980],[0.84,760],[1.45,1040],[1.73,800],[2.01,1040],[2.29,800],[3.05,980],[3.33,760],[3.61,980],[3.89,760]];
    for(const [t,freq] of pattern){
      const o=ctx.createOscillator(); const g=ctx.createGain();
      o.type='square'; o.frequency.setValueAtTime(freq,now+t);
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(.0001,now+t);
      g.gain.exponentialRampToValueAtTime(.62,now+t+.018);
      g.gain.exponentialRampToValueAtTime(.0001,now+t+.22);
      o.start(now+t); o.stop(now+t+.24);
    }
    try{if('vibrate' in navigator) navigator.vibrate?.([180,90,180,90,180]);}catch{}
    return true;
  }catch(err){ console.warn('Arovia alarm audio failed',err); return false; }
}

export async function enableMedicineAlerts(){
  // Unlock audio immediately from the click gesture before awaiting permission.
  const audioOk=playMedicineAlarm();
  if('Notification' in window){try{await Notification.requestPermission()}catch{}}
  localStorage.setItem('arovia.alerts.enabled','1');
  return audioOk;
}

function fire(title:string,body:string,key:string){
  if(localStorage.getItem(key)) return;
  localStorage.setItem(key,'1');
  if('Notification' in window&&Notification.permission==='granted'){
    try{new Notification(title,{body,tag:key})}catch{}
  }
  playMedicineAlarm();
}

function parseScheduled(value:string){
  const d=new Date(value);
  return Number.isNaN(d.getTime())?null:d;
}

async function check(){
  if(localStorage.getItem('arovia.alerts.enabled')!=='1') return;
  try{
    const [rs,ds]=await Promise.all([api.reminders(),api.todayDoses()]);
    const now=new Date();
    const today=now.toLocaleDateString('en-CA');
    const windowStart=new Date(now.getTime()-5*60*1000);
    for(const r of rs.items||[]){
      if(!r.is_active) continue;
      const start=new Date(r.start_date); const end=r.end_date?new Date(r.end_date):null;
      if(Number.isNaN(start.getTime())||start>now||(end&&!Number.isNaN(end.getTime())&&now>end)) continue;
      for(const value of Array.isArray(r.times)?r.times:[]){
        const [hh,mm]=String(value).split(':').map(Number);
        if(!Number.isFinite(hh)||!Number.isFinite(mm)) continue;
        const due=new Date(now); due.setHours(hh,mm,0,0);
        if(due>=windowStart&&due<=now){
          fire(`💊 ${r.medicine_name||'Medicine reminder'}`,`It's time for your ${r.medicine_name||'medicine'} dose${r.dosage?` • ${r.dosage}`:''}.`,`arovia.alarm.${r.id}.${today}.${hh}:${mm}`);
        }
      }
    }
    for(const d of ds.items||[]){
      const scheduled=parseScheduled(String(d.scheduled_for));
      if(d.status==='PENDING'&&scheduled&&scheduled>=windowStart&&scheduled<=now){
        fire(`💊 ${d.medicine_name||'Medicine reminder'}`,`It's time for your ${d.medicine_name||'medicine'} dose${d.dosage?` • ${d.dosage}`:''}.`,`arovia.dose.${d.id}`);
      }
    }
  }catch(err){ console.warn('Arovia reminder check failed',err); }
}

export function startMedicineAlertMonitor(){
  if(running) return ()=>{};
  running=true;
  void check();
  timer=window.setInterval(check,10000);
  return ()=>{if(timer!==null) window.clearInterval(timer); timer=null; running=false;};
}
