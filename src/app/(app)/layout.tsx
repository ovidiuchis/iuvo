import { cookies } from 'next/headers';
import { Ajutor } from '@/components/Ajutor';
import { ButonIesire } from '@/components/ButonIesire';
import { Cadru } from '@/components/Cadru';
import { CardSesiune } from '@/components/CardSesiune';
import { ComutatorTema } from '@/components/ComutatorTema';
import { Marca } from '@/components/Marca';
import { Meniu } from '@/components/Meniu';
import { cereAprobat, setariCurente } from '@/lib/sesiune';
import { citesteSesiunea } from '@/lib/sesiune-zilei';

// Aceeași familie de pictograme ca în meniu: liniare, o singură grosime.
const PERSOANA = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0';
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
            <span className="meniu-avatar">
              <Pictograma d={PERSOANA} />
            </span>
            <span className="meniu-nume">{utilizator.nume}</span>
          </p>
          <Ajutor />
          <ComutatorTema tema={tema} />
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
