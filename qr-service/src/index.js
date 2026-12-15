const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const scan = require('./routes/scan');

for (const k of ['JWT_SECRET', 'QR_SECRET']) {
  if (!process.env[k]) {
    console.error(`Missing env ${k}`);
    process.exit(1);
  }
}

const app = express();
app.set('trust proxy', 1); // we sit behind the Next.js proxy: use the real client IP for rate limiting
app.use(helmet());
// A gate phone scans maybe 1/sec. 300/min per IP stops floods but not a busy gate (many phones share one NAT IP).
app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false, message: { status: 'ERROR', reason: 'RATE_LIMITED' } }));
app.use(cors({ origin: process.env.WEB_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/', scan);

// malformed JSON etc.: clean error, never a stack trace
app.use((err, _req, res, _next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  res.status(status).json({ status: 'ERROR', reason: status === 500 ? 'SERVER_ERROR' : 'BAD_REQUEST' });
});

const port = process.env.QR_PORT || 4000;
app.listen(port, () => console.log(`QR service on :${port}`));
