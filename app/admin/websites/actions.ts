'use server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
const schema = z.object({clientId:z.string().min(1),name:z.string().trim().min(1).max(120),url:z.string().max(2048).url().refine(v=>{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}),provider:z.string().trim().max(120),status:z.enum(['ACTIVE','MAINTENANCE','ARCHIVED']),renewalDate:z.string().refine(v=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))))});
export async function saveWebsite(form:FormData){
 const admin=await requireAdmin();
 const parsed=schema.safeParse(Object.fromEntries(form));
 if(!parsed.success) redirect('/admin/websites?error=invalid');
 const {renewalDate,...values}=parsed.data;
 const client=await prisma.client.findUnique({where:{id:values.clientId},select:{roles:true,status:true}});
 if(!client||client.roles!=='CLIENT'||client.status==='DEACTIVATED') redirect('/admin/websites?error=client');
 const id=String(form.get('id')||'');
 const data={...values,renewalDate:renewalDate?new Date(renewalDate+'T00:00:00Z'):null};
 await prisma.$transaction(async tx=>{
 // Ownership is immutable after assignment to protect historical requests.
 if(id){const previous=await tx.managedWebsite.findUnique({where:{id,clientId:values.clientId},select:{url:true}});if(previous&&previous.url!==values.url)await tx.websiteMetric.deleteMany({where:{websiteId:id}});}
 const site=id?await tx.managedWebsite.update({where:{id,clientId:values.clientId},data}):await tx.managedWebsite.create({data});
 await tx.auditLog.create({data:{actorEmail:admin.client.email,clientId:admin.client.id,action:id?'UPDATE':'CREATE',entity:'ManagedWebsite',entityId:site.id}});
 });
 revalidatePath('/dashboard/website');revalidatePath('/admin/websites');redirect('/admin/websites?saved=1');
}
export async function replyToWebsiteRequest(form:FormData){
 const admin=await requireAdmin();
 const p=z.object({id:z.string().min(1),status:z.enum(['PENDING','IN_PROGRESS','COMPLETED','REJECTED']),response:z.string().trim().max(2000)}).safeParse(Object.fromEntries(form));
 if(!p.success) redirect('/admin/websites?error=invalid');
 const {id,...data}=p.data;
 await prisma.$transaction(async tx=>{await tx.websiteChangeRequest.update({where:{id},data});await tx.auditLog.create({data:{actorEmail:admin.client.email,clientId:admin.client.id,action:'UPDATE',entity:'WebsiteChangeRequest',entityId:id}});});
 revalidatePath('/dashboard/website');revalidatePath('/admin/websites');
}
