import { ListaRezultate } from '@/components/ListaRezultate';
import { listeazaRezultate, optiuniRezultate, type FiltreRezultate } from '@/lib/lista-rezultate';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Rezultate · iuvo' };

export default async function Rezultate({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const utilizator = await cereAprobat();
  const p = await searchParams;
  const unul = (cheie: string) => (typeof p[cheie] === 'string' ? (p[cheie] as string) : '');
  const filtre: Required<FiltreRezultate> = {
    // Numele căutat nu se citește din adresă și nu se scrie în ea (vezi ListaRezultate).
    q: '',
    de_la: unul('de_la'),
    pana_la: unul('pana_la'),
    modalitate: unul('modalitate'),
    spital: unul('spital'),
    medic: unul('medic'),
    stare: unul('stare'),
    categorie: unul('categorie'),
    revizie: unul('revizie'),
  };
  const [prima, optiuni] = await Promise.all([listeazaRezultate(utilizator, filtre), optiuniRezultate(utilizator)]);

  return (
    <div className="ecran">
      <div className="bara">
        <h1>Rezultate</h1>
      </div>
      <ListaRezultate initial={filtre} prima={prima} optiuni={optiuni} />
    </div>
  );
}
