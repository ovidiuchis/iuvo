import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormularCont } from '@/components/FormularCont';
import { utilizatorCurent } from '@/lib/sesiune';

export const metadata = { title: 'Intră în cont · Iuvo' };

export default async function Autentificare() {
  if (await utilizatorCurent()) redirect('/');
  return (
    <section className="panou formular">
      <h1>Intră în cont</h1>
      <FormularCont mod="autentificare" />
      <p className="secundar">
        Nu ai cont? <Link href="/inregistrare">Înregistrează-te</Link>
      </p>
    </section>
  );
}
