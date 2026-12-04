import { z } from 'zod';
import { cloudOS, demoContainerPlans } from './cloud-containers';
export const cloudPlanNames = ['Basic', 'Standard', 'Premium'] as const;
export const cloudDurations = ['30', '90', '180', '365'] as const;
export function requestedPlan(name: string | null) { return demoContainerPlans.find(p => p.name === name); }

export const serviceCategories = ['Website design', 'Website changes', 'Hosting', 'Domain / DNS', 'Technical support', 'Billing', 'Cloud containers', 'Other'] as const;
export const serviceStatuses = ['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
export const serviceStatusLabels: Record<(typeof serviceStatuses)[number], string> = {
  NEW: 'New', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', CLOSED: 'Closed',
};
export const requestSchema = z.object({
  subject: z.string().trim().min(1).max(120),
  category: z.enum(serviceCategories),
  message: z.string().trim().min(1).max(5000),
  cloudOS: z.enum(cloudOS).optional(),
  cloudPlan: z.enum(cloudPlanNames).optional(),
  cloudDays: z.enum(cloudDurations).optional(),
}).superRefine((v, ctx) => {
  if (v.category === 'Cloud containers' && (!v.cloudOS || !v.cloudPlan || !v.cloudDays)) ctx.addIssue({code: z.ZodIssueCode.custom, message: 'Choose OS, package and duration'});
}).transform(v => ({subject:v.subject, category:v.category, message:v.message,
  cloudOS:v.category === 'Cloud containers' ? v.cloudOS ?? null : null,
  cloudPlan:v.category === 'Cloud containers' ? v.cloudPlan ?? null : null,
  cloudDays:v.category === 'Cloud containers' ? Number(v.cloudDays) : null,
}));
export const replySchema = z.object({
  id: z.string().min(1).max(100),
  status: z.enum(serviceStatuses),
  response: z.string().trim().max(5000),
});
export function pageNumber(value: string | undefined) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100000) : 1;
}
