'use client';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { fmtDate } from '@/lib/api';
import type { TicketT } from '@/lib/types';

const badge: Record<string, string> = {
  VALID: 'bg-green-100 text-green-700',
  USED: 'bg-gray-200 text-gray-600',
  CANCELLED: 'bg-red-100 text-red-700',
};

export default function TicketCard({ t }: { t: TicketT }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(t.qrToken, { margin: 1, width: 260, errorCorrectionLevel: 'M' }).then(setSrc);
  }, [t.qrToken]);

  return (
    <div className="card flex flex-col items-center gap-3 text-center">
      <span className={`badge ${badge[t.status]}`}>{t.status}</span>
      <h3 className="font-semibold">{t.event.title}</h3>
      <p className="text-sm text-gray-500">
        {t.orderItem.ticketType.name} · {fmtDate(t.event.startsAt)}<br />{t.event.venue}, {t.event.city}
      </p>
      {src ? (
        <img src={src} alt="Ticket QR code" className={`h-52 w-52 ${t.status !== 'VALID' ? 'opacity-30' : ''}`} />
      ) : (
        <div className="h-52 w-52 animate-pulse rounded bg-gray-100" />
      )}
      <p className="text-xs text-gray-400">Show this at the gate</p>
    </div>
  );
}
