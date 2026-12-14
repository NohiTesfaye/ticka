'use client';
import Link from 'next/link';
import { useState } from 'react';
import { errMsg, post } from '@/lib/api';

export default function RegisterPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<'ATTENDEE' | 'ORGANIZER'>('ATTENDEE');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await post('/auth/register', { name: f.get('name'), email: f.get('email'), password: f.get('password'), role });
      window.location.href = role === 'ORGANIZER' ? '/dashboard/organizer/events' : '/';
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-bold">Create your account</h1>
      <div><label className="label">Full name</label><input name="name" required minLength={2} className="input" /></div>
      <div><label className="label">Email</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Password (min 8 chars)</label><input name="password" type="password" required minLength={8} className="input" /></div>
      <div className="grid grid-cols-2 gap-2">
        {(['ATTENDEE', 'ORGANIZER'] as const).map((r) => (
          <button
            type="button" key={r} onClick={() => setRole(r)}
            className={`rounded-lg border px-3 py-2 text-sm ${role === r ? 'border-brand-600 bg-brand-50 font-medium' : 'border-gray-300'}`}
          >
            {r === 'ATTENDEE' ? 'I want to attend' : 'I organize events'}
          </button>
        ))}
      </div>
      {role === 'ORGANIZER' && <p className="text-xs text-gray-500">Organizer accounts need admin approval before you can publish events.</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      <p className="text-center text-sm text-gray-500">Have an account? <Link className="text-brand-700 underline" href="/login">Log in</Link></p>
    </form>
  );
}
