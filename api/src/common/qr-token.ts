import { createHmac, timingSafeEqual } from 'crypto';

// Token: ticketId.eventId.signature, signature = base64url(HMAC-SHA256(ticketId + eventId, QR_SECRET))
export function signToken(ticketId: string, eventId: string, secret: string): string {
  const sig = createHmac('sha256', secret).update(ticketId + eventId).digest('base64url');
  return `${ticketId}.${eventId}.${sig}`;
}

export function verifyToken(token: string, secret: string): { ticketId: string; eventId: string } | null {
  const parts = (token ?? '').split('.');
  if (parts.length !== 3) return null;
  const [ticketId, eventId, sig] = parts;
  const expected = Buffer.from(signToken(ticketId, eventId, secret).split('.')[2]);
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { ticketId, eventId };
}
