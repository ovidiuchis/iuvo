import Link from 'next/link';
import { ListaSabloane } from '@/components/ListaSabloane';
import { listeazaSabloane } from '@/lib/sabloane';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Șabloane · iuvo' };

type Cautare = { q?: string; modalitate?: string; regiune?: string; eticheta?: string; arhivate?: string };

export default async function Sabloane({ searchParams }: { searchParams: Promise<Cautare> }) {
  const utilizator = await cereAprobat();
  const f = await searchParams;
  // Toate șabloanele contului ajung în pagină, iar filtrarea se face pe loc: sunt zeci, nu mii.
  const sabloane = await listeazaSabloane(utilizator, { arhivate: true });

  return (
    <div className="ecran">
      <div className="bara">
        <h1>Șabloane</h1>
        <div className="bara-actiuni">
          <Link href="/sabloane/nou" className="buton principal">
            Șablon nou
          </Link>
        </div>
      </div>
      <ListaSabloane
        sabloane={sabloane}
        initial={{
          q: f.q ?? '',
          modalitate: f.modalitate ?? '',
          regiune: f.regiune ?? '',
          eticheta: f.eticheta ?? '',
          arhivate: f.arhivate === '1',
        }}
      />
    </div>
  );
}
