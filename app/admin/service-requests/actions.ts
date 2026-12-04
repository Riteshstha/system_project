'use server';

import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { replySchema, requestedPlan } from '@/lib/service-requests';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { assignmentSchema } from '@/lib/cloud-containers';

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
    if(!parsed.success) return false;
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
