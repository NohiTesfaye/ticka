'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, fmtDate, money, patch } from '@/lib/api';
import type { EventItem, User } from '@/lib/types';

interface Stats {
  users: { total: number; attendees: number; organizers: number; pendingOrganizers: number };
  events: { total: number; published: number; pending: number };
  orders: { paid: number };
  tickets: { issued: number; checkedIn: number };
  revenueEtb: number;
}
type AdminEvent = EventItem & { organizer?: { name: string; email: string } };

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <div className="card text-center"><p className="text-2xl font-bold">{value}</p><p className="text-sm text-gray-500">{label}</p></div>
);

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [orgs, setOrgs] = useState<User[]>([]);
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, o, e, u] = await Promise.all([
        api<Stats>('/admin/stats'), api<User[]>('/admin/organizers?status=PENDING'),
        api<AdminEvent[]>('/admin/events?status=PENDING'), api<User[]>('/admin/users'),
      ]);
      setStats(s); setOrgs(o); setEvents(e); setUsers(u);
    } catch (err) { setError(errMsg(err)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = (fn: () => Promise<unknown>) => async () => { try { await fn(); await load(); } catch (e) { setError(errMsg(e)); } };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Admin</h1>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {stats && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Stat label="Users" value={stats.users.total} />
          <Stat label="Published events" value={stats.events.published} />
          <Stat label="Tickets issued" value={`${stats.tickets.checkedIn}/${stats.tickets.issued} in`} />
          <Stat label="Revenue" value={money(stats.revenueEtb)} />
        </div>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold">Organizers awaiting approval ({orgs.length})</h2>
        {orgs.length === 0 && <p className="text-sm text-gray-500">Nobody waiting.</p>}
        {orgs.map((o) => (
          <div key={o.id} className="card flex items-center justify-between">
            <div><p className="font-medium">{o.name}</p><p className="text-sm text-gray-500">{o.email}</p></div>
            <div className="flex gap-2">
              <button className="btn-primary" onClick={act(() => patch(`/admin/organizers/${o.id}`, { status: 'APPROVED' }))}>Approve</button>
              <button className="btn-danger" onClick={act(() => patch(`/admin/organizers/${o.id}`, { status: 'REJECTED' }))}>Reject</button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Events awaiting approval ({events.length})</h2>
        {events.length === 0 && <p className="text-sm text-gray-500">Nothing to review.</p>}
        {events.map((ev) => (
          <div key={ev.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{ev.title}</p>
              <p className="text-sm text-gray-500">{ev.organizer?.name} · {fmtDate(ev.startsAt)} · {ev.venue}, {ev.city} · {ev.ticketTypes.length} ticket type(s)</p>
            </div>
            <div className="flex gap-2">
              <button className="btn-primary" onClick={act(() => patch(`/admin/events/${ev.id}/status`, { status: 'PUBLISHED' }))}>Publish</button>
              <button className="btn-danger" onClick={act(() => patch(`/admin/events/${ev.id}/status`, { status: 'DRAFT' }))}>Send back</button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Users</h2>
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-500"><tr><th className="p-3">Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead>
            <tbody className="divide-y">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3">{u.name}</td><td>{u.email}</td>
                  <td>{u.role}{u.organizerStatus ? ` (${u.organizerStatus.toLowerCase()})` : ''}</td>
                  <td>{u.isActive ? 'active' : <span className="text-red-600">deactivated</span>}</td>
                  <td className="pr-3 text-right">
                    {u.role !== 'ADMIN' && (
                      <button className="btn-ghost !py-1" onClick={act(() => patch(`/admin/users/${u.id}/active`, { isActive: !u.isActive }))}>
                        {u.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
