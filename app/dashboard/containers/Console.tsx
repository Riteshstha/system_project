'use client';
import { useState } from 'react';
export default function Console({id}:{id:string}) {
  const [command,setCommand]=useState(''); const [output,setOutput]=useState(''); const [busy,setBusy]=useState(false);
  async function run(e:React.FormEvent) {
    e.preventDefault(); if(busy||!command.trim())return; setBusy(true);setOutput('Running…');
    try {const r=await fetch('/api/containers/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,command})});const data=await r.json();setOutput(r.ok?`${data.output||'(no output)'}\n[exit: ${data.exitCode}]`:data.error||'Command failed.');} catch {setOutput('Connection failed.');} finally {setBusy(false);}
  }
  return <form onSubmit={run} className="space-y-2"><label className="block">Command<input value={command} onChange={e=>setCommand(e.target.value)} maxLength={2048} required placeholder="pwd" className="w-full border border-line rounded-lg p-2"/></label><button disabled={busy} className="bg-accent text-white px-4 py-2 rounded-lg">{busy?'Running…':'Run command'}</button><pre aria-live="polite" className="bg-black text-white rounded-lg p-3 whitespace-pre-wrap break-all max-h-80 overflow-auto">{output||'Console ready. Commands run in /workspace.'}</pre></form>;
}
