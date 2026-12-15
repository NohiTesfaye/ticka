'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, del, errMsg, fmtDate, money, patch, post, upload } from '@/lib/api';
import type { EventItem, User } from '@/lib/types';

interface Attendance { sold: number; checkedIn: number; revenueEtb: number }
const statusColor: Record<string, string> = {
  DRAFT: 'bg-gray-200 text-gray-700', PENDING: 'bg-yellow-100 text-yellow-800',
  PUBLISHED: 'bg-green-100 text-green-700', CANCELLED: 'bg-red-100 text-red-700',
};

function NewEventForm({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('');
  const [description, setDescription] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Asks the API's AI helper for a draft. It can time out or fail: we just show the message
  // and the organizer keeps typing by hand. Nothing else depends on it.
  async function generate() {
    const f = new FormData(formRef.current!);
    setAiBusy(true);
    setError('');
    try {
      const r = await post<{ description: string }>('/ai/event-description', {
        title: f.get('title'), city: f.get('city'),
        ...(f.get('venue') ? { venue: f.get('venue') } : {}),
        ...(f.get('highlights') ? { highlights: f.get('highlights') } : {}),
      });
      setDescription(r.description);
    } catch (err) { setError(errMsg(err)); }
    setAiBusy(false);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await post('/events', {
        title: f.get('title'), description, venue: f.get('venue'), city: f.get('city'),
        startsAt: new Date(String(f.get('startsAt'))).toISOString(),
        endsAt: new Date(String(f.get('endsAt'))).toISOString(),
      });
      onDone();
    } catch (err) { setError(errMsg(err)); }
  }
  return (
    <form ref={formRef} onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className="label">Title</label><input name="title" required minLength={3} className="input" /></div>
      <div><label className="label">Venue</label><input name="venue" required className="input" /></div>
      <div><label className="label">City</label><input name="city" required defaultValue="Addis Ababa" className="input" /></div>
      <div><label className="label">Starts</label><input name="startsAt" type="datetime-local" required className="input" /></div>
      <div><label className="label">Ends</label><input name="endsAt" type="datetime-local" required className="input" /></div>
      <div className="sm:col-span-2">
        <label className="label">Key points for the AI helper (optional)</label>
        <div className="flex gap-2">
          <input name="highlights" maxLength={300} placeholder="live band, Ethiopian food, doors 6 PM" className="input" />
          <button type="button" className="btn-ghost whitespace-nowrap" disabled={aiBusy} onClick={generate}>
            {aiBusy ? 'Thinking…' : '✨ Draft description'}
          </button>
        </div>
      </div>
      <div className="sm:col-span-2">
        <label className="label">Description</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} rows={4} className="input" />
      </div>
      <p className="text-xs text-gray-500 sm:col-span-2">You can add the poster image after the draft is created.</p>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Create draft</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** Inline poster uploader (no modal). Client checks are just UX; the API re-checks everything. */
function PosterForm({ eventId, onDone }: { eventId: string; onDone: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = (e.currentTarget.elements.namedItem('file') as HTMLInputElement).files?.[0];
    if (!file) return setError('Choose an image first');
    if (file.size > 2 * 1024 * 1024) return setError('Max 2 MB');
    setBusy(true);
    setError('');
    try { await upload(`/events/${eventId}/image`, file); onDone(); } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 p-3">
      <input name="file" type="file" accept="image/jpeg,image/png,image/webp" className="text-sm" />
      <button className="btn-primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload poster'}</button>
      <button type="button" className="btn-ghost" onClick={onDone}>Close</button>
      <span className="text-xs text-gray-500">JPEG, PNG or WebP, up to 2 MB</span>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}

function TicketTypeForm({ eventId, onDone }: { eventId: string; onDone: () => void }) {
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await post(`/events/${eventId}/ticket-types`, {
        name: f.get('name'), priceEtb: Number(f.get('priceEtb')), quantityTotal: Number(f.get('quantityTotal')),
      });
      onDone();
    } catch (err) { setError(errMsg(err)); }
  }
  return (
    <form onSubmit={submit} className="mt-3 grid items-end gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-[2fr_1fr_1fr_auto_auto]">
      <div><label className="label">Name</label><input name="name" required placeholder="VIP" className="input" /></div>
      <div><label className="label">Price (ETB)</label><input name="priceEtb" type="number" min={0} step="0.01" required className="input" /></div>
      <div><label className="label">Quantity</label><input name="quantityTotal" type="number" min={1} required className="input" /></div>
      <button className="btn-primary">Add</button>
      <button type="button" className="btn-ghost" onClick={onDone}>Close</button>
      {error && <p className="text-sm text-red-600 sm:col-span-5">{error}</p>}
    </form>
  );
}

export default function OrganizerEvents() {
  const [me, setMe] = useState<User | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stats, setStats] = useState<Record<string, Attendance>>({});
  const [creating, setCreating] = useState(false);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [posterFor, setPosterFor] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [u, list] = await Promise.all([api<User>('/auth/me'), api<EventItem[]>('/events/mine')]);
      setMe(u);
      setEvents(list);
      const pairs = await Promise.all(
        list.filter((e) => e.status === 'PUBLISHED').map(async (e) => [e.id, await api<Attendance>(`/events/${e.id}/attendance`)] as const),
      );
      setStats(Object.fromEntries(pairs));
    } catch (e) { setError(errMsg(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = (fn: () => Promise<unknown>) => async () => { try { await fn(); await load(); } catch (e) { setError(errMsg(e)); } };
  const approved = me?.organizerStatus === 'APPROVED';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Events</h1>
        <div className="flex gap-2">
          <Link href="/dashboard/organizer/scan" className="btn-ghost">Open scanner</Link>
          <button className="btn-primary" disabled={!approved} onClick={() => setCreating(true)}>New event</button>
        </div>
      </div>

      {me && !approved && (
        <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
          Your organizer account is <b>{me.organizerStatus?.toLowerCase()}</b>. You can create events once an admin approves you.
        </p>
      )}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {creating && <NewEventForm onDone={() => { setCreating(false); load(); }} />}

      {events.map((ev) => {
        const s = stats[ev.id];
        return (
          <div key={ev.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {ev.imageUrl && <img src={ev.imageUrl} alt="" className="h-14 w-20 rounded-lg object-cover" />}
                <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold">{ev.title}</h2>
                  <span className={`badge ${statusColor[ev.status]}`}>{ev.status}</span>
                </div>
                <p className="text-sm text-gray-500">{fmtDate(ev.startsAt)} · {ev.venue}, {ev.city}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {ev.status === 'DRAFT' && (
                  <button className="btn-primary" disabled={ev.ticketTypes.length === 0}
                    title={ev.ticketTypes.length === 0 ? 'Add a ticket type first' : ''}
                    onClick={act(() => patch(`/events/${ev.id}`, { status: 'PENDING' }))}>Submit for approval</button>
                )}
                {ev.status === 'PENDING' && <button className="btn-ghost" onClick={act(() => patch(`/events/${ev.id}`, { status: 'DRAFT' }))}>Withdraw</button>}
                {ev.status !== 'CANCELLED' && <button className="btn-ghost" onClick={() => setPosterFor(posterFor === ev.id ? null : ev.id)}>🖼 Poster</button>}
                {ev.status !== 'CANCELLED' && <button className="btn-ghost" onClick={() => setAddingTo(addingTo === ev.id ? null : ev.id)}>+ Ticket type</button>}
                {ev.status !== 'CANCELLED' && <button className="btn-danger" onClick={act(() => del(`/events/${ev.id}`))}>Cancel event</button>}
              </div>
            </div>

            {s && (
              <div className="mt-3 grid grid-cols-3 gap-3 text-center text-sm">
                <div className="rounded-lg bg-gray-50 p-2"><b>{s.sold}</b><br /><span className="text-gray-500">sold</span></div>
                <div className="rounded-lg bg-gray-50 p-2"><b>{s.checkedIn}</b><br /><span className="text-gray-500">checked in</span></div>
                <div className="rounded-lg bg-gray-50 p-2"><b>{money(s.revenueEtb)}</b><br /><span className="text-gray-500">revenue</span></div>
              </div>
            )}

            <ul className="mt-3 divide-y text-sm">
              {ev.ticketTypes.map((t) => (
                <li key={t.id} className="flex justify-between py-1.5">
                  <span>{t.name}</span><span className="text-gray-500">{money(t.priceEtb)} · {t.quantitySold}/{t.quantityTotal} sold</span>
                </li>
              ))}
              {ev.ticketTypes.length === 0 && <li className="py-1.5 text-gray-400">No ticket types yet</li>}
            </ul>
            {posterFor === ev.id && <PosterForm eventId={ev.id} onDone={() => { setPosterFor(null); load(); }} />}
            {addingTo === ev.id && <TicketTypeForm eventId={ev.id} onDone={() => { setAddingTo(null); load(); }} />}
          </div>
        );
      })}
      {me && events.length === 0 && <p className="text-gray-500">No events yet.</p>}
    </div>
  );
}
