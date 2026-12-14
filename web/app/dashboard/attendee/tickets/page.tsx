'use client';
import { useCallback, useEffect, useState } from 'react';
import TicketCard from '@/components/TicketCard';
import { del, errMsg, api, money, post } from '@/lib/api';
import type { OrderT, TicketT } from '@/lib/types';

export default function MyTickets() {
  const [tickets, setTickets] = useState<TicketT[] | null>(null);
  const [pending, setPending] = useState<OrderT[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [t, o] = await Promise.all([api<TicketT[]>('/tickets/mine'), api<OrderT[]>('/orders/mine')]);
      setTickets(t);
      setPending(o.filter((x) => x.status === 'PENDING'));
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function payMock(id: string) {
    try { await post('/payments/mock/confirm', { orderId: id }); await load(); } catch (e) { setError(errMsg(e)); }
  }
  async function cancel(id: string) {
    try { await del(`/orders/${id}`); await load(); } catch (e) { setError(errMsg(e)); }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">My Tickets</h1>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {pending.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Unpaid orders</h2>
          {pending.map((o) => {
            const p = o.payments[0];
            return (
              <div key={o.id} className="card flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{o.items.map((i) => `${i.quantity}× ${i.ticketType.name}`).join(', ')} — {o.items[0]?.ticketType.event.title}</p>
                  <p className="text-sm text-gray-500">{money(o.totalEtb)} · expires 15 min after you reserved</p>
                </div>
                <div className="flex gap-2">
                  {p?.provider === 'CHAPA' && p.rawPayload?.checkoutUrl
                    ? <a className="btn-primary" href={p.rawPayload.checkoutUrl}>Pay with Chapa</a>
                    : <button className="btn-primary" onClick={() => payMock(o.id)}>Pay (mock)</button>}
                  <button className="btn-ghost" onClick={() => cancel(o.id)}>Cancel</button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {tickets === null ? <p className="text-gray-500">Loading…</p> : tickets.length === 0 ? (
        <p className="text-gray-500">No tickets yet. Go grab some!</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tickets.map((t) => <TicketCard key={t.id} t={t} />)}
        </div>
      )}
    </div>
  );
}
