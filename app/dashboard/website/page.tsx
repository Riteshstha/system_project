import WebsiteMonitoring from '@/components/WebsiteMonitoring';
import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/session';
import { requestWebsiteChange } from './actions';
import DashboardLayout from '../DashboardLayout';

export const metadata: Metadata = {
  title: 'Website Status — Acme Web Studio',
};

export default async function WebsiteStatusPage({searchParams}:{searchParams:{sent?:string,error?:string}}) {
  const session = await requireSession();
  const client = session.client;

  const sites = await prisma.managedWebsite.findMany({where:{clientId:client.id,status:{not:"ARCHIVED"}},include:{requests:{orderBy:{createdAt:"desc"}}},orderBy:{createdAt:"desc"}});
  const orders = await prisma.order.findMany({
    where: { clientId: client.id },
    include: { package: true },
    orderBy: { createdAt: 'desc' },
  });

  const readyOrders = orders.filter((o) => o.status === 'READY' || o.status === 'ACTIVE');

  return (
    <DashboardLayout clientName={client.name}>
      <h1 className="text-2xl font-bold text-ink mb-6">My Websites</h1>
      {searchParams.sent && <p role="status" className="text-accent mb-4">Change request sent.</p>}
      {searchParams.error && <p role="alert" className="text-error mb-4">Unable to submit request. Check your details.</p>}
      {sites.map(site => <section key={site.id} className="bg-surface border border-line rounded-2xl p-6 mb-6 space-y-4">
        <div className="rounded-xl bg-sky-50 p-6 border border-sky-200"><p className="text-xs uppercase text-sky-700">Externally hosted website</p><h2 className="text-2xl font-bold text-ink mt-2">{site.name}</h2><p className="break-all text-muted">{site.url}</p></div>
        <p className="text-sm">Service status: {site.status} (set by administrator)</p><p className="text-sm">Hosting: {site.provider || "Not specified"}</p><p className="text-sm">Renewal: {site.renewalDate?.toISOString().slice(0,10) || "Not scheduled"}</p>
        <a href={site.url} target="_blank" rel="noopener noreferrer" className="inline-block bg-accent text-white rounded-lg px-5 py-3">Visit live website ↗</a>
        <WebsiteMonitoring websiteId={site.id} url={site.url}/>
        <details className="border border-line rounded-xl p-4"><summary className="cursor-pointer font-semibold">Request changes</summary><form action={requestWebsiteChange} className="mt-3 space-y-3"><input type="hidden" name="websiteId" value={site.id}/><textarea required name="details" maxLength={2000} rows={4} placeholder="Describe the changes you need" className="w-full border border-line rounded-lg p-3"/><button className="bg-accent text-white rounded-lg px-4 py-2">Send request</button></form></details>
        {site.requests.map(r=><div key={r.id} className="border border-line rounded-lg p-4"><p className="text-xs text-muted">{r.status} · {r.createdAt.toLocaleDateString()}</p><p className="whitespace-pre-wrap break-words">{r.details}</p>{r.response&&<p className="mt-2 text-accent whitespace-pre-wrap break-words">Reply: {r.response}</p>}</div>)}
      </section>)}

      {readyOrders.length === 0 && sites.length === 0 ? (
        <div className="bg-surface rounded-xl border border-line shadow-sm p-12 text-center">
          <p className="text-subtle">
            No websites are ready yet. Your site will appear here once our team
            completes the design and launches it.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {readyOrders.map((order) => (
            <div
              key={order.id}
              className="bg-surface rounded-xl border border-line shadow-sm p-6"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-ink">{order.package.name}</h3>
                  <p className="text-sm text-subtle">
                    Order #{order.id.slice(0, 8)} ·{' '}
                    {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-1 rounded-full ${
                    order.status === 'ACTIVE'
                      ? 'bg-success-soft text-success'
                      : 'bg-cyan-100 text-cyan-700'
                  }`}
                >
                  {order.status}
                </span>
              </div>
              <div className="mt-4 flex gap-3">
                {order.websiteUrl ? <a href={order.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-sm bg-accent text-white px-4 py-2 rounded-lg">View live site</a> : <span className="text-sm text-muted">Live URL not assigned</span>}
                {order.adminUrl && <a href={order.adminUrl} target="_blank" rel="noopener noreferrer" className="text-sm border border-line px-4 py-2 rounded-lg">Website admin panel</a>}
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}