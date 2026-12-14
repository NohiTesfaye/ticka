'use client';
import Link from 'next/link';
import { useState } from 'react';
import { errMsg, post } from '@/lib/api';
import type { User } from '@/lib/types';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { user } = await post<{ user: User }>('/auth/login', { email: f.get('email'), password: f.get('password') });
      const next = new URLSearchParams(window.location.search).get('next');
      const home = user.role === 'ADMIN' ? '/dashboard/admin' : user.role === 'ORGANIZER' ? '/dashboard/organizer/events' : '/';
      window.location.href = next && next.startsWith('/') ? next : home; // full reload => navbar + middleware see the cookie
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-bold">Log in</h1>
      <div><label className="label">Email</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Password</label><input name="password" type="password" required className="input" /></div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <p className="text-center text-sm text-gray-500">No account? <Link className="text-brand-700 underline" href="/register">Sign up</Link></p>
    </form>
  );
}
