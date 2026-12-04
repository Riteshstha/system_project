import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import DashboardLayout from '../DashboardLayout';
import Console from './Console';
import { brokerConfig, demoContainerPlans, demoPlansEnabled } from '@/lib/cloud-containers';
export default async function ContainersClient(){
 const {client}=await requireSession();if(client.roles!=='CLIENT')redirect('/dashboard');
 const rows=await prisma.cloudContainer.findMany({where:{clientId:client.id},orderBy:{createdAt:'desc'}});
 return <DashboardLayout clientName={client.name}><h1 className="text-2xl font-bold mb-3">Cloud Containers</h1><p className="text-muted mb-4">Private Linux lab environments. Request Ubuntu, Debian or Kali Linux and discuss your package with the service team.</p><Link href="/dashboard/service-requests?category=cloud" className="inline-block bg-accent text-white px-4 py-2 rounded-lg mb-6">Request a container</Link>
 {demoPlansEnabled()&&<section className="border border-line rounded-xl p-4 mb-6"><h2 className="font-bold text-lg">Demo packages — private UI test only</h2><p className="text-sm text-muted mb-3">Illustrative package specifications, not provisioned resources or offers for purchase. Actual enforced limits are shown below each assigned container.</p><div className="grid gap-3 md:grid-cols-3">{demoContainerPlans.map(p=><article key={p.name} className="border border-line rounded-xl p-4 space-y-2"><h3 className="font-bold">{p.name}</h3><p className="text-xl font-bold">{p.demoCpu} vCPU</p><p>{p.demoRam} GB RAM · {p.demoDisk} GB storage</p><p>Browser CLI (demo)</p><p className="text-sm text-muted">Lab limits: {p.cpuMillicores/1000} vCPU · {p.memoryMiB} MiB RAM · {p.workspaceMiB} MiB temporary workspace. No persistent disk.</p></article>)}</div></section>}
 {!rows.length&&<p>No containers assigned yet.</p>}{rows.map(r=><article key={r.id} className="border border-line rounded-xl p-5 mb-5 space-y-3"><h2 className="font-bold text-lg">{r.name} · {r.os}</h2><p>{r.cpuMillicores/1000} vCPU · {r.memoryMiB} MiB RAM · {r.workspaceMiB} MiB temporary workspace</p><p>Access expires {r.expiresAt.toISOString().slice(0,10)} UTC</p>{r.enabled&&r.expiresAt>new Date()&&brokerConfig()?r.instanceKey===process.env.CLOUD_TERMINAL_TEST_INSTANCE&&process.env.CLOUD_CLIENT_ORIGIN?<Link href={`/dashboard/containers/${encodeURIComponent(r.id)}/terminal`} className="inline-block bg-accent text-white px-4 py-2 rounded-lg">Open terminal</Link>:<><p className="text-sm text-muted">One command at a time. No interactive programs, public networking or durable storage. Shell state does not persist between commands.</p><Console id={r.id}/></>:<p>Console unavailable. Contact support.</p>}</article>)}
 </DashboardLayout>;
}
