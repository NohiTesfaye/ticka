import Link from 'next/link';
import { fmtDate, money } from '@/lib/api';
import type { EventItem } from '@/lib/types';

export default function EventCard({ ev }: { ev: EventItem }) {
  const prices = ev.ticketTypes.map((t) => t.priceEtb);
  const from = prices.length ? Math.min(...prices) : null;
  const soldOut = ev.ticketTypes.length > 0 && ev.ticketTypes.every((t) => t.quantitySold >= t.quantityTotal);
  return (
    <Link href={`/events/${ev.id}`} className="card block overflow-hidden !p-0 transition hover:shadow-md">
      <div
        className="h-36 bg-gradient-to-br from-brand-500 to-rose-500 bg-cover bg-center"
        style={ev.imageUrl ? { backgroundImage: `url(${ev.imageUrl})` } : undefined}
      />
      <div className="space-y-1 p-4">
        <h3 className="font-semibold">{ev.title}</h3>
        <p className="text-sm text-gray-500">{fmtDate(ev.startsAt)}</p>
        <p className="text-sm text-gray-500">{ev.venue}, {ev.city}</p>
        <p className="pt-1 text-sm font-medium text-brand-700">
          {soldOut ? 'Sold out' : from !== null ? `From ${money(from)}` : 'Tickets soon'}
        </p>
      </div>
    </Link>
  );
}
