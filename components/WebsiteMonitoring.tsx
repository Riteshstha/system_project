import { prisma } from '@/lib/prisma';
import MonitoringRefresh from './MonitoringRefresh';

const bytes = (n: number | null | undefined) => n == null ? 'Unavailable' : n >= 1073741824 ? `${(n / 1073741824).toFixed(2)} GiB` : `${(n / 1048576).toFixed(2)} MiB`;
const date = (n: Date | null | undefined) => n ? n.toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : 'Unavailable';
function Graph({label,unit,points,start,end}:{label:string;unit:string;points:{time:number;value:number|null}[];start:number;end:number}) {
 const valid=points.filter(p=>p.value!==null);
 const max=Math.max(unit==='%'?100:1,...valid.map(p=>p.value??0));
 const x=(time:number)=>55+Math.max(0,Math.min(1,(time-start)/(end-start)))*525;
 const y=(value:number)=>135-value/max*110;
 let last:number|null=null;
 const path=points.map(p=>{if(p.value===null){last=null;return '';}const cmd=last!==null&&p.time-last<=180000?'L':'M';last=p.time;return `${cmd}${x(p.time).toFixed(2)} ${y(p.value).toFixed(2)}`;}).join(' ');
 return <div className="border border-line rounded-xl p-3 min-w-0"><h4 className="font-semibold text-sm">{label}</h4>{!valid.length?<p className="text-muted text-sm py-8">No measurements available.</p>:<svg viewBox="0 0 600 160" role="img" aria-label={`${label}, last 24 hours`} className="w-full h-auto text-muted"><title>{label} — last 24 hours</title>{[0,.5,1].map(t=><g key={t}><line x1="55" x2="580" y1={y(max*t)} y2={y(max*t)} stroke="currentColor" opacity=".18"/><text x="50" y={y(max*t)+4} textAnchor="end" fontSize="10" fill="currentColor">{(max*t).toFixed(1)}{unit}</text></g>)}<path d={path} fill="none" stroke="#0284c7" strokeWidth="2"/>{valid.length===1&&<circle cx={x(valid[0].time)} cy={y(valid[0].value!)} r="3" fill="#0284c7"/>}<text x="55" y="153" fill="currentColor" fontSize="10">24h ago</text><text x="580" y="153" textAnchor="end" fill="currentColor" fontSize="10">Now</text></svg>}</div>;
}
// Called only for website records already selected by the authenticated portal.
export default async function WebsiteMonitoring({websiteId,url,admin=false}:{websiteId:string;url:string;admin?:boolean}) {
 const end=Date.now(),start=end-86400000;
 const where={websiteId,url};
 const [latest,history]=await Promise.all([
  prisma.websiteMetric.findFirst({where,orderBy:{recordedAt:'desc'}}),
  prisma.websiteMetric.findMany({where:{...where,recordedAt:{gte:new Date(start)}},orderBy:{recordedAt:'asc'},select:{recordedAt:true,cpuPercent:true,memoryBytes:true,storageBytes:true}})
 ]);
 const stale=!latest||end-latest.recordedAt.getTime()>180000;
 const expiry=latest?.sslExpiry;
 const days=expiry?Math.ceil((expiry.getTime()-end)/86400000):null;
 const fields=[['Website availability',stale?'Unknown — waiting for fresh data':latest?.availability==='UP'?'Online':latest?.availability==='DOWN'?'Offline / unhealthy':'Unknown'],['Check location',stale?'Unavailable':latest?.probeScope==='LOCAL'?'Local Nginx — public reachability unverified':latest?.probeScope==='PUBLIC'?'Public URL from this server':'Not recorded'],['HTTP status',stale?'Unavailable':latest?.httpStatus??'Unavailable'],['Response time',!stale&&latest?.responseMs!=null?`${latest.responseMs} ms`:'Unavailable'],['SSL certificate',latest?.sslStatus??'Pending'],['SSL expiry',expiry?`${date(expiry)} (${expiry.getTime()<end?'expired':`${days} days remaining`})`:'Unavailable'],['Docker discovery',latest?.discovery??'Pending'],['Container state',latest?.containerState??'Unavailable'],['CPU usage',!stale&&latest?.cpuPercent!=null?`${latest.cpuPercent.toFixed(2)}%`:'Unavailable'],['Memory usage',stale?'Unavailable':`${bytes(latest?.memoryBytes)} / ${bytes(latest?.memoryLimitBytes)}`],['Container filesystem',stale?'Unavailable':bytes(latest?.storageBytes)],['Writable layer',stale?'Unavailable':bytes(latest?.writableBytes)],['Container started',date(latest?.containerStartedAt)]];
 if(admin)fields.push(['Container name',latest?.containerName??'Unavailable'],['Container image',latest?.containerImage??'Unavailable']);
 return <section className="border border-line rounded-xl p-4 space-y-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold text-lg">Website monitoring</h3><MonitoringRefresh/></div><p className="text-sm text-muted">Last sample: {date(latest?.recordedAt)}{stale?' · Data stale or pending':''}</p>{admin&&latest?.discovery==='NOT_FOUND'&&<p className="text-sm text-muted">No matching Docker label. Set monitoring.enabled=true and monitoring.domain to the website hostname.</p>}<dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([k,v])=><div key={k} className="rounded-lg border border-line p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold break-all text-sm">{v}</dd></div>)}</dl><p className="text-xs text-muted">CPU follows Docker convention: 100% = one logical CPU. Memory limit may be the host limit if no container limit is configured. Storage is the container root filesystem, including image layers; mounted volumes, bind mounts and external databases are excluded. No storage quota is assumed. SSL and container metadata are last observed values. HTTP checks are from this server; local checks do not verify public reachability. Redirects are not followed.</p><div className="grid gap-3 lg:grid-cols-3">{([{label:'CPU utilization',unit:'%',key:'cpuPercent',div:1},{label:'Memory usage',unit:' MiB',key:'memoryBytes',div:1048576},{label:'Storage usage',unit:' MiB',key:'storageBytes',div:1048576}] as const).map(g=><Graph key={g.key} label={g.label} unit={g.unit} start={start} end={end} points={history.map(m=>({time:m.recordedAt.getTime(),value:m[g.key]===null?null:m[g.key]!/g.div}))}/>)}</div><p className="text-xs text-muted">Charts: last 24 hours · Missing samples are not zero.</p></section>;
}
