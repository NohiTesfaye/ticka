'use client';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { TicketType } from '@/lib/types';

interface StockPayload {
  eventId: string;
  types: { id: string; quantitySold: number; quantityTotal: number }[];
}

/**
 * Starts from the server-rendered numbers, then the API PUSHES a new snapshot whenever
 * somebody reserves or releases seats. `live` is true while the socket is connected.
 */
export function useLiveStock(eventId: string, initial: TicketType[]) {
  const [types, setTypes] = useState(initial);
  const [live, setLive] = useState(false);

  useEffect(() => {
    // WebSockets are not proxied by Next rewrites, so connect to the API origin directly
    const base = process.env.NEXT_PUBLIC_WS_URL ?? `${window.location.protocol}//${window.location.hostname}:3001`;
    const socket = io(`${base}/stock`, { transports: ['websocket'] });

    socket.on('connect', () => {
      setLive(true);
      socket.emit('watch', { eventId }); // (re)subscribe on every connect, including reconnects
    });
    socket.on('disconnect', () => setLive(false));
    socket.on('stock', (p: StockPayload) => {
      if (p.eventId !== eventId) return;
      setTypes((prev) =>
        prev.map((t) => {
          const n = p.types.find((x) => x.id === t.id);
          return n ? { ...t, quantitySold: n.quantitySold, quantityTotal: n.quantityTotal } : t;
        }),
      );
    });
    return () => { socket.disconnect(); };
  }, [eventId]);

  return { types, live };
}
