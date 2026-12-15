'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, del, errMsg, money, post } from '@/lib/api';
import type { OrderT, TicketType } from '@/lib/types';
import { useLiveStock } from './useLiveStock';

interface Created { order: OrderT; payment: { provider: string; checkoutUrl: string | null } }

export default function BuyPanel({ eventId, types: initialTypes }: { eventId: string; types: TicketType[] }) {
  const router = useRouter();
  const { types, live } = useLiveStock(eventId, initialTypes);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [created, setCreated] = useState<Created | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const total = types.reduce((n, t) => n + (qty[t.id] ?? 0) * t.priceEtb, 0);
  const lines = types.filter((t) => (qty[t.id] ?? 0) > 0).map((t) => ({ ticketTypeId: t.id, quantity: qty[t.id] }));

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/events/${eventId}`)}`);
        return;
      }
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const reserve = () => run(async () => setCreated(await post<Created>('/orders', { items: lines })));
  const payMock = () =>
    run(async () => {
      await post('/payments/mock/confirm', { orderId: created!.order.id });
      router.push('/dashboard/attendee/tickets');
    });
  const cancel = () =>
    run(async () => {
      await del(`/orders/${created!.order.id}`);
      setCreated(null);
    });

  if (created) {
    return (
      <div className="card space-y-3">
        <h3 className="font-semibold">Tickets reserved 🎉</h3>
        <p className="text-sm text-gray-600">
          Total <b>{money(created.order.totalEtb)}</b>. We hold your seats for 15 minutes.
        </p>
        {created.payment.checkoutUrl ? (
          <a className="btn-primary w-full" href={created.payment.checkoutUrl}>Pay with Chapa</a>
        ) : (
          <button className="btn-primary w-full" disabled={busy} onClick={payMock}>Pay (mock)</button>
        )}
        <button className="btn-ghost w-full" disabled={busy} onClick={cancel}>Cancel order</button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Tickets</h3>
        <span className={`text-xs ${live ? 'text-green-600' : 'text-gray-400'}`} title="Seat counts update instantly">
          {live ? '● live' : '○ offline'}
        </span>
      </div>
      {types.length === 0 && <p className="text-sm text-gray-500">No tickets on sale yet.</p>}
      {types.map((t) => {
        const left = t.quantityTotal - t.quantitySold;
        const closed = !!t.saleEndsAt && new Date(t.saleEndsAt) < new Date();
        return (
          <div key={t.id} className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium">{t.name}</p>
              <p className="text-sm text-gray-500">
                {money(t.priceEtb)} · {closed ? 'sales closed' : left > 0 ? `${left} left` : 'sold out'}
              </p>
            </div>
            <input
              type="number" min={0} max={Math.min(10, Math.max(left, 0))}
              disabled={left <= 0 || closed}
              value={qty[t.id] ?? 0}
              onChange={(e) => setQty({ ...qty, [t.id]: Math.max(0, Number(e.target.value)) })}
              className="input !w-20 text-center"
            />
          </div>
        );
      })}
      <div className="flex items-center justify-between border-t pt-3">
        <span className="text-sm text-gray-500">Total</span>
        <span className="font-semibold">{money(total)}</span>
      </div>
      <button className="btn-primary w-full" disabled={busy || lines.length === 0} onClick={reserve}>
        {busy ? 'Reserving…' : 'Reserve tickets'}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
