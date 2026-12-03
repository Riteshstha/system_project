'use server';
import { requireSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
export async function requestWebsiteChange(form:FormData){
 const {client}=await requireSession();
 const id=String(form.get('websiteId')||'');const details=String(form.get('details')||'').trim();
 if(!details||details.length>2000) redirect('/dashboard/website?error=invalid');
 const site=await prisma.managedWebsite.findFirst({where:{id,clientId:client.id,status:{not:'ARCHIVED'}},select:{id:true}});
 if(!site) redirect('/dashboard/website?error=invalid');
 await prisma.websiteChangeRequest.create({data:{websiteId:site.id,details}});
 revalidatePath('/admin/websites');revalidatePath('/dashboard/website');redirect('/dashboard/website?sent=1');
}
