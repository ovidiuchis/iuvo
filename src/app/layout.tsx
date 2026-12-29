import type { Metadata } from 'next';
import 'inter-ui/inter-variable.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './globals.css';
import { setariCurente } from '@/lib/sesiune';

export const metadata: Metadata = { title: 'Iuvo', robots: { index: false, follow: false } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tema = (await setariCurente())?.tema ?? 'intunecat';
  return (
    <html lang="ro" data-tema={tema}>
      <body>{children}</body>
    </html>
  );
}
