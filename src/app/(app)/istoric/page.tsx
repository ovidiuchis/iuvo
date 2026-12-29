import { ListaIstoric } from '@/components/ListaIstoric';
import { listeazaIstoric, optiuniIstoric, type FiltreIstoric } from '@/lib/istoric';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Istoric · Iuvo' };

export default async function Istoric({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const utilizator = await cereAprobat();
  const p = await searchParams;
  const unul = (cheie: string) => (typeof p[cheie] === 'string' ? (p[cheie] as string) : '');
  const filtre: Required<FiltreIstoric> = {
    // Numele căutat nu se citește din adresă și nu se scrie în ea (vezi ListaIstoric).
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
  const [prima, optiuni] = await Promise.all([listeazaIstoric(utilizator, filtre), optiuniIstoric(utilizator)]);

  return (
    <div className="ecran">
      <div className="bara">
        <h1>Istoric</h1>
      </div>
      <ListaIstoric initial={filtre} prima={prima} optiuni={optiuni} />
    </div>
  );
}
