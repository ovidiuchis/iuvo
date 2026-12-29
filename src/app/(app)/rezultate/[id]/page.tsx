import { notFound, redirect } from 'next/navigation';
import { after } from 'next/server';
import { FisaRezultat } from '@/components/FisaRezultat';
import { completariRezultat } from '@/lib/lista-rezultate';
import { noteazaAcces } from '@/lib/jurnal';
import { listeazaMasuratori } from '@/lib/masuratori';
import { citesteRezultat } from '@/lib/rezultate';
import { cereAprobat } from '@/lib/sesiune';
import { citesteSetarileDeCopiere } from '@/lib/setari-copiere';

export const metadata = { title: 'Rezultat · iuvo' };

export default async function PaginaRezultat({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ copiat?: string; revizie?: string }> }) {
  const utilizator = await cereAprobat();
  const { id } = await params;
  // Un rezultat al altui cont arată exact ca unul inexistent: baza de date nu îl întoarce.
  const rezultat = await citesteRezultat(utilizator, id);
  if (!rezultat) notFound();
  // O ciornă nu se citește aici: se redeschide în redactare.
  if (rezultat.stare === 'ciorna') redirect(`/redactare/${rezultat.id}`);
  const [completari, masuratori, copiere] = await Promise.all([
    completariRezultat(utilizator, id),
    listeazaMasuratori(utilizator, id),
    citesteSetarileDeCopiere(utilizator),
  ]);
  if (!completari) notFound();
  // Deschiderea fișei se scrie în jurnal după ce pagina a plecat, ca să nu o întârzie.
  after(() => noteazaAcces(utilizator, 'rezultat.deschis', id));
  // După „Verifică și copiază”, redactarea trimite aici cu rezultatul copierii în adresă.
  const { copiat, revizie } = await searchParams;
  return (
    <FisaRezultat
      rezultat={rezultat}
      completari={completari}
      masuratori={masuratori.filter((m) => m.actual)}
      copiat={copiat === '1' ? true : copiat === '0' ? false : null}
      copiere={copiere}
      eu={utilizator.nume}
      deschideRevizia={revizie === '1'}
    />
  );
}
