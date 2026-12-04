'use server';

import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { replySchema } from '@/lib/service-requests';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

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
