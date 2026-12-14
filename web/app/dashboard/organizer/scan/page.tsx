'use client';
import { useEffect, useRef, useState } from 'react';
import { api, errMsg, fmtDate } from '@/lib/api';
import type { EventItem } from '@/lib/types';

interface ScanResult { status: 'ACCEPTED' | 'REJECTED' | 'ERROR'; reason?: string; attendee?: string; ticketType?: string; checkedInAt?: string }

const REASONS: Record<string, string> = {
  ALREADY_USED: 'ALREADY USED', INVALID_SIGNATURE: 'FAKE / EDITED QR', WRONG_EVENT: 'WRONG EVENT',
  NOT_YOUR_EVENT: 'NOT YOUR EVENT', NOT_FOUND: 'TICKET NOT FOUND', CANCELLED: 'TICKET CANCELLED',
  BAD_REQUEST: 'UNREADABLE QR', UNAUTHENTICATED: 'LOG IN AGAIN', INVALID_SESSION: 'LOG IN AGAIN', NETWORK: 'NETWORK ERROR',
};

export default function ScanPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventId, setEventId] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState('');
  const scanner = useRef<any>(null);
  const busy = useRef(false);
  const eventRef = useRef('');
  eventRef.current = eventId;

  useEffect(() => {
    api<EventItem[]>('/events/mine')
      .then((l) => { const p = l.filter((e) => e.status === 'PUBLISHED'); setEvents(p); if (p[0]) setEventId(p[0].id); })
      .catch((e) => setError(errMsg(e)));
    return () => { scanner.current?.stop?.().catch(() => {}); };
  }, []);

  async function check(token: string) {
    if (busy.current || !eventRef.current) return;
    busy.current = true;
    try {
      const r = await fetch('/qr/scan', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, eventId: eventRef.current }),
      });
      setResult(await r.json());
    } catch {
      setResult({ status: 'ERROR', reason: 'NETWORK' });
    }
    setTimeout(() => { busy.current = false; }, 2500); // brief cooldown so one QR isn't scanned 10×
  }

  async function start() {
    setError('');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      scanner.current = new Html5Qrcode('reader');
      await scanner.current.start({ facingMode: 'environment' }, { fps: 10, qrbox: 250 }, (text: string) => check(text), () => {});
      setRunning(true);
    } catch (e) {
      setError(`Camera problem: ${errMsg(e)} (camera needs HTTPS or localhost)`);
    }
  }
  async function stop() {
    await scanner.current?.stop();
    setRunning(false);
  }

  const ok = result?.status === 'ACCEPTED';

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Gate scanner</h1>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div>
        <label className="label">Event</label>
        <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          {events.map((e) => <option key={e.id} value={e.id}>{e.title} — {fmtDate(e.startsAt)}</option>)}
        </select>
        {events.length === 0 && <p className="mt-1 text-xs text-gray-500">You need a published event to scan tickets.</p>}
      </div>

      <div id="reader" className="overflow-hidden rounded-xl bg-black/5" />
      <button className={running ? 'btn-ghost w-full' : 'btn-primary w-full'} disabled={!eventId} onClick={running ? stop : start}>
        {running ? 'Stop camera' : 'Start camera'}
      </button>

      {result && (
        <div className={`rounded-2xl p-8 text-center text-white ${ok ? 'bg-green-600' : 'bg-red-600'}`}>
          <p className="text-4xl font-black">{ok ? '✅ ACCEPTED' : '⛔ ' + (REASONS[result.reason ?? ''] ?? 'REJECTED')}</p>
          {ok && <p className="mt-2 text-lg">{result.attendee} · {result.ticketType}</p>}
          {result.checkedInAt && <p className="mt-2">First scanned {fmtDate(result.checkedInAt)}</p>}
        </div>
      )}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); busy.current = false; check(String(f.get('token')).trim()); }}>
        <input name="token" placeholder="…or paste a ticket token" className="input" />
        <button className="btn-ghost">Check</button>
      </form>
    </div>
  );
}
