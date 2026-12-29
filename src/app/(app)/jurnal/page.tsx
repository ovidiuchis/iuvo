import { ListaJurnal } from '@/components/ListaJurnal';
import { listeazaConturi } from '@/lib/conturi';
import { curataJurnalul, listeazaJurnal, LUNI_PASTRARE, rezumatJurnal } from '@/lib/jurnal';
import { cereSuperadmin } from '@/lib/sesiune';

export const metadata = { title: 'Jurnal · iuvo' };

export default async function Jurnal() {
  const admin = await cereSuperadmin();
  // Păstrarea de 12 luni se aplică la fiecare deschidere; dacă ștergerea nu reușește, jurnalul se arată oricum.
  await curataJurnalul(admin).catch((e) => console.error('Jurnal: curățarea nu a reușit.', (e as Error).message));
  const [prima, rezumat, conturi] = await Promise.all([listeazaJurnal(admin), rezumatJurnal(admin), listeazaConturi(admin)]);

  return (
    <div className="ecran">
      <div className="bara">
        <h1>Jurnal</h1>
      </div>
      <p className="secundar subtitlu">
        {rezumat.esuate === 0
          ? 'Nicio autentificare eșuată în ultimele 24 de ore.'
          : `${rezumat.esuate === 1 ? 'O autentificare eșuată' : `${rezumat.esuate} autentificări eșuate`} în ultimele 24 de ore, de la ${
              rezumat.adrese === 1 ? 'o adresă' : `${rezumat.adrese} adrese`
            }.`}{' '}
        Intrările se păstrează {LUNI_PASTRARE} luni.
      </p>
      <ListaJurnal prima={prima} conturi={conturi.map((c) => ({ id: c.id, nume: c.nume }))} />
    </div>
  );
}
