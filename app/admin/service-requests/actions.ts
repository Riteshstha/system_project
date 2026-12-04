'use server';

import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { replySchema, requestedPlan } from '@/lib/service-requests';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createHash } from 'node:crypto';
import { assignmentSchema, brokerConfig, autoProvisionEnabled, managedInstance } from '@/lib/cloud-containers';

export async function updateServiceRequest(form: FormData) {
  const admin = await requireAdmin();
  const parsed = replySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/admin/service-requests?error=invalid');
  const {id, status, response} = parsed.data;
  const found = await prisma.$transaction(async tx => {
    const previous = await tx.serviceRequest.findUnique({where: {id}, select: {response: true, respondedAt: true}});
    if (!previous) return false;
    const updated = await tx.serviceRequest.updateMany({where: {id}, data: {status, response: response || null, respondedAt: response ? (previous.response === response ? previous.respondedAt : new Date()) : null}});
    if (!updated.count) return false;
    await tx.auditLog.create({data: {actorEmail: admin.client.email, clientId: admin.client.id, action: 'UPDATE', entity: 'ServiceRequest', entityId: id}});
    return true;
  });
  if (!found) redirect('/admin/service-requests?error=invalid');
  revalidatePath('/dashboard/service-requests');
  revalidatePath('/admin/service-requests');
  redirect('/admin/service-requests?saved=1');
}

export async function approveCloudRequest(form: FormData) {
  const {client:admin}=await requireAdmin();
  const id=form.get('id');
  if(typeof id!=='string'||id.length>100) redirect('/admin/service-requests?error=invalid');
  const ok=await prisma.$transaction(async tx=>{
    const r=await tx.serviceRequest.findUnique({where:{id},include:{client:true}});
    if(!r||r.category!=='Cloud containers'||!['NEW','IN_PROGRESS'].includes(r.status)||r.client.roles!=='CLIENT'||r.client.status!=='ACTIVE') return false;
    const plan=requestedPlan(r.cloudPlan);
    if(!plan||!r.cloudDays||!r.cloudOS) return false;
    const parsed=assignmentSchema.safeParse({clientId:r.clientId,instanceKey:form.get('instanceKey'),name:form.get('name'),os:r.cloudOS,cpuMillicores:form.get('cpuMillicores'),memoryMiB:form.get('memoryMiB'),workspaceMiB:form.get('workspaceMiB'),days:r.cloudDays});
    if(!parsed.success || managedInstance(parsed.data.instanceKey)) return false;
    const {days,...data}=parsed.data;
    const claimed=await tx.serviceRequest.updateMany({where:{id,status:{in:['NEW','IN_PROGRESS']}},data:{status:'RESOLVED'}});
    if(!claimed.count) return false;
    const row=await tx.cloudContainer.create({data:{...data,serviceRequestId:id,enabled:false,expiresAt:new Date(Date.now()+days*86400000)}});
    await tx.auditLog.create({data:{actorEmail:admin.email,clientId:admin.id,action:'CREATE',entity:'CloudContainer',entityId:row.id,detail:'Approved service request '+id}});
    return true;
  }).catch(()=>false);
  if(!ok) redirect('/admin/service-requests?error=invalid');
  for(const path of ['/admin/service-requests','/admin/containers','/dashboard/service-requests','/dashboard/containers']) revalidatePath(path);
  redirect('/admin/service-requests?saved=1');
}

// Only an authenticated administrator may initiate provisioning. The gateway
// independently derives resource limits from its own fixed package table.
export async function provisionCloudRequest(form: FormData) {
  const {client:admin}=await requireAdmin();
  const id=form.get('id');
  const cfg=brokerConfig();
  if(typeof id!=='string'||id.length>100||!cfg||!autoProvisionEnabled()) redirect('/admin/service-requests?error=provision');
  const r=await prisma.serviceRequest.findUnique({where:{id},include:{client:true,cloudAssignment:true}});
  if(!r||r.cloudAssignment||r.category!=='Cloud containers'||!['NEW','IN_PROGRESS'].includes(r.status)||r.client.roles!=='CLIENT'||r.client.status!=='ACTIVE') redirect('/admin/service-requests?error=provision');
  const plan=requestedPlan(r.cloudPlan);
  const prefix=r.cloudOS==='Ubuntu'?'ubuntu':r.cloudOS==='Debian'?'debian':r.cloudOS==='Kali Linux'?'kali':null;
  if(!plan||!prefix||!r.cloudDays||![30,90,180,365].includes(r.cloudDays)) redirect('/admin/service-requests?error=provision');
  const key=prefix+'-'+createHash('sha256').update(id).digest('hex').slice(0,24);
  const parsed=assignmentSchema.safeParse({clientId:r.clientId,instanceKey:key,name:key,os:r.cloudOS,cpuMillicores:plan.cpuMillicores,memoryMiB:plan.memoryMiB,workspaceMiB:plan.workspaceMiB,days:r.cloudDays});
  if(!parsed.success) redirect('/admin/service-requests?error=provision');
  const {days,...data}=parsed.data;
  // Deterministic key means retries after a lost response reuse the same instance.
  const ok=await prisma.$transaction(async tx=>{
    const lock=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "ServiceRequest" WHERE id=${id} FOR UPDATE`;
    if(!lock.length) return false;
    const current=await tx.serviceRequest.findUnique({where:{id},include:{cloudAssignment:true,client:true}});
    if(!current||current.cloudAssignment||!['NEW','IN_PROGRESS'].includes(current.status)||current.client.status!=='ACTIVE'||current.client.roles!=='CLIENT'||current.cloudOS!==r.cloudOS||current.cloudPlan!==r.cloudPlan||current.cloudDays!==days) return false;
    const res=await fetch(new URL('/command',cfg.url),{method:'POST',headers:{Authorization:`Bearer ${cfg.token}`,'Content-Type':'application/json'},body:JSON.stringify({operation:'provision',key,os:r.cloudOS,plan:plan.name,days}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(45000)});
    if(!res.ok) return false;
    const result=await res.json();
    if(result.key!==key||!Number.isSafeInteger(result.expires)||result.expires*1000<=Date.now()||result.expires*1000>Date.now()+days*86400000+60000) return false;
    const row=await tx.cloudContainer.create({data:{...data,serviceRequestId:id,enabled:true,expiresAt:new Date(result.expires*1000)}});
    await tx.serviceRequest.update({where:{id},data:{status:'RESOLVED'}});
    await tx.auditLog.create({data:{actorEmail:admin.email,clientId:admin.id,action:'CREATE',entity:'CloudContainer',entityId:row.id,detail:'Automatic provisioning '+id}});
    return true;
  },{timeout:55000,maxWait:5000}).catch(()=>false);
  if(!ok) redirect('/admin/service-requests?error=provision');
  for(const path of ['/admin/service-requests','/admin/containers','/dashboard/service-requests','/dashboard/containers']) revalidatePath(path);
  redirect('/admin/service-requests?saved=1');
}
