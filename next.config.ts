import type { NextConfig } from 'next';

// Antetele de securitate ale fiecărui răspuns. Aplicația nu încarcă nimic de la terți (fonturile sunt locale),
// deci politica de conținut poate rămâne strânsă. Scripturile și stilurile inline sunt încă permise, fiindcă
// Next le folosește la hidratare; varianta strictă, cu nonce pe fiecare cerere, cere un middleware (vezi DECIZII).
const dezvoltare = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dezvoltare ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dezvoltare ? ' ws: wss:' : ''}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const antete = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

const config: NextConfig = {
  poweredByHeader: false,
  // Pagina Rezultate s-a numit „Istoric”; adresele vechi, salvate de medici, duc la cele noi.
  async redirects() {
    return [{ source: '/istoric/:cale*', destination: '/rezultate/:cale*', permanent: true }];
  },
  async headers() {
    return [
      { source: '/:cale*', headers: antete },
      // Doar pagina publică de prezentare („/”) poate fi indexată; restul aplicației, nu.
      { source: '/:cale+', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default config;
