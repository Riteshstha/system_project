import { Suspense } from 'react';
import LoginForm from './LoginForm';
export default function LoginPage() { return <main className="sky-page min-h-screen flex items-center justify-center px-6 py-16"><div className="w-full max-w-md"><h1 className="text-3xl font-bold text-ink mb-2">Acme<span className="text-accent">.</span>Web</h1><p className="text-muted mb-8">Welcome back to your client portal</p><div className="bg-surface border border-line rounded-2xl p-8 shadow-xl"><Suspense fallback={<p>Loading sign in…</p>}><LoginForm /></Suspense></div></div></main>; }
