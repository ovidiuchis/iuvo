import { cookies } from 'next/headers';
import { Ajutor } from '@/components/Ajutor';
import { ButonIesire } from '@/components/ButonIesire';
import { Cadru } from '@/components/Cadru';
import { CardSesiune } from '@/components/CardSesiune';
import { Marca } from '@/components/Marca';
import { Meniu } from '@/components/Meniu';
import { cereAprobat, setariCurente } from '@/lib/sesiune';
import { citesteSesiunea } from '@/lib/sesiune-zilei';
import { comutaTema } from './actiuni';

// Aceeași familie de pictograme ca în meniu: liniare, o singură grosime.
const SOARE =
  'M12 4V2M12 22v-2M4 12H2M22 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z';
const LUNA = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z';
const IESIRE = 'M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M15 16l4-4-4-4M19 12H9';

function Pictograma({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default async function LayoutAplicatie({ children }: { children: React.ReactNode }) {
  const utilizator = await cereAprobat();
  const tema = (await setariCurente())?.tema ?? 'intunecat';
  const sesiune = await citesteSesiunea(utilizator);
  const restrans = (await cookies()).get('meniu')?.value === 'restrans';
  return (
    <Cadru
      restransInitial={restrans}
      marca={<Marca inAplicatie />}
      meniu={
        <>
        <Meniu superadmin={utilizator.rol === 'superadmin'} />
        <CardSesiune sesiune={sesiune} />
        <Meniu superadmin={utilizator.rol === 'superadmin'} secundar />
        <div className="meniu-jos">
          <p className="meniu-utilizator" title={utilizator.email}>
            {utilizator.nume}
          </p>
          <Ajutor />
          <form action={comutaTema}>
            <button className="meniu-actiune">
              <Pictograma d={tema === 'intunecat' ? SOARE : LUNA} />
              <span className="meniu-text">{tema === 'intunecat' ? 'Temă luminoasă' : 'Temă întunecată'}</span>
            </button>
          </form>
          <ButonIesire className="meniu-actiune">
            <Pictograma d={IESIRE} />
          </ButonIesire>
        </div>
        </>
      }
    >
      {children}
    </Cadru>
  );
}
