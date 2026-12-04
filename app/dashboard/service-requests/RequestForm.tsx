'use client';
import { useState } from 'react';
import { serviceCategories, cloudDurations } from '@/lib/service-requests';
import { cloudOS, demoContainerPlans } from '@/lib/cloud-containers';
import { sendServiceRequest } from './actions';
const field = 'w-full rounded-lg border border-line bg-surface p-3 text-ink';
export default function RequestForm({clientName,email,demo,initialCloud}:{clientName:string;email:string;demo:boolean;initialCloud:boolean}) {
 const [category,setCategory]=useState(initialCloud?'Cloud containers':'');
 return <form action={sendServiceRequest} className="bg-surface border border-line rounded-xl p-6 space-y-4 mb-8">
 <h2 className="text-lg font-bold">New message</h2>
 <p className="text-sm text-muted break-words">From: {clientName} · {email}<br/>To: Acme Web Studio support</p>
 <label className="block">Service category<select name="category" required value={category} onChange={e=>setCategory(e.target.value)} className={field}><option value="" disabled>Select a service</option>{serviceCategories.map(c=><option key={c}>{c}</option>)}</select></label>
 {category==='Cloud containers' && <div className="space-y-4 border border-line rounded-lg p-4">
 <label className="block">Operating system<select name="cloudOS" required defaultValue="" className={field}><option value="" disabled>Select OS</option>{cloudOS.map(os=><option key={os}>{os}</option>)}</select></label>
 <fieldset className="space-y-2"><legend>Package</legend>{demoContainerPlans.map(p=><label key={p.name} className="block border border-line rounded-lg p-3"><input type="radio" name="cloudPlan" value={p.name} required className="mr-2"/>{p.name}{demo&&<span className="block text-sm text-muted">Demo only: {p.demoCpu} vCPU · {p.demoRam} GB RAM · {p.demoDisk} GB storage target</span>}<span className="block text-sm text-muted">Actual lab limits: {p.cpuMillicores/1000} vCPU · {p.memoryMiB} MiB RAM · {p.workspaceMiB} MiB temporary workspace</span></label>)}</fieldset>
 <label className="block">Access duration<select name="cloudDays" defaultValue="30" required className={field}>{cloudDurations.map(d=><option key={d} value={d}>{d} days</option>)}</select></label>
 <p className="text-sm text-muted">Manual approval; no payment or persistent storage included.</p></div>}
 <label className="block">Subject<input name="subject" required maxLength={120} className={field} placeholder="What do you need help with?"/></label>
 <label className="block">Message<textarea name="message" required maxLength={5000} rows={6} className={field} placeholder="Describe your request. Do not include passwords or payment credentials."/></label>
 <button className="bg-accent text-white rounded-lg px-5 py-3 font-semibold">Send request</button></form>;
}
