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
