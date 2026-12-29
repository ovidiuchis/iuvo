'use client';

import Link from 'next/link';
import { useState } from 'react';
import { procent } from '@/lib/domeniu';
import type { Grupa } from '@/lib/statistici';
import { Segmente } from './Segmente';

const GRUPARI = [
  { valoare: 'modalitati', nume: 'Modalitate', gol: 'Fără modalitate', filtru: 'modalitate' },
  { valoare: 'spitale', nume: 'Spital', gol: 'Fără spital', filtru: 'spital' },
  { valoare: 'medici', nume: 'Medic coordonator', gol: 'Fără medic coordonator', filtru: 'medic' },
  { valoare: 'categorii', nume: 'Categorie', gol: 'Fără categorie', filtru: null },
  { valoare: 'examinari', nume: 'Tip de examinare', gol: 'Fără titlu', filtru: null },
] as const;
type Grupare = (typeof GRUPARI)[number]['valoare'];

/** Aceleași numere, împărțite pe rând după modalitate, spital, medic, categorie sau tip de examinare. */
export function GrupeStatistici({ grupe, adresa }: { grupe: Record<Grupare, Grupa[]>; adresa: string }) {
  const [grupare, setGrupare] = useState<Grupare>('modalitati');
  const definitie = GRUPARI.find((g) => g.valoare === grupare)!;
  const randuri = grupe[grupare];
  const maxim = Math.max(1, ...randuri.map((r) => r.rezultate));

  // Un clic pe un rând îl pune ca filtru pentru toată pagina.
  const legatura = (cheie: string) => {
    const p = new URLSearchParams(adresa);
    p.set(definitie.filtru!, cheie);
    return `?${p}`;
  };

  return (
    <section className="panou coloana statistici-grupe" aria-label="Rezultate și revizii pe grupe">
      <Segmente eticheta="Grupează după" variante={GRUPARI.map(({ valoare, nume }) => ({ valoare, nume }))} valoare={grupare} laSchimbare={setGrupare} />
      <div className="coloana-corp">
        <table className="tabel-fix tabel-statistici">
          <colgroup>
            <col />
            <col style={{ width: 128 }} />
            <col style={{ width: 76 }} />
            <col style={{ width: 108 }} />
            <col style={{ width: 76 }} />
          </colgroup>
          <thead>
            <tr>
              <th>{definitie.nume}</th>
              <th>Rezultate</th>
              <th className="num" title="Au o revizie sau au fost marcate verificate fără modificări">
                Revizuite
              </th>
              <th className="num" title="Ultima revizie are cel puțin o diferență; procentul e din rezultatele grupei">
                Cu diferențe
              </th>
              <th className="num">Diferențe</th>
            </tr>
          </thead>
          <tbody>
            {randuri.map((r) => (
              <tr key={r.cheie ?? ''}>
                <td title={r.nume ?? definitie.gol}>
                  {r.cheie === null ? <span className="secundar">{definitie.gol}</span> : definitie.filtru ? <Link href={legatura(r.cheie)}>{r.nume}</Link> : r.nume}
                </td>
                <td>
                  <span className="bara-numar">
                    <span className="num">{r.rezultate}</span>
                    <span className="linie-bara" aria-hidden="true">
                      <span style={{ width: `${(r.rezultate / maxim) * 100}%` }}>
                        <span style={{ width: `${(r.cuDiferente / r.rezultate) * 100}%` }} />
                      </span>
                    </span>
                  </span>
                </td>
                <td className="num">{r.revizuite || <span className="secundar">–</span>}</td>
                <td className="num">
                  {r.revizuite ? (
                    <>
                      {r.cuDiferente} <span className="secundar">· {procent(r.cuDiferente, r.rezultate)}</span>
                    </>
                  ) : (
                    <span className="secundar">–</span>
                  )}
                </td>
                <td className="num">{r.revizuite ? r.diferente : <span className="secundar">–</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
