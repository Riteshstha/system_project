import Link from 'next/link';
import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { serviceStatuses, serviceStatusLabels, pageNumber, requestedPlan } from '@/lib/service-requests';
import AdminLayout from '../AdminLayout';
import { updateServiceRequest, approveCloudRequest, provisionCloudRequest } from './actions';

import { autoProvisionEnabled } from '@/lib/cloud-containers';

const field = 'w-full rounded-lg border border-line bg-surface p-3 text-ink';
export default async function ServiceInbox({searchParams}: {searchParams: {saved?: string; error?: string; status?: string; page?: string}}) {
  const {client} = await requireAdmin();
  const page = pageNumber(searchParams.page);
  const status = serviceStatuses.find(s => s === searchParams.status);
  const [rows, newCount] = await Promise.all([
    prisma.serviceRequest.findMany({where: status ? {status} : {}, include: {cloudAssignment: {select:{id:true,name:true}}, client: {select: {id: true, name: true, email: true, phone: true, status: true}}}, orderBy: [{createdAt: 'desc'}, {id: 'desc'}], skip: (page-1)*20, take: 21}),
    prisma.serviceRequest.count({where: {status: 'NEW'}}),
  ]);
  return <AdminLayout adminName={client.name}>
    <h1 className="text-2xl font-bold text-ink mb-2">Service Requests</h1>
    <p className="text-muted mb-4">Client inbox · {newCount} new requests</p>
    {searchParams.saved && <p role="status" className="text-success mb-4">Request updated.</p>}
    {searchParams.error && <p role="alert" className="text-error mb-4">{searchParams.error==='provision'?'Provisioning failed or is disabled. Check the compute gateway, approved images and capacity; retry this same request.':'Unable to update this request.'}</p>}
    <nav aria-label="Filter requests" className="flex flex-wrap gap-3 mb-6">
      <Link href="/admin/service-requests" className={!status ? 'font-bold text-accent' : 'text-muted'}>All</Link>
      {serviceStatuses.map(s => <Link key={s} href={`/admin/service-requests?status=${s}`} className={status === s ? 'font-bold text-accent' : 'text-muted'}>{serviceStatusLabels[s]}</Link>)}
    </nav>
    {!rows.length && <p className="text-muted">No requests on this page.</p>}
    {rows.slice(0,20).map(r => <article key={r.id} className="bg-surface border border-line rounded-xl p-6 mb-4 space-y-3">
      <h2 className="text-lg font-bold break-words">{r.subject}</h2>
      <p className="text-sm text-muted">{r.category} · {serviceStatusLabels[r.status as keyof typeof serviceStatusLabels] || r.status} · {r.createdAt.toISOString().replace('T',' ').slice(0,16)} UTC</p>
      <div className="border border-line rounded-lg p-3 text-sm break-words"><p className="font-semibold">From: {r.client.name}</p><p>Email: {r.client.email}</p><p>Phone: {r.client.phone || 'Not provided'}</p><p>Account: {r.client.status} · {r.client.id}</p><p>Reference: {r.id}</p></div>
      <p className="whitespace-pre-wrap break-words">{r.message}</p>
      {r.category === 'Cloud containers' && <div className="border border-line rounded-lg p-4 space-y-2">
        {r.cloudOS && r.cloudPlan && r.cloudDays ? <><p>Requested: {r.cloudOS} · {r.cloudPlan} · {r.cloudDays} days</p><p className="text-sm text-muted">Default lab limits: {requestedPlan(r.cloudPlan)?.cpuMillicores} millicores · {requestedPlan(r.cloudPlan)?.memoryMiB} MiB RAM · {requestedPlan(r.cloudPlan)?.workspaceMiB} MiB workspace</p></> : <p>Legacy request — ask client for OS and package or assign manually.</p>}
        {r.cloudAssignment ? <p>Assigned: {r.cloudAssignment.name} · <Link className="text-accent" href="/admin/containers">Manage access</Link></p> : r.cloudOS && requestedPlan(r.cloudPlan) && r.cloudDays && r.client.status === 'ACTIVE' && ['NEW','IN_PROGRESS'].includes(r.status) && (autoProvisionEnabled() ? <form action={provisionCloudRequest}><input type="hidden" name="id" value={r.id}/><button className="bg-accent text-white rounded-lg px-5 py-2">Approve &amp; Provision</button><p className="text-sm text-muted">Creates and enables an isolated lab instance using the requested package.</p></form> : <form action={approveCloudRequest} className="space-y-2">
          <input type="hidden" name="id" value={r.id}/><p className="text-sm text-muted">Provision the instance on the separate compute machine first. Enter the exact registered resource limits; the requested OS and duration are preserved. Assignment is created disabled.</p>
          <label className="block">Instance key<input name="instanceKey" required pattern="[a-z0-9][a-z0-9-]{7,63}" className={field}/></label>
          <label className="block">Container name<input name="name" required maxLength={80} className={field}/></label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="block">CPU (millicores)<input type="number" name="cpuMillicores" required min={250} max={8000} step={1} defaultValue={requestedPlan(r.cloudPlan)?.cpuMillicores} className={field}/></label>
            <label className="block">RAM (MiB)<input type="number" name="memoryMiB" required min={128} max={16384} step={1} defaultValue={requestedPlan(r.cloudPlan)?.memoryMiB} className={field}/></label>
            <label className="block">Workspace (MiB)<input type="number" name="workspaceMiB" required min={16} max={2048} step={1} defaultValue={requestedPlan(r.cloudPlan)?.workspaceMiB} className={field}/></label>
          </div>
          <button className="bg-accent text-white rounded-lg px-5 py-2">Approve &amp; Assign Container</button>
        </form>)}
      </div>}
      <form action={updateServiceRequest} className="border-t border-line pt-4 space-y-3">
        <input type="hidden" name="id" value={r.id}/>
        <label className="block">Status<select name="status" defaultValue={r.status} className={field}>{serviceStatuses.map(s => <option key={s} value={s}>{serviceStatusLabels[s]}</option>)}</select></label>
        <label className="block">Reply to client<textarea name="response" defaultValue={r.response || ''} maxLength={5000} rows={4} className={field} placeholder="Write your response. Saving replaces the previous reply."/></label>
        <button className="bg-accent text-white rounded-lg px-5 py-2 font-semibold">Save status and reply</button>
      </form>
    </article>)}
    <nav aria-label="Inbox pages" className="flex gap-4 text-accent">{page > 1 && <Link href={`/admin/service-requests?page=${page-1}${status ? `&status=${status}` : ''}`}>Previous</Link>}{rows.length > 20 && <Link href={`/admin/service-requests?page=${page+1}${status ? `&status=${status}` : ''}`}>Next</Link>}</nav>
  </AdminLayout>;
}
