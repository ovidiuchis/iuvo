'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { faraDiacritice, MODALITATI, NUME_CONTRAST } from '@/lib/domeniu';
import type { SablonInLista } from '@/lib/sabloane';
import { Segmente } from './Segmente';
import { useTastaCautare } from './tasta-cautare';

export type FiltreLista = { q: string; modalitate: string; regiune: string; eticheta: string; arhivate: boolean };

const FARA_FILTRE: FiltreLista = { q: '', modalitate: '', regiune: '', eticheta: '', arhivate: false };

/** Lista de șabloane, filtrată pe loc la fiecare tastă sau clic. Filtrele se țin și în adresă, ca să le regăsești la întoarcere. */
export function ListaSabloane({ sabloane, initial }: { sabloane: SablonInLista[]; initial: FiltreLista }) {
  const [f, setF] = useState(initial);
  const router = useRouter();
  const cautare = useRef<HTMLInputElement>(null);
  const corp = useRef<HTMLTableSectionElement>(null);
  useTastaCautare(cautare);

  useEffect(() => {
    const p = new URLSearchParams();
    if (f.q) p.set('q', f.q);
    if (f.modalitate) p.set('modalitate', f.modalitate);
    if (f.regiune) p.set('regiune', f.regiune);
    if (f.eticheta) p.set('eticheta', f.eticheta);
    if (f.arhivate) p.set('arhivate', '1');
    const sir = p.toString();
    window.history.replaceState(null, '', sir ? `?${sir}` : window.location.pathname);
  }, [f]);

  const arhivate = useMemo(() => sabloane.filter((s) => s.arhivat).length, [sabloane]);
  const etichete = useMemo(() => [...new Set(sabloane.flatMap((s) => s.etichete))].sort(), [sabloane]);

  // Căutarea și arhiva se aplică întâi, ca numerele de pe modalități să arate ce ai găsi dacă apeși.
  const cautat = useMemo(() => {
    const cuvinte = faraDiacritice(f.q).split(/\s+/).filter(Boolean);
    return sabloane.filter((s) => {
      if (s.arhivat && !f.arhivate) return false;
      if (f.eticheta && !s.etichete.includes(f.eticheta)) return false;
      const text = faraDiacritice([s.titlu, s.varianta, s.regiune ?? '', s.modalitate, ...s.etichete].join(' '));
      return cuvinte.every((c) => text.includes(c));
    });
  }, [sabloane, f.q, f.arhivate, f.eticheta]);

  const peModalitate = f.modalitate ? cautat.filter((s) => s.modalitate === f.modalitate) : cautat;
  const regiuni = [...new Set(peModalitate.map((s) => s.regiune).filter((r): r is string => !!r))].sort((a, b) => a.localeCompare(b, 'ro'));
  const vizibile = f.regiune ? peModalitate.filter((s) => s.regiune === f.regiune) : peModalitate;
  const filtrat = f.q !== '' || f.modalitate !== '' || f.regiune !== '' || f.eticheta !== '' || f.arhivate;
  const total = sabloane.length - (f.arhivate ? 0 : arhivate);

  const legaturi = () => [...(corp.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])];

  function laTastaInLista(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const toate = legaturi();
    const i = toate.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) cautare.current?.focus();
    else toate[i + (e.key === 'ArrowDown' ? 1 : -1)]?.focus();
  }

  return (
    <>
      <div className="filtre" role="search" aria-label="Filtrează șabloanele">
        <input
          ref={cautare}
          type="search"
          className="cautare"
          aria-label="Caută în titlu, variantă, regiune și etichete"
          aria-keyshortcuts="/"
          placeholder="Caută (tasta /)"
          value={f.q}
          autoFocus
          onChange={(e) => setF({ ...f, q: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              legaturi()[0]?.focus();
            } else if (e.key === 'Enter' && vizibile.length > 0) {
              router.push(`/sabloane/${vizibile[0].id}`);
            } else if (e.key === 'Escape' && f.q) {
              e.preventDefault();
              setF({ ...f, q: '' });
            }
          }}
        />
        <Segmente
          eticheta="Modalitate"
          valoare={f.modalitate}
          laSchimbare={(modalitate) => setF({ ...f, modalitate, regiune: '' })}
          variante={[
            { valoare: '', nume: 'Toate', numar: cautat.length },
            ...MODALITATI.map((m) => ({ valoare: m as string, nume: m as string, numar: cautat.filter((s) => s.modalitate === m).length })),
          ]}
        />
        <select aria-label="Regiune" value={f.regiune} onChange={(e) => setF({ ...f, regiune: e.target.value })}>
          <option value="">Toate regiunile</option>
          {regiuni.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        {etichete.length > 0 && (
          <select aria-label="Etichetă" value={f.eticheta} onChange={(e) => setF({ ...f, eticheta: e.target.value })}>
            <option value="">Toate etichetele</option>
            {etichete.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        )}
        {arhivate > 0 && (
          <label className="bifa">
            <input type="checkbox" checked={f.arhivate} onChange={(e) => setF({ ...f, arhivate: e.target.checked })} />
            Și arhivatele
          </label>
        )}
        <p className="filtre-rezumat secundar" role="status">
          <span className="num">{filtrat ? `${vizibile.length} din ${total}` : total}</span>
          {filtrat && (
            <button type="button" className="legatura" onClick={() => setF(FARA_FILTRE)}>
              Șterge filtrele
            </button>
          )}
        </p>
      </div>

      {vizibile.length === 0 ? (
        <p className="gol">
          {sabloane.length === 0
            ? 'Niciun șablon încă. Începe cu „Șablon nou”: scrii textul de pornire pentru un tip de examinare, iar la redactare pleci de la el.'
            : 'Niciun șablon nu se potrivește cu filtrele.'}
        </p>
      ) : (
        <section className="panou intins des" aria-label="Șabloane">
          <table className="tabel-fix">
            <colgroup>
              <col />
              <col style={{ width: 104 }} />
              <col style={{ width: '22%' }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 150 }} />
            </colgroup>
            <thead>
              <tr>
                <th>Titlu</th>
                <th>Modalitate</th>
                <th>Regiune</th>
                <th>Contrast</th>
                <th>Etichete</th>
              </tr>
            </thead>
            <tbody ref={corp} onKeyDown={laTastaInLista}>
              {vizibile.map((s) => (
                <tr key={s.id} className={s.arhivat ? 'rand-arhivat' : undefined}>
                  <td title={s.varianta ? `${s.titlu} · ${s.varianta}` : s.titlu}>
                    <Link href={`/sabloane/${s.id}`}>{s.titlu}</Link>
                    {s.varianta && <span className="secundar"> · {s.varianta}</span>}
                    {s.arhivat && <span className="secundar"> · arhivat</span>}
                  </td>
                  <td>{s.modalitate}</td>
                  <td title={s.regiune ?? undefined}>{s.regiune}</td>
                  <td>{NUME_CONTRAST[s.contrast]}</td>
                  <td title={s.etichete.join(', ') || undefined}>
                    {s.etichete.map((e) => (
                      <span key={e} className="eticheta">
                        {e}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
