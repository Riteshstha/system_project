import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { cloudOS, brokerConfig, managedInstance, demoContainerPlans, demoPlansEnabled } from '@/lib/cloud-containers';
import AdminLayout from '../AdminLayout';
import { assignContainer, setContainerAccess } from './actions';
const field='w-full rounded-lg border border-line bg-surface p-2';
export default async function ContainersAdmin({searchParams}:{searchParams:{saved?:string;error?:string}}) {
  const {client}=await requireAdmin();
  const [clients, rows]=await Promise.all([prisma.client.findMany({where:{roles:'CLIENT',status:'ACTIVE'},select:{id:true,name:true,email:true},orderBy:{name:'asc'}}),prisma.cloudContainer.findMany({include:{client:{select:{name:true,email:true,status:true}}},orderBy:{createdAt:'desc'},take:100})]);
  return <AdminLayout adminName={client.name}><h1 className="text-2xl font-bold mb-3">Cloud Containers</h1>
    <p className="text-muted mb-4">Private lab pilot. Provision an isolated instance on the separate compute machine before assigning access. Purchase requests arrive in Service Requests.</p>
    <p className="mb-4">Compute gateway: {brokerConfig()?'Configured (connectivity not verified)':'Disabled — configure the gateway before enabling access'}</p>
    {searchParams.saved&&<p role="status">Assignment updated.</p>}{searchParams.error&&<p role="alert">Unable to save; verify client, instance key and expiry.</p>}
    <form action={assignContainer} className="bg-surface border border-line rounded-xl p-5 space-y-3 mb-6"><h2 className="font-bold">Assign pre-provisioned instance</h2>
      <label className="block">Client<select name="clientId" required className={field}><option value="">Select client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name} — {c.email}</option>)}</select></label>
      <label className="block">Instance key (from compute registry)<input name="instanceKey" required className={field} pattern="[a-z0-9][a-z0-9-]{7,63}"/></label>
      <label className="block">Name<input name="name" required maxLength={80} className={field}/></label>
      <label className="block">OS<select name="os" className={field}>{cloudOS.map(os=><option key={os}>{os}</option>)}</select></label>
      {demoPlansEnabled()&&<div className="text-sm border border-line rounded-lg p-3"><p className="font-bold">Private demo presets — use these actual limits in the compute registry and assignment.</p>{demoContainerPlans.map(p=><p key={p.name}>{p.name}: {p.cpuMillicores} millicores, {p.memoryMiB} MiB RAM, {p.workspaceMiB} MiB temporary workspace</p>)}</div>}
      <label className="block">CPU (millicores; 1000 = 1 vCPU)<input name="cpuMillicores" type="number" min={250} max={8000} defaultValue={250} required className={field}/></label>
      <label className="block">RAM (MiB)<input name="memoryMiB" type="number" min={128} max={16384} defaultValue={256} required className={field}/></label>
      <label className="block">Temporary workspace (MiB)<input name="workspaceMiB" type="number" min={16} max={2048} defaultValue={64} required className={field}/></label>
      <label className="block">Access days<input name="days" type="number" min={1} max={365} defaultValue={30} required className={field}/></label>
      <button className="bg-accent text-white px-4 py-2 rounded-lg">Create disabled assignment</button>
    </form><h2 className="text-xl font-bold mb-4">Assignments (latest 100)</h2>
    {rows.map(r=><article key={r.id} className="border border-line rounded-xl p-4 mb-3 space-y-2"><h3 className="font-bold">{r.name} · {r.os}</h3><p>{r.client.name} — {r.client.email} · {r.client.status}</p><p className="break-all">Instance: {r.instanceKey}</p><p>{r.cpuMillicores/1000} vCPU · {r.memoryMiB} MiB RAM · {r.workspaceMiB} MiB temporary workspace</p><p>Access: {r.enabled&&r.expiresAt>new Date()&&r.client.status==='ACTIVE'?'Enabled':'Disabled / expired'} · Expires {r.expiresAt.toISOString()}</p><form action={setContainerAccess} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={r.id}/><button name="action" value={r.enabled?'disable':'enable'} className="border rounded-lg p-2">{r.enabled?'Suspend console':'Enable console'}</button>{!managedInstance(r.instanceKey)&&<button name="action" value="renew" className="border rounded-lg p-2">Extend access 30 days</button>}</form></article>)}
  </AdminLayout>;
}
