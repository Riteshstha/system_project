import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { currentSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { brokerConfig } from '@/lib/cloud-containers';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {'Cache-Control':'no-store'};
const fail = (error:string,status:number) => NextResponse.json({error},{status,headers});
const schema = z.object({id:z.string().min(1).max(100), nonce:z.string().uuid(), action:z.enum(['open','poll','close']), input:z.string().max(2732).regex(/^[A-Za-z0-9+/]*={0,2}$/).default(''), rows:z.number().int().min(5).max(120), cols:z.number().int().min(20).max(300)});
export async function POST(req:NextRequest) {
  const origin = process.env.CLOUD_CLIENT_ORIGIN;
  if (!origin || req.headers.get('origin') !== origin || !req.headers.get('content-type')?.startsWith('application/json')) return fail('Forbidden.',403);
  const session = await currentSession();
  if (!session || session.client.roles !== 'CLIENT') return fail('Unauthorized.',401);
  const cfg = brokerConfig();
  if (!cfg || !process.env.CLOUD_TERMINAL_TEST_INSTANCE) return fail('Terminal pilot disabled.',503);
  const raw = await req.text();
  if (raw.length > 8192) return fail('Request too large.',413);
  let parsed; try { parsed = schema.parse(JSON.parse(raw)); } catch { return fail('Invalid request.',400); }
  const row = await prisma.cloudContainer.findFirst({where:{id:parsed.id,clientId:session.client.id,enabled:true,expiresAt:{gt:new Date()},instanceKey:process.env.CLOUD_TERMINAL_TEST_INSTANCE,client:{status:'ACTIVE',roles:'CLIENT'}}});
  if (!row) return fail('Access unavailable.',403);
  if (parsed.action === 'open') {
    await prisma.auditLog.create({data:{actorEmail:session.client.email,clientId:session.client.id,action:'EXECUTE',entity:'CloudContainer',entityId:row.id}});
  }
  try {
    const res = await fetch(new URL('/command',cfg.url),{method:'POST',headers:{Authorization:`Bearer ${cfg.token}`,'Content-Type':'application/json'},body:JSON.stringify({key:row.instanceKey,cpuMillicores:row.cpuMillicores,memoryMiB:row.memoryMiB,workspaceMiB:row.workspaceMiB,terminal:parsed.action,input:parsed.input,rows:parsed.rows,cols:parsed.cols,owner:createHash('sha256').update(session.id+':'+row.id+':'+parsed.nonce).digest('hex')}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!res.ok) return fail('Terminal unavailable or already in use.',502);
    const data = await res.json();
    if (typeof data.output !== 'string' || data.output.length > 22000 || typeof data.closed !== 'boolean' || (!data.closed && (!Number.isInteger(data.written) || data.written < 0 || data.written > 2048))) return fail('Invalid gateway response.',502);
    return NextResponse.json(data,{headers});
  } catch { return fail('Gateway unavailable.',502); }
}
