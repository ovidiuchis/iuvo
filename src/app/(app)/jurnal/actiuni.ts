'use server';

import { listeazaJurnal, type FiltreJurnal } from '@/lib/jurnal';
import { cereSuperadmin } from '@/lib/sesiune';

const text = (v: unknown) => (typeof v === 'string' ? v : undefined);

/** O pagină din jurnal pentru filtrele date; o cheamă lista la fiecare schimbare de filtru și la încărcarea în trepte. */
export async function cautaInJurnal(f: FiltreJurnal, deLa = 0) {
  const admin = await cereSuperadmin();
  return listeazaJurnal(
    admin,
    { cont: text(f?.cont), grupa: text(f?.grupa), de_la: text(f?.de_la), pana_la: text(f?.pana_la), ip: text(f?.ip) },
    Number(deLa) || 0,
  );
}
