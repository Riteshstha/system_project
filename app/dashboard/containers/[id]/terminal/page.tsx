import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { brokerConfig } from '@/lib/cloud-containers';
import InteractiveTerminal from '../../InteractiveTerminal';

export const dynamic = 'force-dynamic';

export default async function TerminalPage({params}:{params:{id:string}}) {
  const {client} = await requireSession();
  if (client.roles !== 'CLIENT' || client.status !== 'ACTIVE') redirect('/dashboard');
  const row = await prisma.cloudContainer.findFirst({where:{id:params.id,clientId:client.id}});
  if (!row) notFound();
  const available = row.enabled && row.expiresAt > new Date() && !!brokerConfig() &&
    row.instanceKey === process.env.CLOUD_TERMINAL_TEST_INSTANCE && !!process.env.CLOUD_CLIENT_ORIGIN;
  return <main className="min-h-screen p-4 md:p-6 space-y-3">
    <Link href="/dashboard/containers" className="text-sm underline">Back to Cloud Containers</Link>
    <h1 className="text-2xl font-bold">{row.name} · {row.os}</h1>
    <p className="text-sm text-muted">{row.cpuMillicores/1000} vCPU · {row.memoryMiB} MiB RAM · {row.workspaceMiB} MiB temporary workspace</p>
    {available ? <InteractiveTerminal id={row.id} fullPage/> : <p role="status">Terminal unavailable. Contact support.</p>}
  </main>;
}
