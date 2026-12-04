import Link from 'next/link';
import { signOutAction } from './actions';

export default function DashboardLayout({
  children,
  clientName,
}: {
  children: React.ReactNode;
  clientName: string;
}) {
  return (
    <div className="sky-workspace">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar text-muted flex flex-col">
        <div className="p-6 border-b border-line">
          <Link href="/dashboard" className="text-xl font-bold text-text">
            Acme<span className="text-accent">.</span>Web
          </Link>
          <p className="mt-1 text-xs text-subtle">Client Portal</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link href="/dashboard/orders/new" className="block px-3 py-3 rounded-lg text-sm font-semibold bg-accent text-white">+ New Order</Link>
          <Link
            href="/dashboard"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:text-text"
          >
            Dashboard
          </Link>
          <Link
            href="/dashboard/orders"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:text-text"
          >
            Orders & Projects
          </Link>
          <Link
            href="/dashboard/subscriptions"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:bg-bg-elevated hover:text-text"
          >
            Subscriptions
          </Link>
          <Link
            href="/dashboard/invoices"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:bg-bg-elevated hover:text-text"
          >
            Invoices
          </Link>
          <Link
            href="/dashboard/website"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:bg-bg-elevated hover:text-text"
          >
            My Websites
          </Link>
          <Link
            href="/dashboard/dns"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:bg-bg-elevated hover:text-text"
          >
            DNS Records
          </Link>
          <Link href="/dashboard/containers" className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:text-text">Cloud Containers</Link>
          <Link href="/dashboard/service-requests" className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:text-text">Request Services</Link>
          <Link href="/dashboard/account" className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated">Account settings</Link>
          <Link
            href="/dashboard/billing"
            className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:bg-bg-elevated hover:text-text"
          >
            Billing
          </Link>
        </nav>

        <div className="p-4 border-t border-line">
          <div className="px-3 py-2 mb-2">
            <p className="text-sm font-medium text-text truncate">{clientName}</p>
            <p className="text-xs text-subtle">Client account</p>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium hover:bg-bg-elevated hover:text-text text-subtle"
            >
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1">
        <header className="bg-surface border-b border-line px-8 py-4">
          <h1 className="text-xl font-bold text-text">Client Dashboard</h1>
        </header>
        <div className="sky-content">{children}</div>
      </main>
    </div>
  );
}