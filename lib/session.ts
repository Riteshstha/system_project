import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession, SESSION_COOKIE_NAME, isAdmin } from './auth';
export async function currentSession() { return getSession(cookies().get(SESSION_COOKIE_NAME)?.value); }
export async function requireSession() { const s = await currentSession(); if (!s) redirect('/login'); return s; }
export async function requireAdmin() { const s = await currentSession(); if (!s) redirect('/admin/login'); if (!isAdmin(s.client)) redirect('/dashboard'); return s; }
