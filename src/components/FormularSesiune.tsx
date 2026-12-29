'use client';

import { useState, useTransition } from 'react';
import { alegeSesiunea } from '@/app/(app)/sesiune/actiuni';
import type { Nume } from '@/lib/sesiune-zilei';

function Alegere({ titlu, nume, variante, valoare, laSchimbare, autoFocus }: { titlu: string; nume: string; variante: Nume[]; valoare: string; laSchimbare: (id: string) => void; autoFocus?: boolean }) {
  return (
    <fieldset className="alegere">
      <legend>{titlu}</legend>
      {variante.map((v, i) => (
        <label key={v.id}>
          <input type="radio" name={nume} value={v.id} checked={valoare === v.id} onChange={() => laSchimbare(v.id)} autoFocus={autoFocus && (valoare ? valoare === v.id : i === 0)} />
          <span>{v.nume}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Alegerea sesiunii zilei. Săgețile schimbă varianta, Tab trece la lista următoare, Enter salvează. */
export function FormularSesiune({ spitale, medici, spitalCurent, medicCurent }: { spitale: Nume[]; medici: Nume[]; spitalCurent: string | null; medicCurent: string | null }) {
  const [spital, setSpital] = useState(spitalCurent ?? (spitale.length === 1 ? spitale[0].id : ''));
  const [medic, setMedic] = useState(medicCurent ?? (medici.length === 1 ? medici[0].id : ''));
  const [eroare, setEroare] = useState<string>();
  const [inLucru, incepe] = useTransition();
  return (
    <form
      className="panou formular-sesiune"
      onSubmit={(e) => {
        e.preventDefault();
        incepe(async () => setEroare((await alegeSesiunea(spital, medic))?.eroare));
      }}
    >
      <div className="alegeri">
        <Alegere titlu="Spitalul" nume="spital" variante={spitale} valoare={spital} laSchimbare={setSpital} autoFocus />
        <Alegere titlu="Medicul coordonator" nume="medic" variante={medici} valoare={medic} laSchimbare={setMedic} />
      </div>
      <div className="bara-actiuni">
        {eroare && (
          <span className="eroare" role="alert">
            {eroare}
          </span>
        )}
        <button className="buton principal" disabled={inLucru || !spital || !medic}>
          Salvează sesiunea
        </button>
      </div>
    </form>
  );
}
