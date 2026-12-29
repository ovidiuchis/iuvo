import { redirect } from 'next/navigation';
import { Marca } from '@/components/Marca';
import { ButonIesire } from '@/components/ButonIesire';
import { utilizatorCurent } from '@/lib/sesiune';

export const metadata = { title: 'Cont în așteptare · Iuvo' };

export default async function InAsteptare() {
  const utilizator = await utilizatorCurent();
  if (!utilizator) redirect('/autentificare');
  if (utilizator.stare === 'aprobat') redirect('/');
  const blocat = utilizator.stare === 'blocat';
  return (
    <main className="centrat">
      <Marca />
      <section className="panou formular">
        <h1>{blocat ? 'Contul este blocat' : 'Contul așteaptă aprobarea'}</h1>
        <p>
          {blocat
            ? 'Administratorul a blocat acest cont. Dacă e o greșeală, ia legătura cu el.'
            : 'Te-ai înregistrat cu succes. Vei putea intra în aplicație după ce administratorul îți aprobă contul. Reîncarcă pagina după aprobare.'}
        </p>
        <p className="secundar">{utilizator.email}</p>
        <ButonIesire />
      </section>
    </main>
  );
}
