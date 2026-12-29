import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormularCont } from '@/components/FormularCont';
import { utilizatorCurent } from '@/lib/sesiune';

export const metadata = { title: 'Cont nou · iuvo' };

export default async function Inregistrare() {
  if (await utilizatorCurent()) redirect('/');
  return (
    <section className="panou formular">
      <h1>Cont nou</h1>
      <p className="secundar">După înregistrare, contul trebuie aprobat de administrator înainte să poți intra.</p>
      <FormularCont mod="inregistrare" />
      <p className="secundar">
        Ai deja cont? <Link href="/autentificare">Intră în cont</Link>
      </p>
    </section>
  );
}
