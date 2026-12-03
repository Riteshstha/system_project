import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { formatPaisa } from '@/lib/money';
import AdminLayout from '../AdminLayout';
import PackageEditor from './PackageActions';

export const metadata: Metadata = {
  title: 'Packages & Pricing — Admin — Acme Web Studio',
};

const CATEGORIES = ['WEBSITE_DESIGN', 'HOSTING', 'DNS', 'BUNDLE'] as const;

export default async function AdminPackagesPage() {
  const session = await requireAdmin();

  const packages = await prisma.package.findMany({
    orderBy: [{ category: 'asc' }, { priceCents: 'asc' }],
  });

  return (
    <AdminLayout adminName={session.client.name}>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-ink">Packages & Pricing</h1>
        <PackageEditor />
      </div>

      {CATEGORIES.map((category) => (
        <div key={category} className="mb-8">
          <h2 className="text-lg font-semibold text-ink mb-3 capitalize">
            {category.toLowerCase().replace('_', ' ')}
          </h2>
          <div className="bg-surface rounded-xl border border-line shadow-sm overflow-hidden">
            <table className="min-w-full divide-y divide-line">
              <thead className="bg-canvas">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-subtle uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-subtle uppercase">Description</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-subtle uppercase">Price</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-subtle uppercase">Billing</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-subtle uppercase">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-subtle uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {packages
                  .filter((p) => p.category === category)
                  .map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-canvas">
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-ink">{pkg.name}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted max-w-xs truncate">
                        {pkg.description}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-ink">
                        {formatPaisa(pkg.priceCents)}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted">
                        {pkg.billingCycle}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`text-xs font-medium px-2 py-1 rounded-full ${
                            pkg.active ? 'bg-success-soft text-success' : 'bg-canvas text-muted'
                          }`}
                        >
                          {pkg.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <PackageEditor pkg={{id:pkg.id,name:pkg.name,description:pkg.description,category:pkg.category,priceCents:pkg.priceCents,billingCycle:pkg.billingCycle,active:pkg.active}} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {packages.filter((p) => p.category === category).length === 0 && (
              <div className="px-6 py-8 text-center text-subtle">No packages in this category.</div>
            )}
          </div>
        </div>
      ))}

    </AdminLayout>
  );
}