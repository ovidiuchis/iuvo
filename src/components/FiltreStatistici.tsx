'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { MODALITATI } from '@/lib/domeniu';
import { Segmente } from './Segmente';

export type ValoriFiltre = { perioada: string; de: string; pana: string; modalitate: string; spital: string; medic: string };
type Optiune = { id: string; nume: string };

const PERIOADE = [
  { valoare: 'luna', nume: 'Luna' },
  { valoare: '3luni', nume: '3 luni' },
  { valoare: 'an', nume: 'Anul' },
  { valoare: '12luni', nume: '12 luni' },
  { valoare: 'tot', nume: 'Tot' },
];

/** Filtrele statisticilor. Fiecare schimbare recalculează pagina pe loc; alegerile stau în adresă. */
export function FiltreStatistici({ valori, spitale, medici }: { valori: ValoriFiltre; spitale: Optiune[]; medici: Optiune[] }) {
  const router = useRouter();
  const cale = usePathname();
  const [inLucru, incepe] = useTransition();

  function schimba(schimbari: Partial<ValoriFiltre>) {
    const v = { ...valori, ...schimbari };
    const p = new URLSearchParams();
    // Datele scrise de mână au întâietate; o perioadă predefinită le șterge.
    if (v.de || v.pana) {
      if (v.de) p.set('de', v.de);
      if (v.pana) p.set('pana', v.pana);
    } else if (v.perioada !== 'an') p.set('perioada', v.perioada);
    if (v.modalitate) p.set('modalitate', v.modalitate);
    if (v.spital) p.set('spital', v.spital);
    if (v.medic) p.set('medic', v.medic);
    const sir = p.toString();
    incepe(() => router.replace(sir ? `${cale}?${sir}` : cale, { scroll: false }));
  }

  return (
    <div className="filtre" role="search" aria-label="Filtrează statisticile" aria-busy={inLucru}>
      <Segmente eticheta="Perioada" variante={PERIOADE} valoare={valori.perioada} laSchimbare={(perioada) => schimba({ perioada, de: '', pana: '' })} />
      <span className="camp-data">
        <input type="date" aria-label="De la data" title="De la data" value={valori.de} max={valori.pana || undefined} onChange={(e) => schimba({ de: e.target.value })} />
        <span aria-hidden="true">–</span>
        <input type="date" aria-label="Până la data" title="Până la data" value={valori.pana} min={valori.de || undefined} onChange={(e) => schimba({ pana: e.target.value })} />
      </span>
      <select aria-label="Modalitate" value={valori.modalitate} onChange={(e) => schimba({ modalitate: e.target.value })}>
        <option value="">Toate modalitățile</option>
        {MODALITATI.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <select aria-label="Spital" value={valori.spital} onChange={(e) => schimba({ spital: e.target.value })}>
        <option value="">Toate spitalele</option>
        {spitale.map((s) => (
          <option key={s.id} value={s.id}>
            {s.nume}
          </option>
        ))}
      </select>
      <select aria-label="Medic coordonator" value={valori.medic} onChange={(e) => schimba({ medic: e.target.value })}>
        <option value="">Toți medicii</option>
        {medici.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nume}
          </option>
        ))}
      </select>
    </div>
  );
}
