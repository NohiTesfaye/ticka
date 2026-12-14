import Link from 'next/link';
import EventCard from '@/components/EventCard';
import { api } from '@/lib/api';
import type { EventItem, Paged } from '@/lib/types';

interface Props { searchParams: { search?: string; city?: string; date?: string; page?: string } }

export default async function Home({ searchParams }: Props) {
  const qs = new URLSearchParams();
  for (const k of ['search', 'city', 'date', 'page'] as const) if (searchParams[k]) qs.set(k, searchParams[k]!);

  let data: Paged<EventItem> = { items: [], total: 0, page: 1, limit: 12 };
  let failed = false;
  try {
    data = await api<Paged<EventItem>>(`/events?${qs}`, { next: { revalidate: 30 } });
  } catch {
    failed = true;
  }

  const page = data.page;
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const link = (p: number) => {
    const q = new URLSearchParams(qs);
    q.set('page', String(p));
    return `/?${q}`;
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-brand-600 to-rose-500 p-8 text-white">
        <h1 className="text-3xl font-extrabold">Find your next event</h1>
        <p className="mt-1 text-white/90">Real tickets, real QR codes. No more paper-ticket fraud.</p>
        <form className="mt-5 grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <input name="search" defaultValue={searchParams.search} placeholder="Search events…" className="input text-gray-900" />
          <input name="city" defaultValue={searchParams.city} placeholder="City" className="input text-gray-900" />
          <input name="date" type="date" defaultValue={searchParams.date} className="input text-gray-900" />
          <button className="btn bg-gray-900 text-white hover:bg-black">Search</button>
        </form>
      </section>

      {failed && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not reach the API. Is it running?</p>}
      {!failed && data.items.length === 0 && <p className="text-gray-500">No events match your search.</p>}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((ev) => <EventCard key={ev.id} ev={ev} />)}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link className="btn-ghost" href={link(page - 1)}>← Prev</Link>}
          <span className="text-gray-500">Page {page} of {pages}</span>
          {page < pages && <Link className="btn-ghost" href={link(page + 1)}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
