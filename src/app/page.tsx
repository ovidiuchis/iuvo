import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Prezentare } from '@/components/Prezentare';
import { utilizatorCurent } from '@/lib/sesiune';

const DESCRIERE =
  'Unealta de lucru a medicului radiolog: scrii rezultatul din șabloanele tale, îl copiezi în sistemul spitalului, apoi adaugi revizia medicului coordonator și vezi ce s-a schimbat.';

// Singura pagină care are voie în motoarele de căutare; restul rămân cu „noindex” din layout-ul rădăcină.
export const metadata: Metadata = {
  title: 'Iuvo · Rezultate radiologice scrise din șabloanele tale',
  description: DESCRIERE,
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    locale: 'ro_RO',
    siteName: 'Iuvo',
    title: 'Iuvo · Rezultate radiologice scrise din șabloanele tale',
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
