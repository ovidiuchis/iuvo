import type { MetadataRoute } from 'next';

// Pictogramele vin din brand/ (vezi brand/README.md); copiile servite stau în public/.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Iuvo',
    short_name: 'Iuvo',
    lang: 'ro',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0a0a',
    theme_color: '#2438A6',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
