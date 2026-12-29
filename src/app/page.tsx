import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Prezentare } from '@/components/Prezentare';
import { utilizatorCurent } from '@/lib/sesiune';

const DESCRIERE =
  'Unealta de lucru a medicului radiolog: scrii rezultatul din șabloanele tale, îl copiezi în sistemul spitalului, apoi adaugi revizia medicului coordonator și vezi ce s-a schimbat.';

// Singura pagină care are voie în motoarele de căutare; restul rămân cu „noindex” din layout-ul rădăcină.
// Adresa publică, pentru legăturile absolute din metadate. Local rămâne cea din BETTER_AUTH_URL.
const ADRESA = process.env.NEXT_PUBLIC_ADRESA_SITE ?? (process.env.NODE_ENV === 'production' ? 'https://iuvo.ro' : (process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'));

export const metadata: Metadata = {
  metadataBase: new URL(ADRESA),
  alternates: { canonical: '/' },
  title: 'iuvo · Rezultate radiologice scrise din șabloanele tale',
  description: DESCRIERE,
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/',
    locale: 'ro_RO',
    siteName: 'iuvo',
    title: 'iuvo · Rezultate radiologice scrise din șabloanele tale',
    description: DESCRIERE,
  },
};

/** Cu cont aprobat: aplicația. Cu cont neaprobat sau blocat: pagina de așteptare. Fără cont: prezentarea. */
export default async function Acasa() {
  const utilizator = await utilizatorCurent();
  if (!utilizator) return <Prezentare />;
  if (utilizator.stare !== 'aprobat') redirect('/in-asteptare');
  redirect('/redactare');
}
