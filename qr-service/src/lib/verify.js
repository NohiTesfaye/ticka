const crypto = require('crypto');

// Token format: ticketId.eventId.signature
// signature = base64url(HMAC-SHA256(ticketId + eventId, QR_SECRET))
function sign(ticketId, eventId, secret) {
  return crypto.createHmac('sha256', secret).update(ticketId + eventId).digest('base64url');
}

function verifyToken(token, secret) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [ticketId, eventId, signature] = parts;
  const expected = Buffer.from(sign(ticketId, eventId, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length) return null;
  if (!crypto.timingSafeEqual(expected, given)) return null;
  return { ticketId, eventId };
}

module.exports = { sign, verifyToken };
