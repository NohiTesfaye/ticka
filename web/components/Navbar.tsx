'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, post } from '@/lib/api';
import type { User } from '@/lib/types';

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api<User>('/auth/me').then(setUser).catch(() => setUser(null)).finally(() => setLoaded(true));
  }, [pathname]);

  async function logout() {
    await post('/auth/logout');
    window.location.href = '/';
  }

  return (
    <header className="border-b bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-5 px-4 py-3">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-brand-600">🎟 Tikka</Link>
        <Link href="/" className="text-sm text-gray-600 hover:text-black">Events</Link>
        {user && <Link href="/dashboard/attendee/tickets" className="text-sm text-gray-600 hover:text-black">My Tickets</Link>}
        {user?.role === 'ORGANIZER' && (
          <>
            <Link href="/dashboard/organizer/events" className="text-sm text-gray-600 hover:text-black">My Events</Link>
            <Link href="/dashboard/organizer/scan" className="text-sm text-gray-600 hover:text-black">Scan</Link>
          </>
        )}
        {user?.role === 'ADMIN' && <Link href="/dashboard/admin" className="text-sm text-gray-600 hover:text-black">Admin</Link>}
        <div className="ml-auto flex items-center gap-3">
          {loaded && user ? (
            <>
              <span className="hidden text-sm text-gray-500 sm:inline">{user.name} · {user.role.toLowerCase()}</span>
              <button className="btn-ghost" onClick={logout}>Log out</button>
            </>
          ) : loaded ? (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/register" className="btn-primary">Sign up</Link>
            </>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
