'use client';

import { useState } from 'react';

export default function PasswordForm() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-4" onSubmit={async e => {
      e.preventDefault();
      if (busy) return;
      const form = e.currentTarget;
      const data = new FormData(form);
      setMessage('');
      if (data.get('password') !== data.get('confirm')) {
        setMessage('New passwords do not match.');
        return;
      }
      if (data.get('current') === data.get('password')) {
        setMessage('Choose a password different from your current password.');
        return;
      }
      setBusy(true);
      try {
        const response = await fetch('/api/auth/password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ current: data.get('current'), password: data.get('password') }),
        });
        const result = await response.json();
        setMessage(response.ok ? 'Password changed. Other sessions signed out.' : result.error || 'Password change failed.');
        if (response.ok) form.reset();
      } catch {
        setMessage('Request failed. Please try again.');
      } finally {
        setBusy(false);
      }
    }}>
      <label className="block">Current password
        <input name="current" type="password" required maxLength={500} autoComplete="current-password" className="block border border-line rounded-lg p-2 w-full" />
      </label>
      <label className="block">New password (at least 12 characters)
        <input name="password" type="password" required minLength={12} maxLength={500} autoComplete="new-password" className="block border border-line rounded-lg p-2 w-full" />
      </label>
      <label className="block">Confirm new password
        <input name="confirm" type="password" required minLength={12} maxLength={500} autoComplete="new-password" className="block border border-line rounded-lg p-2 w-full" />
      </label>
      <button type="submit" disabled={busy} className="bg-accent text-white rounded-lg px-4 py-2 disabled:opacity-50">{busy ? 'Changing password…' : 'Change password'}</button>
      <p role="status" aria-live="polite">{message}</p>
    </form>
  );
}
