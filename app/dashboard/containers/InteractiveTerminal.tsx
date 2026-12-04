'use client';
import { useEffect, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
export default function InteractiveTerminal({id, fullPage = false}:{id:string; fullPage?:boolean}) {
  const mount = useRef<HTMLDivElement>(null);
  const [active,setActive] = useState(false);
  const [status,setStatus] = useState('Disconnected');
  useEffect(() => {
    if (!active) return;
    let stopped = false, term:Terminal|undefined, timer:ReturnType<typeof setTimeout>|undefined, observer:ResizeObserver|undefined;
    let queue:number[] = [];
    const nonce = crypto.randomUUID();
    const request = async (action:string, bytes:number[] = []) => {
      const response = await fetch('/api/containers/terminal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,nonce,action,input:btoa(String.fromCharCode(...bytes)),rows:Math.max(5,Math.min(120,term?.rows||24)),cols:Math.max(20,Math.min(300,term?.cols||80))}),signal:AbortSignal.timeout(10000)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error||'Terminal unavailable');
      return data;
    };
    const finish = (message:string) => { if (!stopped) {setStatus(message);setActive(false);} };
    const tick = async (action:string) => {
      if (stopped) return;
      try {
        const data = await request(action,queue.slice(0,2048));
        if (stopped) return;
        queue.splice(0,data.written||0);
        if (data.output) term?.write(Uint8Array.from(atob(data.output),c=>c.charCodeAt(0)));
        if (data.closed) return finish('Session ended. Reconnect to open a new shell.');
        setStatus('Connected');
        timer=setTimeout(()=>void tick('poll'),300);
      } catch(e) {finish(e instanceof Error?e.message:'Connection failed');}
    };
    void (async()=>{
      try {
        const [{Terminal},{FitAddon}] = await Promise.all([import('@xterm/xterm'),import('@xterm/addon-fit')]);
        if (stopped || !mount.current) return;
        term=new Terminal({cursorBlink:true,scrollback:1000,theme:{background:'#10151b',foreground:'#e5e7eb'}});
        const fit=new FitAddon();term.loadAddon(fit);term.open(mount.current);fit.fit();term.focus();
        observer=new ResizeObserver(()=>fit.fit());observer.observe(mount.current);
        term.onData(data=>{const bytes=new TextEncoder().encode(data);if(queue.length+bytes.length<=8192)queue.push(...bytes);});
        await tick('open');
      } catch {finish('Unable to initialize terminal.');}
    })();
    return ()=>{stopped=true;clearTimeout(timer);observer?.disconnect();void request('close').catch(()=>{});term?.dispose();};
  },[active,id]);
  return <div className="space-y-2"><div className="flex gap-3 items-center"><button className="bg-accent text-white px-4 py-2 rounded-lg" onClick={()=>{setStatus(active?'Disconnected':'Connecting…');setActive(!active);}}>{active?'Disconnect':'Open terminal'}</button><span role="status">{status}</span></div><div ref={mount} className="rounded-lg overflow-hidden bg-black" style={{height:active?(fullPage?'calc(100dvh - 220px)':420):0, minHeight:active&&fullPage?240:0}}/><p className="text-sm text-muted">Private interactive pilot. Sessions expire after five minutes; no root, networking or permanent disk.</p></div>;
}
