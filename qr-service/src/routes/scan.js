const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { verifyToken } = require('../lib/verify');

const router = express.Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Organizer JWT: httpOnly cookie "access_token" (browser) or Bearer header (curl/tests)
function auth(req, res, next) {
  const bearer = (req.headers.authorization || '').replace(/^Bearer /, '');
  const token = req.cookies?.access_token || bearer;
  if (!token) return res.status(401).json({ status: 'ERROR', reason: 'UNAUTHENTICATED' });
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET);
    if (p.role !== 'ORGANIZER') return res.status(403).json({ status: 'ERROR', reason: 'ORGANIZERS_ONLY' });
    req.user = p;
    next();
  } catch {
    res.status(401).json({ status: 'ERROR', reason: 'INVALID_SESSION' });
  }
}

const reject = (res, code, reason, extra = {}) =>
  res.status(code).json({ status: 'REJECTED', reason, ...extra });

router.post('/scan', auth, async (req, res) => {
  const { token, eventId } = req.body || {};
  if (!token || !eventId || !UUID.test(eventId)) return reject(res, 400, 'BAD_REQUEST');

  // 1) signature
  const parsed = verifyToken(token, process.env.QR_SECRET);
  if (!parsed || !UUID.test(parsed.ticketId)) return reject(res, 400, 'INVALID_SIGNATURE');

  // 2) ticket must be for the event being scanned
  if (parsed.eventId !== eventId) return reject(res, 409, 'WRONG_EVENT');

  try {
    // 3) organizer must own this event
    const ev = await db.query('SELECT organizer_id FROM events WHERE id = $1', [eventId]);
    if (!ev.rowCount || ev.rows[0].organizer_id !== req.user.sub) {
      return reject(res, 403, 'NOT_YOUR_EVENT');
    }

    // 4) ONE atomic statement => a ticket can be used exactly once
    const upd = await db.query(
      `UPDATE tickets
          SET status = 'USED', checked_in_at = now(), checked_in_by = $3
        WHERE id = $1 AND event_id = $2 AND status = 'VALID'
      RETURNING id`,
      [parsed.ticketId, eventId, req.user.sub],
    );

    if (upd.rowCount === 1) {
      const info = await db.query(
        `SELECT u.name AS attendee, tt.name AS ticket_type
           FROM tickets t
           JOIN users u ON u.id = t.owner_id
           JOIN order_items oi ON oi.id = t.order_item_id
           JOIN ticket_types tt ON tt.id = oi.ticket_type_id
          WHERE t.id = $1`,
        [parsed.ticketId],
      );
      return res.json({
        status: 'ACCEPTED',
        ticketId: parsed.ticketId,
        attendee: info.rows[0]?.attendee,
        ticketType: info.rows[0]?.ticket_type,
      });
    }

    // 0 rows => find out why (for the red screen)
    const why = await db.query(
      'SELECT status, checked_in_at FROM tickets WHERE id = $1 AND event_id = $2',
      [parsed.ticketId, eventId],
    );
    if (!why.rowCount) return reject(res, 404, 'NOT_FOUND');
    if (why.rows[0].status === 'USED') {
      return reject(res, 409, 'ALREADY_USED', { checkedInAt: why.rows[0].checked_in_at });
    }
    return reject(res, 409, why.rows[0].status); // CANCELLED
  } catch (err) {
    console.error('scan error', err);
    return res.status(500).json({ status: 'ERROR', reason: 'SERVER_ERROR' });
  }
});

module.exports = router;
