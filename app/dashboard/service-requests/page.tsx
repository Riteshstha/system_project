import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { serviceStatusLabels, pageNumber } from '@/lib/service-requests';
import DashboardLayout from '../DashboardLayout';
import RequestForm from './RequestForm';
import { demoPlansEnabled } from '@/lib/cloud-containers';

export default async function ServiceRequestsPage({searchParams}: {searchParams: {sent?: string; error?: string; page?: string; category?: string}}) {
  const {client} = await requireSession();
  if (client.roles !== 'CLIENT') redirect('/dashboard');
  const page = pageNumber(searchParams.page);
  const rows = await prisma.serviceRequest.findMany({where: {clientId: client.id}, orderBy: [{createdAt: 'desc'}, {id: 'desc'}], skip: (page-1)*20, take: 21});
  return <DashboardLayout clientName={client.name}>
    <h1 className="text-2xl font-bold text-ink mb-2">Request Services</h1>
    <p className="text-muted mb-6">Send a message directly to our service team. Replies appear here.</p>
    {searchParams.sent && <p role="status" className="text-success mb-4">Your request has been sent.</p>}
    {searchParams.error && <p role="alert" className="text-error mb-4">{searchParams.error === 'limit' ? 'Too many requests. Please try again in 15 minutes.' : 'Check the request details and try again.'}</p>}
    <RequestForm clientName={client.name} email={client.email} demo={demoPlansEnabled()} initialCloud={searchParams.category === 'cloud'}/>
    <h2 className="text-xl font-bold mb-4">Sent requests</h2>
    {!rows.length && <p className="text-muted">No requests on this page.</p>}
    {rows.slice(0,20).map(r => <article key={r.id} className="bg-surface border border-line rounded-xl p-5 mb-4 space-y-2">
      <h3 className="font-bold break-words">{r.subject}</h3>
      <p className="text-sm text-muted">{r.category} · {serviceStatusLabels[r.status as keyof typeof serviceStatusLabels] || r.status} · {r.createdAt.toISOString().replace('T',' ').slice(0,16)} UTC</p>
      <p className="text-xs text-muted">Reference: {r.id}</p>
      {r.cloudOS && <p className="text-sm">{r.cloudOS} · {r.cloudPlan} · {r.cloudDays} days</p>}
      <p className="whitespace-pre-wrap break-words">{r.message}</p>
      {r.response && <div className="border-t border-line pt-3"><h4 className="font-semibold text-accent">Support reply</h4><p className="whitespace-pre-wrap break-words">{r.response}</p>{r.respondedAt && <p className="text-xs text-muted">{r.respondedAt.toISOString().replace('T',' ').slice(0,16)} UTC</p>}</div>}
    </article>)}
    <nav className="flex gap-4 text-accent" aria-label="Request pages">{page > 1 && <Link href={`/dashboard/service-requests?page=${page-1}`}>Previous</Link>}{rows.length > 20 && <Link href={`/dashboard/service-requests?page=${page+1}`}>Next</Link>}</nav>
  </DashboardLayout>;
}
