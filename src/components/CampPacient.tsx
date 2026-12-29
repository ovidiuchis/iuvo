'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { cautaPacientii } from '@/app/(app)/redactare/actiuni';
import type { PacientGasit } from '@/lib/pacienti';

export type PacientAles = { id: string | null; nume: string; an: number | null };

/**
 * Numele pacientului, cu căutare printre pacienții contului în timp ce scrii.
 * Săgețile aleg din listă, Enter sau Tab confirmă. Dacă numele nu există întocmai, varianta implicită e „pacient nou”.
 */
export function CampPacient({
  valoare,
  laAlegere,
  autoFocus,
  refCamp,
}: {
  valoare: PacientAles;
  laAlegere: (p: PacientAles, prinEnter: boolean) => void;
  autoFocus?: boolean;
  refCamp?: React.RefObject<HTMLInputElement | null>;
}) {
  const [text, setText] = useState(valoare.nume);
  const [gasiti, setGasiti] = useState<PacientGasit[]>([]);
  const [deschis, setDeschis] = useState(false);
  const [activ, setActiv] = useState(0);
  const cerere = useRef(0);
  const idLista = useId();

  useEffect(() => setText(valoare.nume), [valoare.nume, valoare.id]);

  const curat = text.trim().replace(/\s+/g, ' ');
  const exact = gasiti.findIndex((p) => p.nume.toLowerCase() === curat.toLowerCase());
  // Ultima variantă e mereu „pacient nou”, dacă numele scris nu există deja întocmai.
  const variante = gasiti.length + (exact < 0 && curat ? 1 : 0);
  const schimbat = curat !== valoare.nume;

  function laScris(nou: string) {
    setText(nou);
    setDeschis(true);
    const numar = ++cerere.current;
    if (nou.trim().length < 2) {
      setGasiti([]);
      setActiv(0);
      return;
    }
    setTimeout(async () => {
      if (numar !== cerere.current) return;
      const lista = await cautaPacientii(nou);
      if (numar !== cerere.current) return;
      setGasiti(lista);
      const e = lista.findIndex((p) => p.nume.toLowerCase() === nou.trim().replace(/\s+/g, ' ').toLowerCase());
      setActiv(e >= 0 ? e : lista.length);
    }, 150);
  }

  function confirma(prinEnter: boolean) {
    if (!curat) return false;
    const p = gasiti[activ];
    laAlegere(p ? { id: p.id, nume: p.nume, an: p.an_nastere } : { id: null, nume: curat, an: valoare.id ? null : valoare.an }, prinEnter);
    setDeschis(false);
    return true;
  }

  return (
    <span className="camp-pacient">
      <input
        ref={refCamp}
        role="combobox"
        aria-label="Numele pacientului"
        aria-expanded={deschis && variante > 0}
        aria-controls={idLista}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => laScris(e.target.value)}
        onBlur={() => {
          // Un nume schimbat și părăsit fără confirmare revine la pacientul legat, ca să nu rămână pe ecran ceva nesalvat.
          setDeschis(false);
          if (schimbat && valoare.id) setText(valoare.nume);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!variante) return;
            e.preventDefault();
            setDeschis(true);
            setActiv((a) => (a + (e.key === 'ArrowDown' ? 1 : variante - 1)) % variante);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (schimbat || !valoare.nume) confirma(true);
            else laAlegere(valoare, true);
          } else if (e.key === 'Tab' && !e.shiftKey && schimbat) {
            confirma(false);
          } else if (e.key === 'Escape' && deschis) {
            e.preventDefault();
            setDeschis(false);
            setText(valoare.nume);
          }
        }}
      />
      {deschis && variante > 0 && schimbat && (
        <ul id={idLista} role="listbox" className="lista-plutitoare">
          {gasiti.map((p, i) => (
            <li
              key={p.id}
              role="option"
              aria-selected={i === activ}
              onMouseDown={(e) => {
                e.preventDefault();
                laAlegere({ id: p.id, nume: p.nume, an: p.an_nastere }, true);
                setDeschis(false);
              }}
            >
              <span className="taiat">{p.nume}</span>
              <span className="secundar num">
                {p.an_nastere ? `${p.an_nastere} · ` : ''}
                {p.examinari === 0 ? 'fără examinări' : `${p.examinari} ${p.examinari === 1 ? 'examinare' : 'examinări'}, ultima ${p.ultima}`}
              </span>
            </li>
          ))}
          {exact < 0 && curat && (
            <li
              role="option"
              aria-selected={activ === gasiti.length}
              onMouseDown={(e) => {
                e.preventDefault();
                laAlegere({ id: null, nume: curat, an: null }, true);
                setDeschis(false);
              }}
            >
              <span className="taiat">Pacient nou: {curat}</span>
            </li>
          )}
        </ul>
      )}
    </span>
  );
}
