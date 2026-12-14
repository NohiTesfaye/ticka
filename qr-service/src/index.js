const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const scan = require('./routes/scan');

for (const k of ['JWT_SECRET', 'QR_SECRET']) {
  if (!process.env[k]) {
    console.error(`Missing env ${k}`);
    process.exit(1);
  }
}

const app = express();
app.use(cors({ origin: process.env.WEB_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/', scan);

const port = process.env.QR_PORT || 4000;
app.listen(port, () => console.log(`QR service on :${port}`));
