'use server';
import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { assignmentSchema, managedInstance } from '@/lib/cloud-containers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export async function assignContainer(form: FormData) {
  const {client: admin} = await requireAdmin();
  const parsed = assignmentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success || managedInstance(parsed.data.instanceKey)) redirect('/admin/containers?error=invalid');
  const {days, ...data} = parsed.data;
  const ok = await prisma.$transaction(async tx => {
    const client = await tx.client.findFirst({where: {id: data.clientId, status:'ACTIVE', roles:'CLIENT'}});
    if (!client || await tx.cloudContainer.findUnique({where:{instanceKey:data.instanceKey}})) return false;
    const row = await tx.cloudContainer.create({data:{...data, expiresAt:new Date(Date.now()+days*86400000)}});
    await tx.auditLog.create({data:{actorEmail:admin.email,clientId:admin.id,action:'CREATE',entity:'CloudContainer',entityId:row.id}});
    return true;
  }).catch(()=>false);
  if (!ok) redirect('/admin/containers?error=invalid');
  revalidatePath('/admin/containers'); redirect('/admin/containers?saved=1');
}
export async function setContainerAccess(form: FormData) {
  const {client: admin} = await requireAdmin();
  const id = form.get('id'), action = form.get('action');
  if (typeof id !== 'string' || !['enable','disable','renew'].includes(String(action))) redirect('/admin/containers?error=invalid');
  const ok = await prisma.$transaction(async tx=>{
    const row = await tx.cloudContainer.findUnique({where:{id},include:{client:true}});
    if (!row || (action==='renew' && managedInstance(row.instanceKey))) return false;
    if (action==='enable' && (row.client.status!=='ACTIVE'||row.client.roles!=='CLIENT'||row.expiresAt<=new Date())) return false;
    await tx.cloudContainer.update({where:{id},data:action==='renew'?{expiresAt:new Date(Math.max(Date.now(),row.expiresAt.getTime())+30*86400000)}:{enabled:action==='enable'}});
    await tx.auditLog.create({data:{actorEmail:admin.email,clientId:admin.id,action:'UPDATE',entity:'CloudContainer',entityId:id,detail:String(action)}});
    return true;
  });
  if (!ok) redirect('/admin/containers?error=invalid');
  revalidatePath('/admin/containers'); revalidatePath('/dashboard/containers'); redirect('/admin/containers?saved=1');
}
