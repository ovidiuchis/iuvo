'use client';

import { useRef, useState, useTransition } from 'react';
import { arhiveazaRand, salveazaRand, stergeRandPrescurtare } from '@/app/(app)/nomenclatoare/actiuni';
import { MODALITATI, type RandNomenclator as Rand, type TipNomenclator } from '@/lib/domeniu';
import type { StareFormular } from '@/lib/erori';

const ETICHETA_NUME: Record<TipNomenclator, string> = {
  spitale: 'Numele spitalului',
  medici: 'Numele medicului',
  regiuni: 'Regiunea',
  categorii: 'Categoria',
  prescurtari: 'Prescurtarea',
  fragmente: 'Textul',
};

/** Un rând de nomenclator. Fără `rand`, e rândul de adăugare din capul listei. */
export function RandNomenclator({ tip, rand, ascuns = false }: { tip: TipNomenclator; rand?: Rand; ascuns?: boolean }) {
  const [stare, setStare] = useState<StareFormular>({});
  const [modificat, setModificat] = useState(false);
  const [inLucru, incepe] = useTransition();
  const formular = useRef<HTMLFormElement>(null);
  const nou = !rand;
  const arhivat = !!rand?.arhivat;

  function ruleaza(actiune: () => Promise<StareFormular>, dupa?: () => void) {
    incepe(async () => {
      const rezultat = await actiune();
      setStare(rezultat);
      if (rezultat.ok) {
        setModificat(false);
        dupa?.();
      }
    });
  }

  function laTrimitere(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const date = new FormData(e.currentTarget);
    ruleaza(
      () => salveazaRand(tip, rand?.id ?? null, date),
      () => {
        if (!nou) return;
        formular.current?.reset();
        formular.current?.querySelector<HTMLElement>('input, textarea')?.focus();
      },
    );
  }

  const camp = { disabled: arhivat, onChange: () => setModificat(true) };

  return (
    <form
      ref={formular}
      onSubmit={laTrimitere}
      hidden={ascuns}
      className={`rand-nomenclator${nou ? ' rand-nou' : ''}${arhivat ? ' rand-arhivat' : ''}`}
    >
      {tip === 'regiuni' && (
        <select name="modalitate" aria-label="Modalitatea" defaultValue={rand?.modalitate ?? 'CT'} {...camp}>
          {MODALITATI.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      )}
      {tip === 'fragmente' && (
        <select name="tip" aria-label="Tipul" defaultValue={rand?.tip ?? 'fraza'} {...camp}>
          <option value="fraza">Frază</option>
          <option value="recomandare">Recomandare</option>
        </select>
      )}
      {tip === 'prescurtari' ? (
        <>
          <input name="scurt" aria-label="Prescurtarea" placeholder={nou ? 'Prescurtarea' : undefined} defaultValue={rand?.scurt} required {...camp} className="ingust" />
          <input name="lung" aria-label="Forma lungă" placeholder={nou ? 'Forma lungă' : undefined} defaultValue={rand?.lung ?? ''} {...camp} />
          <select name="mod" aria-label="Ce se face cu ea" defaultValue={rand?.mod ?? 'extinde'} {...camp}>
            <option value="extinde">Se extinde</option>
            <option value="tolereaza">Se tolerează</option>
          </select>
        </>
      ) : tip === 'fragmente' ? (
        // Frazele sunt lungi: câmpul crește cât textul, iar Enter salvează în loc să rupă rândul.
        <textarea
          name="text"
          rows={1}
          aria-label={ETICHETA_NUME[tip]}
          placeholder={nou ? ETICHETA_NUME[tip] : undefined}
          defaultValue={rand?.text}
          required
          spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              formular.current?.requestSubmit();
            }
          }}
          {...camp}
        />
      ) : (
        <input name="nume" aria-label={ETICHETA_NUME[tip]} placeholder={nou ? ETICHETA_NUME[tip] : undefined} defaultValue={rand?.nume} required {...camp} />
      )}

      <span className="rand-actiuni">
        {stare.eroare && (
          <span className="eroare" role="alert">
            {stare.eroare}
          </span>
        )}
        {nou ? (
          <button className="buton principal" disabled={inLucru}>
            Adaugă
          </button>
        ) : (
          <>
            {modificat && (
              <button className="buton mic" disabled={inLucru}>
                Salvează
              </button>
            )}
            {tip === 'prescurtari' ? (
              <button type="button" className="buton mic" disabled={inLucru} onClick={() => ruleaza(() => stergeRandPrescurtare(rand.id))}>
                Șterge
              </button>
            ) : (
              <button type="button" className="buton mic" disabled={inLucru} onClick={() => ruleaza(() => arhiveazaRand(tip, rand.id, !arhivat))}>
                {arhivat ? 'Readu în listă' : 'Arhivează'}
              </button>
            )}
          </>
        )}
      </span>
    </form>
  );
}
