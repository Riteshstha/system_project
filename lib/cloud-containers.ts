import { z } from 'zod';
export const cloudOS = ['Ubuntu', 'Debian', 'Kali Linux'] as const;
export const assignmentSchema = z.object({
  clientId: z.string().min(1).max(100), instanceKey: z.string().regex(/^[a-z0-9][a-z0-9-]{7,63}$/),
  name: z.string().trim().min(1).max(80), os: z.enum(cloudOS),
  cpuMillicores: z.coerce.number().int().min(250).max(8000),
  memoryMiB: z.coerce.number().int().min(128).max(16384),
  workspaceMiB: z.coerce.number().int().min(16).max(2048),
  days: z.coerce.number().int().min(1).max(365),
});
export const commandSchema = z.object({id: z.string().min(1).max(100), command: z.string().trim().min(1).max(2048)});
export function brokerConfig() {
  const endpoint = process.env.CLOUD_BROKER_URL;
  const token = process.env.CLOUD_BROKER_TOKEN;
  if (!endpoint || !token || token.length < 32) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    return {url, token};
  } catch { return null; }
}

// Presentation-only fixtures for the private lab; never used by the command gateway.
export const demoContainerPlans = [
  {name:'Basic', demoCpu:1, demoRam:1, demoDisk:2, cpuMillicores:250, memoryMiB:256, workspaceMiB:64},
  {name:'Standard', demoCpu:2, demoRam:2, demoDisk:5, cpuMillicores:500, memoryMiB:512, workspaceMiB:128},
  {name:'Premium', demoCpu:4, demoRam:4, demoDisk:10, cpuMillicores:1000, memoryMiB:1024, workspaceMiB:256},
] as const;
export function demoPlansEnabled() { return process.env.CLOUD_DEMO_PLANS === 'true'; }

export function autoProvisionEnabled() { return process.env.CLOUD_AUTO_PROVISION === 'true'; }
export function managedInstance(key:string) { return /^(ubuntu|debian|kali)-[0-9a-f]{24}$/.test(key); }
export function terminalEnabled(key:string) {
  return !!process.env.CLOUD_CLIENT_ORIGIN && (key===process.env.CLOUD_TERMINAL_TEST_INSTANCE || (autoProvisionEnabled() && managedInstance(key)));
}
