import Link from 'next/link';
import { FormularSesiune } from '@/components/FormularSesiune';
import { citesteSesiunea, optiuniSesiune } from '@/lib/sesiune-zilei';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Sesiunea zilei · Iuvo' };

export default async function Sesiune() {
  const utilizator = await cereAprobat();
  const [sesiune, optiuni] = await Promise.all([citesteSesiunea(utilizator), optiuniSesiune(utilizator)]);
  const lipsa = [optiuni.spitale.length === 0 && 'spitale', optiuni.medici.length === 0 && 'medici'].filter((x): x is string => !!x);
  return (
    <>
      <h1>Sesiunea zilei</h1>
      <p className="secundar explicatie">Unde lucrezi azi și pentru cine scrii. Rămân valabile până le schimbi, iar rezultatele noi le preiau.</p>
      {lipsa.length > 0 ? (
        <p className="gol">
          Ca să alegi sesiunea ai nevoie de cel puțin un spital și un medic coordonator. Adaugă-le în{' '}
          <Link href={`/nomenclatoare/${lipsa[0]}`}>Nomenclatoare</Link>.
        </p>
      ) : (
        <FormularSesiune spitale={optiuni.spitale} medici={optiuni.medici} spitalCurent={sesiune.spital?.id ?? null} medicCurent={sesiune.medic?.id ?? null} />
      )}
    </>
  );
}
