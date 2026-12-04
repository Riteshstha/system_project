'use server';

import { requireSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { requestSchema } from '@/lib/service-requests';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function sendServiceRequest(form: FormData) {
  const { client } = await requireSession();
  if (client.roles !== 'CLIENT') redirect('/dashboard');
  const parsed = requestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/dashboard/service-requests?error=invalid');
  // Serialize submissions for this client; rate limit persists across restarts.
  const result = await prisma.$transaction(async tx => {
    const active = await tx.$queryRaw<{id: string}[]>`SELECT id FROM "Client" WHERE id = ${client.id} AND status = 'ACTIVE' AND roles = 'CLIENT' FOR UPDATE`;
    if (!active.length) return 'invalid';
    const recent = await tx.serviceRequest.count({where: {clientId: client.id, createdAt: {gte: new Date(Date.now() - 15 * 60 * 1000)}}});
    if (recent >= 5) return 'limit';
    await tx.serviceRequest.create({data: {...parsed.data, clientId: client.id}});
    return 'sent';
  });
  if (result !== 'sent') redirect(`/dashboard/service-requests?error=${result}`);
  revalidatePath('/admin/service-requests');
  revalidatePath('/dashboard/service-requests');
  redirect('/dashboard/service-requests?sent=1');
}
