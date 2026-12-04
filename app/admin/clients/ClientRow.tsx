'use client';

import { useState } from 'react';

interface ClientData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  roles: string;
  status: string;
  createdAt: Date;
  _count: { orders: number; subscriptions: number };
}

export default function ClientRow({ client }: { client: ClientData }) {
  const [roles, setRoles] = useState(client.roles);
  const [status, setStatus] = useState(client.status);
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);

  async function handleRoleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const newRoles = e.target.value;
    setRoles(newRoles);

    try {
      const res = await fetch(`/api/clients/${client.id}/roles`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roles: newRoles }),
      });
      if(!res.ok) throw Error((await res.json()).error||"Role update failed");
    } catch (e) {
      alert(e instanceof Error?e.message:'Role update failed');
      setRoles(client.roles);
    }
  }

  async function handleAction(action: string) {
    if (busy) return;
    if (action === 'reset-password' && !window.confirm(`Reset password for ${client.email}? Existing sessions will be signed out.`)) return;
    setNewPassword(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/clients/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        if (action === 'reset-password') {
          const data = await res.json();
          if (typeof data.password !== 'string') throw new Error('Password response unavailable');
          setNewPassword(data.password);
        }
        if (action === 'deactivate') setStatus('DEACTIVATED');
        if (action === 'reactivate') setStatus('ACTIVE');
        if (action === 'delete-invite') setStatus('DEACTIVATED');
      } else alert((await res.json()).error||'Action failed');
    } catch (e) {
      alert('Action could not be confirmed. Refresh and check before retrying.');
    } finally {
      setBusy(false);
    }
  }

  const statusColor: Record<string, string> = {
    ACTIVE: 'bg-success-soft text-success',
    PENDING_ACTIVATION: 'bg-warning-soft text-warning',
    DEACTIVATED: 'bg-red-100 text-error',
  };

  return (
    <tr>
      <td className="px-6 py-4">
        <div className="text-sm font-medium text-ink">{client.name}</div>
      </td>
      <td className="px-6 py-4 text-sm text-muted">{client.email}</td>
      <td className="px-6 py-4 text-sm text-muted">{client.phone || '—'}</td>
      <td className="px-6 py-4">
        <span
          className={`text-xs font-medium px-2 py-1 rounded-full ${
            statusColor[status] || 'bg-canvas text-muted'
          }`}
        >
          {status}
        </span>
      </td>
      <td className="px-6 py-4">
        <select
          value={roles}
          onChange={handleRoleChange}
          className="text-xs border border-line rounded px-2 py-1 bg-surface focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <option value="CLIENT">Client</option>
          <option value="TEAM">Team</option>
          <option value="ADMIN">Admin</option>
          <option value="CLIENT,TEAM">Client + Team</option>
          <option value="CLIENT,ADMIN">Client + Admin</option>
        </select>
      </td>
      <td className="px-6 py-4 text-sm text-ink">{client._count.orders}</td>
      <td className="px-6 py-4 text-sm text-ink">{client._count.subscriptions}</td>
      <td className="px-6 py-4 text-xs text-subtle">
        {new Date(client.createdAt).toISOString().slice(0, 10)}
      </td>
      <td className="px-6 py-4 text-right">
        <div className="flex flex-col gap-1 items-end">
          {status === 'PENDING_ACTIVATION' && (
            <>
              <button
                onClick={() => handleAction('resend-invite')}
                disabled={busy}
                className="text-xs text-accent hover:underline disabled:opacity-50"
              >
                Resend
              </button>
              <button
                onClick={() => handleAction('delete-invite')}
                disabled={busy}
                className="text-xs text-error hover:underline disabled:opacity-50"
              >
                Revoke
              </button>
            </>
          )}
          {status === 'ACTIVE' && (
            <button
              onClick={() => handleAction('deactivate')}
              disabled={busy}
              className="text-xs text-error hover:underline disabled:opacity-50"
            >
              Deactivate
            </button>
          )}
          {status === 'DEACTIVATED' && (
            <button
              onClick={() => handleAction('reactivate')}
              disabled={busy}
              className="text-xs text-success hover:underline disabled:opacity-50"
            >
              Reactivate
            </button>
          )}
          {status === 'ACTIVE' && roles.trim() === 'CLIENT' && (
            <button type="button" onClick={() => handleAction('reset-password')} disabled={busy || newPassword !== null}
              className="text-xs text-accent hover:underline disabled:opacity-50">
              Reset password
            </button>
          )}
          {newPassword !== null && (
            <div className="text-left border border-line rounded-lg p-3 bg-canvas max-w-xs" role="status">
              <p className="text-xs font-medium text-ink">New password for {client.email}</p>
              <p className="text-xs font-mono break-all select-all text-ink my-2">{newPassword}</p>
              <p className="text-xs text-muted">Copy and share securely. Ask the client to change it in Account settings. It cannot be retrieved later.</p>
              <button type="button" className="text-xs text-accent hover:underline mt-2" onClick={() => setNewPassword(null)}>Hide password</button>
            </div>
          )}
          <a
            href={`/admin/clients/${client.id}`}
            className="text-xs text-accent hover:underline"
          >
            View →
          </a>
        </div>
      </td>
    </tr>
  );
}