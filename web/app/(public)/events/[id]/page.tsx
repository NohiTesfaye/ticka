import { notFound } from 'next/navigation';
import BuyPanel from '@/components/BuyPanel';
import { ApiError, api, fmtDate } from '@/lib/api';
import type { EventItem } from '@/lib/types';

export const revalidate = 30; // ISR: fast + SEO-friendly; stock is re-checked by the API on purchase

export async function generateMetadata({ params }: { params: { id: string } }) {
  try {
    const ev = await api<EventItem>(`/events/${params.id}`, { next: { revalidate: 30 } });
    return { title: `${ev.title} — Tikka`, description: ev.description.slice(0, 150) };
  } catch {
    return { title: 'Event — Tikka' };
  }
}

export default async function EventPage({ params }: { params: { id: string } }) {
  let ev: EventItem;
  try {
    ev = await api<EventItem>(`/events/${params.id}`, { next: { revalidate: 30 } });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
      <div className="space-y-4">
        <div
          className="h-64 rounded-2xl bg-gradient-to-br from-brand-500 to-rose-500 bg-cover bg-center"
          style={ev.imageUrl ? { backgroundImage: `url(${ev.imageUrl})` } : undefined}
        />
        <h1 className="text-3xl font-extrabold">{ev.title}</h1>
        <p className="text-gray-600">📅 {fmtDate(ev.startsAt)} → {fmtDate(ev.endsAt)}</p>
        <p className="text-gray-600">📍 {ev.venue}, {ev.city}</p>
        <p className="whitespace-pre-line pt-2 text-gray-800">{ev.description}</p>
      </div>
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <BuyPanel eventId={ev.id} types={ev.ticketTypes} />
      </aside>
    </div>
  );
}
