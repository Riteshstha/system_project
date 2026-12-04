import { NextRequest, NextResponse } from 'next/server';
import { currentSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { brokerConfig, commandSchema } from '@/lib/cloud-containers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const fail=(error:string,status:number)=>NextResponse.json({error},{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:NextRequest){
  const session=await currentSession();if(!session||session.client.roles!=='CLIENT')return fail('Unauthorized.',401);
  // Exact configured browser origin, not a user-controlled forwarded host.
  let origin:string;try{origin=new URL(process.env.NEXT_PUBLIC_SITE_URL||'').origin;}catch{return fail('Console unavailable.',503);}
  if(req.headers.get('origin')!==origin||!req.headers.get('content-type')?.startsWith('application/json'))return fail('Forbidden.',403);
  const cfg=brokerConfig();if(!cfg)return fail('Compute gateway unavailable.',503);
  const raw=await req.text();if(raw.length>8192)return fail('Request too large.',413);
  let payload:unknown;try{payload=JSON.parse(raw);}catch{return fail('Invalid request.',400);}
  const parsed=commandSchema.safeParse(payload);if(!parsed.success)return fail('Invalid command.',400);
  const now=new Date(); const row=await prisma.$transaction(async tx=>{
    const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "Client" WHERE id=${session.client.id} AND status='ACTIVE' AND roles='CLIENT' FOR UPDATE`;
    if(!locked.length)return null;
    const current=await tx.cloudContainer.findFirst({where:{id:parsed.data.id,clientId:session.client.id,enabled:true,expiresAt:{gt:now}}});
    if(!current)return null;
    const recent=await tx.cloudContainer.findFirst({where:{clientId:session.client.id,lastCommandAt:{gt:new Date(now.getTime()-15000)}}});if(recent)return null;
    await tx.cloudContainer.update({where:{id:current.id},data:{lastCommandAt:now}});
    // Do not log command content, which may contain private information.
    await tx.auditLog.create({data:{actorEmail:session.client.email,clientId:session.client.id,action:'EXECUTE',entity:'CloudContainer',entityId:current.id}});
    return current;
  });
  if(!row)return fail('Access unavailable or command rate limit reached (15 seconds).',403);
  try{
    const res=await fetch(new URL('/command',cfg.url),{method:'POST',headers:{Authorization:`Bearer ${cfg.token}`,'Content-Type':'application/json'},body:JSON.stringify({key:row.instanceKey,command:parsed.data.command,cpuMillicores:row.cpuMillicores,memoryMiB:row.memoryMiB,workspaceMiB:row.workspaceMiB}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(14000)});
    if(!res.ok)return fail('Compute command refused or unavailable.',502);
    const data=await res.json();if(typeof data.output!=='string'||data.output.length>65536||!Number.isInteger(data.exitCode))return fail('Invalid compute response.',502);
    return NextResponse.json({output:data.output,exitCode:data.exitCode},{headers:{'Cache-Control':'no-store'}});
  }catch{return fail('Compute gateway unavailable.',502);}
}
