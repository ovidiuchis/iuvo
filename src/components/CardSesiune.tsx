import Link from 'next/link';
import type { SesiuneaZilei } from '@/lib/sesiune-zilei';

const CALENDAR = 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4';

/** Sesiunea zilei în meniu. Restrâns, rămâne pictograma cu numărul de azi, iar restul apare ca indiciu. */
export function CardSesiune({ sesiune }: { sesiune: SesiuneaZilei }) {
  const aleasa = sesiune.spital && sesiune.medic;
  const azi = `${sesiune.azi} ${sesiune.azi === 1 ? 'rezultat' : 'rezultate'} azi`;
  return (
    <section className="sesiune" aria-label="Sesiunea zilei">
      {aleasa ? (
        <>
          <p className="sesiune-spital" title={sesiune.spital!.nume}>
            {sesiune.spital!.nume}
          </p>
          <p className="sesiune-medic" title={sesiune.medic!.nume}>
            {sesiune.medic!.nume}
          </p>
          <p className="sesiune-azi num">{azi}</p>
        </>
      ) : (
        <p className="sesiune-medic">Sesiunea zilei nu e aleasă.</p>
      )}
      <Link href="/sesiune" className="sesiune-schimba">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={CALENDAR} />
        </svg>
        {aleasa && (
          <span className="sesiune-numar num" aria-hidden="true">
            {sesiune.azi}
          </span>
        )}
        <span className="meniu-text">
          <span className="doar-restrans">{aleasa ? `${sesiune.spital!.nume} · ${sesiune.medic!.nume} · ${azi}. ` : ''}</span>
          {aleasa ? 'Schimbă sesiunea' : 'Alege sesiunea'}
        </span>
      </Link>
    </section>
  );
}
