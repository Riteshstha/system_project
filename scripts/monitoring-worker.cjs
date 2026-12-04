const http=require('node:http');
const {PrismaClient}=require('@prisma/client');
const {probe}=require('./monitoring-network.cjs');
const prisma=new PrismaClient();
const interval=60000;
let stopping=false;
let wake;
const spaceCache=new Map();
function docker(path){return new Promise((resolve,reject)=>{
 const req=http.get({socketPath:process.env.MONITOR_DOCKER_SOCKET||'/var/run/docker.sock',path},res=>{
  let data='';res.setEncoding('utf8');res.on('data',chunk=>{data+=chunk;if(data.length>16*1024*1024)req.destroy(Error('response too large'));});
  res.on('error',reject);res.on('end',()=>{try{if(res.statusCode!==200)throw Error('Docker HTTP '+res.statusCode);resolve(JSON.parse(data));}catch(e){reject(e);}});
 }); const timer=setTimeout(()=>req.destroy(Error('Docker timeout')),15000);req.on('close',()=>clearTimeout(timer));req.on('error',reject);
});}
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
function host(raw){return new URL(raw).hostname.toLowerCase().replace(/\.$/,'');}
async function containerMetrics(raw,containers){
 if(!containers)return {discovery:'UNAVAILABLE'};
 const matches=containers.filter(c=>c.Labels?.['monitoring.enabled']==='true'&&c.Labels?.['monitoring.domain']?.trim().toLowerCase().replace(/\.$/,'')===host(raw));
 if(matches.length!==1)return {discovery:matches.length?'AMBIGUOUS':'NOT_FOUND'};
 const c=matches[0];const result={discovery:'MATCHED',containerName:c.Names?.[0]?.replace(/^\//,'')||null,containerImage:c.Image||null,containerState:c.State||null};
 try{
  const cached=spaceCache.get(c.Id); const measure=!cached||Date.now()-cached.time>=300000;
  const info=await docker('/containers/'+encodeURIComponent(c.Id)+'/json'+(measure?'?size=true':''));
  const started=new Date(info.State?.StartedAt); if(Number.isFinite(started.getTime())&&started.getUTCFullYear()>1970)result.containerStartedAt=started;
  if(measure)spaceCache.set(c.Id,{time:Date.now(),bytes:finite(info.SizeRootFs),writable:finite(info.SizeRw)});
  result.storageBytes=spaceCache.get(c.Id)?.bytes??null;
  result.writableBytes=spaceCache.get(c.Id)?.writable??null;
  if(c.State==='running'){
   const s=await docker('/containers/'+encodeURIComponent(c.Id)+'/stats?stream=false');
   const cpu=s.cpu_stats, prev=s.precpu_stats;
   const delta=cpu?.cpu_usage?.total_usage-prev?.cpu_usage?.total_usage;
   const system=cpu?.system_cpu_usage-prev?.system_cpu_usage;
   const cores=cpu?.online_cpus||cpu?.cpu_usage?.percpu_usage?.length;
   if(delta>=0&&system>0&&cores>0)result.cpuPercent=finite(delta/system*cores*100);
   const m=s.memory_stats;const cache=m?.stats?.total_inactive_file??m?.stats?.inactive_file??0;
   result.memoryBytes=finite(Math.max(0,m?.usage-cache));result.memoryLimitBytes=finite(m?.limit);
  }
 }catch(e){console.warn('Container metric unavailable:',e.message);}
 return result;
}
async function cycle(){
 const sites=await prisma.managedWebsite.findMany({where:{status:{not:'ARCHIVED'}},select:{id:true,url:true}});
 let containers=null;try{containers=await docker('/containers/json?all=true');}catch(e){console.warn('Docker discovery unavailable:',e.message);}
 if(containers){const ids=new Set(containers.map(c=>c.Id));for(const id of spaceCache.keys())if(!ids.has(id))spaceCache.delete(id);}
 // Bounded concurrency; independent HTTP checks and Docker discovery.
 for(let i=0;i<sites.length&&!stopping;i+=4){await Promise.all(sites.slice(i,i+4).map(async site=>{
  try{const metrics=await containerMetrics(site.url,containers);
   const web=await probe(site.url,metrics.discovery==='MATCHED');
   await prisma.websiteMetric.create({data:{websiteId:site.id,url:site.url,...web,...metrics}});
  }catch(e){console.warn('Sample failed:',site.id,e.message);}
 }));}
 await prisma.websiteMetric.deleteMany({where:{recordedAt:{lt:new Date(Date.now()-30*86400000)}}});
}
async function main(){while(!stopping){const start=Date.now();try{await cycle();}catch(e){console.error('Monitoring cycle failed:',e.message);}if(!stopping)await new Promise(r=>{const timer=setTimeout(()=>{wake=null;r();},Math.max(1000,interval-(Date.now()-start)));wake=()=>{clearTimeout(timer);wake=null;r();};});}await prisma.$disconnect();}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{stopping=true;wake?.();});
main().catch(e=>{console.error(e);process.exitCode=1;});
