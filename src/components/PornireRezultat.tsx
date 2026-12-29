'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, useTransition } from 'react';
import { pornesteRezultatul } from '@/app/(app)/redactare/actiuni';
import { faraDiacritice, MODALITATI, NUME_CONTRAST } from '@/lib/domeniu';
import type { CiornaDeschisa } from '@/lib/rezultate';
import type { SablonInLista } from '@/lib/sabloane';
import { CampPacient, type PacientAles } from './CampPacient';
import { Segmente } from './Segmente';
import { useTastaCautare } from './tasta-cautare';

export type SablonDePornire = SablonInLista & { ultima: string | null };

/** Pornirea unui rezultat: pacientul, apoi șablonul. Totul din tastatură: scrii, săgeți, Enter. */
export function PornireRezultat({ sabloane, ciorne }: { sabloane: SablonDePornire[]; ciorne: CiornaDeschisa[] }) {
  const [pacient, setPacient] = useState<PacientAles>({ id: null, nume: '', an: null });
  const [q, setQ] = useState('');
  const [modalitate, setModalitate] = useState('');
  const [regiune, setRegiune] = useState('');
  const [activ, setActiv] = useState(0);
  const [eroare, setEroare] = useState<string>();
  const [inLucru, incepe] = useTransition();
  const campPacient = useRef<HTMLInputElement>(null);
  const campAn = useRef<HTMLInputElement>(null);
  const cautare = useRef<HTMLInputElement>(null);
  const corp = useRef<HTMLTableSectionElement>(null);
  useTastaCautare(cautare);

  const cautat = useMemo(() => {
    const cuvinte = faraDiacritice(q).split(/\s+/).filter(Boolean);
    return sabloane.filter((s) => {
      const text = faraDiacritice([s.titlu, s.varianta, s.regiune ?? '', s.modalitate, ...s.etichete].join(' '));
      return cuvinte.every((c) => text.includes(c));
    });
  }, [sabloane, q]);
  const peModalitate = modalitate ? cautat.filter((s) => s.modalitate === modalitate) : cautat;
  const regiuni = [...new Set(peModalitate.map((s) => s.regiune).filter((r): r is string => !!r))].sort((a, b) => a.localeCompare(b, 'ro'));
  const vizibile = regiune ? peModalitate.filter((s) => s.regiune === regiune) : peModalitate;
  const ales = Math.min(activ, Math.max(vizibile.length - 1, 0));

  function porneste(sablon: SablonDePornire | undefined) {
    if (!sablon || inLucru) return;
    if (!pacient.nume.trim()) {
      setEroare('Scrie întâi numele pacientului.');
      campPacient.current?.focus();
      return;
    }
    setEroare(undefined);
    incepe(async () => setEroare((await pornesteRezultatul(sablon.id, pacient))?.eroare));
  }

  function muta(pas: number) {
    const nou = Math.min(Math.max(ales + pas, 0), vizibile.length - 1);
    setActiv(nou);
    corp.current?.children[nou]?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <div className="ecran">
      <div className="bara">
        <h1>Rezultat nou</h1>
        {eroare && (
          <span className="eroare" role="alert">
            {eroare}
          </span>
        )}
      </div>

      {ciorne.length > 0 && (
        <p className="ciorne">
          <span className="secundar">Ciorne deschise:</span>
          {ciorne.map((c) => (
            <Link key={c.id} href={`/redactare/${c.id}`} title={`${c.pacient} · ${c.titlu}`}>
              {c.pacient} · {c.titlu}
            </Link>
          ))}
        </p>
      )}

      <div className="filtre pornire-pacient">
        <label className="camp camp-nume">
          <span>Pacient</span>
          <CampPacient
            refCamp={campPacient}
            autoFocus
            valoare={pacient}
            laAlegere={(p, prinEnter) => {
              setPacient(p);
              setEroare(undefined);
              if (prinEnter) (p.id ? cautare : campAn).current?.focus();
            }}
          />
        </label>
        <label className="camp camp-an">
          <span>Anul nașterii (opțional)</span>
          <input
            ref={campAn}
            inputMode="numeric"
            maxLength={4}
            className="num"
            value={pacient.an ?? ''}
            onChange={(e) => setPacient({ ...pacient, an: e.target.value.replace(/\D/g, '') ? Number(e.target.value.replace(/\D/g, '')) : null })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                cautare.current?.focus();
              }
            }}
          />
        </label>
      </div>

      <div className="filtre" role="search" aria-label="Alege șablonul">
        <input
          ref={cautare}
          type="search"
          className="cautare"
          role="combobox"
          aria-expanded="true"
          aria-controls="sabloane-pornire"
          aria-activedescendant={vizibile[ales] ? `sablon-${vizibile[ales].id}` : undefined}
          aria-label="Caută șablonul"
          aria-keyshortcuts="/"
          placeholder="Caută șablonul (tasta /), apoi Enter"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActiv(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              muta(e.key === 'ArrowDown' ? 1 : -1);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              porneste(vizibile[ales]);
            } else if (e.key === 'Escape' && q) {
              e.preventDefault();
              setQ('');
            }
          }}
        />
        <Segmente
          eticheta="Modalitate"
          valoare={modalitate}
          laSchimbare={(m) => {
            setModalitate(m);
            setRegiune('');
            setActiv(0);
          }}
          variante={[
            { valoare: '', nume: 'Toate', numar: cautat.length },
            ...MODALITATI.map((m) => ({ valoare: m as string, nume: m as string, numar: cautat.filter((s) => s.modalitate === m).length })),
          ]}
        />
        <select
          aria-label="Regiune"
          value={regiune}
          onChange={(e) => {
            setRegiune(e.target.value);
            setActiv(0);
          }}
        >
          <option value="">Toate regiunile</option>
          {regiuni.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <p className="filtre-rezumat secundar" role="status">
          <span className="num">{vizibile.length}</span>
        </p>
      </div>

      {vizibile.length === 0 ? (
        <p className="gol">
          {sabloane.length === 0 ? (
            <>
              Nu ai încă niciun șablon. Scrie-l pe primul în <Link href="/sabloane/nou">Șabloane</Link>.
            </>
          ) : (
            'Niciun șablon nu se potrivește.'
          )}
        </p>
      ) : (
        <section className="panou intins des" aria-label="Șabloane">
          <table className="tabel-fix tabel-alegere">
            <colgroup>
              <col />
              <col style={{ width: 104 }} />
              <col style={{ width: '22%' }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 130 }} />
            </colgroup>
            <thead>
              <tr>
                <th>Titlu</th>
                <th>Modalitate</th>
                <th>Regiune</th>
                <th>Contrast</th>
                <th>Ultima folosire</th>
              </tr>
            </thead>
            <tbody ref={corp} id="sabloane-pornire" role="listbox" aria-label="Șabloane">
              {vizibile.map((s, i) => (
                <tr key={s.id} id={`sablon-${s.id}`} role="option" aria-selected={i === ales} onClick={() => porneste(s)}>
                  <td title={s.varianta ? `${s.titlu} · ${s.varianta}` : s.titlu}>
                    {s.titlu}
                    {s.varianta && <span className="secundar"> · {s.varianta}</span>}
                  </td>
                  <td>{s.modalitate}</td>
                  <td title={s.regiune ?? undefined}>{s.regiune}</td>
                  <td>{NUME_CONTRAST[s.contrast]}</td>
                  <td className="num secundar">{s.ultima?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
