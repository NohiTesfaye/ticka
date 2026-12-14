const API = process.env.API_INTERNAL_URL || 'http://localhost:3001';
const QR = process.env.QR_INTERNAL_URL || 'http://localhost:4000';

/** @type {import('next').NextConfig} */
export default {
  // The browser only ever talks to Next. These proxies keep the httpOnly JWT cookie same-origin
  // (no CORS) for both the NestJS API and the Express QR service.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API}/api/:path*` },
      { source: '/qr/:path*', destination: `${QR}/:path*` },
    ];
  },
};
