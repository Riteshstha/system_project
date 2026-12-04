import { z } from 'zod';

export const serviceCategories = ['Website design', 'Website changes', 'Hosting', 'Domain / DNS', 'Technical support', 'Billing', 'Cloud containers', 'Other'] as const;
export const serviceStatuses = ['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
export const serviceStatusLabels: Record<(typeof serviceStatuses)[number], string> = {
  NEW: 'New', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', CLOSED: 'Closed',
};
export const requestSchema = z.object({
  subject: z.string().trim().min(1).max(120),
  category: z.enum(serviceCategories),
  message: z.string().trim().min(1).max(5000),
});
export const replySchema = z.object({
  id: z.string().min(1).max(100),
  status: z.enum(serviceStatuses),
  response: z.string().trim().max(5000),
});
export function pageNumber(value: string | undefined) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100000) : 1;
}
