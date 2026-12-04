import { requireAdmin } from '@/lib/session';
import AdminLayout from '../AdminLayout';
import PasswordForm from './PasswordForm';

export default async function AdminAccountPage() {
  const session = await requireAdmin();
  return (
    <AdminLayout adminName={session.client.name}>
      <h1 className="text-2xl font-bold mb-4">Account Settings</h1>
      <div className="bg-surface border border-line rounded-xl p-6 max-w-lg">
        <h2 className="text-lg font-bold mb-2">Change admin password</h2>
        <p className="mb-4 text-muted">{session.client.email}</p>
        <PasswordForm />
      </div>
    </AdminLayout>
  );
}
