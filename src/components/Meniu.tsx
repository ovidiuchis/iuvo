'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Pictograme liniare, aceeași grosime de linie.
const PICTOGRAME: Record<string, string> = {
  '/redactare': 'M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4',
  '/rezultate': 'M9 3h6v4H9zM9 5H5v16h14V5h-4M9 14l2 2 4-4',
  '/sabloane': 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  '/statistici': 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  '/nomenclatoare': 'M4 6h16M4 12h16M4 18h10',
  '/setari': 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  '/conturi': 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 8v6M22 11h-6',
  '/jurnal': 'M12 3l7 3v6c0 4.4-2.9 7.6-7 9-4.1-1.4-7-4.6-7-9V6zM9 12l2 2 4-4',
  '/despre':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01',
};

const PAGINI = [
  ['/redactare', 'Redactare'],
  ['/rezultate', 'Rezultate'],
  ['/sabloane', 'Șabloane'],
  ['/statistici', 'Statistici'],
];

// Ce se deschide rar stă în josul meniului: listele pe care se sprijină restul, conturile, povestea numelui.
const ADMINISTRARE = [
  ['/nomenclatoare', 'Nomenclatoare'],
  ['/setari', 'Setări'],
];
const DESPRE = ['/despre', 'Despre iuvo'];

export function Meniu({ superadmin, secundar = false }: { superadmin: boolean; secundar?: boolean }) {
  const cale = usePathname();
  const pagini = secundar ? [...ADMINISTRARE, ...(superadmin ? [['/conturi', 'Conturi'], ['/jurnal', 'Jurnal']] : []), DESPRE] : PAGINI;
  return (
    <nav aria-label={secundar ? 'Administrare' : 'Meniu principal'} className={secundar ? 'meniu-secundar' : undefined}>
      {pagini.map(([href, nume]) => (
        <Link key={href} href={href} aria-current={cale.startsWith(href) ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={PICTOGRAME[href]} />
          </svg>
          <span className="meniu-text">{nume}</span>
        </Link>
      ))}
    </nav>
  );
}
