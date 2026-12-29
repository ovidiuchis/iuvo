'use client';

import { useRef, useState } from 'react';
import { salveazaCopierea } from '@/app/(app)/setari/actiuni';
import { FONTURI, MARIMI, familieCss, htmlDeCopiat, type SetariCopiere as Setari, type Spatiere } from '@/lib/copiere';
import { textDeCopiat } from '@/lib/text-rezultat';
import { copiazaRezultatul } from './copiere';
import { Segmente } from './Segmente';

// Text inventat, doar ca să se vadă fontul, rândurile libere și titlul.
const EXEMPLU = textDeCopiat(
  'CT ABDOMEN NATIV SI CU S.C. IV.',
  'Ficat cu dimensiuni normale, contur regulat, structura omogena.\nColecist fara calculi. Cai biliare nedilatate.\nSplina, pancreas, suprarenale: aspect normal.\n\nConcluzii:\nExaminare in limite normale.',
);

const SPATIERI: { valoare: Spatiere; nume: string }[] = [
  { valoare: '1', nume: 'La un rând' },
  { valoare: '1.15', nume: '1,15' },
  { valoare: '1.5', nume: '1,5' },
];

/** Setările de copiere: fiecare alegere se salvează pe loc și se vede imediat în exemplul din dreapta. */
export function SetariCopiere({ initiale }: { initiale: Setari }) {
  const [s, setS] = useState(initiale);
  const [stare, setStare] = useState<{ fel: 'salvat' | 'eroare' | 'copiat'; text: string } | null>(null);
  // Salvările pleacă pe rând, ca ultima alegere să fie și ultima scrisă.
  const coada = useRef<Promise<unknown>>(Promise.resolve());
  const ultima = useRef(0);

  const schimba = (schimbare: Partial<Setari>) => {
    const noi = { ...s, ...schimbare };
    setS(noi);
    const nr = ++ultima.current;
    coada.current = coada.current
      .then(() => salveazaCopierea(noi))
      .then(
        (r) => r,
        () => ({ eroare: 'Nu s-a putut salva. Verifică legătura și alege din nou.' }),
      )
      .then((r) => {
        if (nr !== ultima.current) return;
        setStare(r.eroare ? { fel: 'eroare', text: r.eroare } : { fel: 'salvat', text: 'Salvat' });
      });
  };

  const simplu = s.font === 'simplu';
  const html = htmlDeCopiat(EXEMPLU, s);

  return (
    <div className="ecran">
      <div className="bara">
        <h1>Setări</h1>
        <span className={stare?.fel === 'eroare' ? 'eroare' : 'stare-setari'} role="status">
          {stare?.text}
        </span>
      </div>
      <div className="doua-coloane setari-coloane intins">
        <section className="panou coloana" aria-labelledby="titlu-copiere">
          <h2 id="titlu-copiere">Copiere</h2>
          <div className="coloana-corp setari-campuri">
            <p className="secundar">Cum ajunge rezultatul în sistemul spitalului sau în Word când îl lipești.</p>
            <fieldset className="alegere">
              <legend>Font</legend>
              {FONTURI.map((f) => (
                <label key={f}>
                  <input type="radio" name="font" value={f} checked={s.font === f} onChange={() => schimba({ font: f })} autoFocus={s.font === f} />
                  {f === 'simplu' ? (
                    <span>
                      Fără formatare <span className="secundar">(text simplu)</span>
                    </span>
                  ) : (
                    <span style={{ fontFamily: familieCss(f) }}>{f}</span>
                  )}
                </label>
              ))}
            </fieldset>
            <fieldset className="grup-setari" disabled={simplu}>
              <legend className="ascuns">Formatare</legend>
              <div className="camp">
                <span>Mărime, în puncte</span>
                <Segmente eticheta="Mărimea fontului, în puncte" variante={MARIMI.map((m) => ({ valoare: String(m), nume: String(m) }))} valoare={String(s.marime)} laSchimbare={(m) => schimba({ marime: Number(m) })} />
              </div>
              <div className="camp">
                <span>Spațiere între rânduri</span>
                <Segmente eticheta="Spațierea între rânduri" variante={SPATIERI} valoare={s.spatiere} laSchimbare={(spatiere) => schimba({ spatiere })} />
              </div>
              <label className="bifa">
                <input type="checkbox" checked={s.titlu_ingrosat} onChange={(e) => schimba({ titlu_ingrosat: e.target.checked })} />
                <span>Titlul examinării îngroșat</span>
              </label>
            </fieldset>
          </div>
        </section>
        <section className="panou coloana" aria-labelledby="titlu-exemplu">
          <h2 id="titlu-exemplu">Cum arată lipit</h2>
          <div className="coloana-corp">
            {html ? <div className="exemplu-copiere" dangerouslySetInnerHTML={{ __html: html }} /> : <pre className="exemplu-copiere simplu">{EXEMPLU}</pre>}
          </div>
          <div className="bara-actiuni setari-proba">
            <span className="secundar">
              {simplu
                ? 'Se copiază doar textul: ia fontul și mărimea din documentul în care îl lipești. Mărimea, spațierea și titlul îngroșat se aplică doar când alegi un font.'
                : 'Se copiază textul cu acest aspect. Un câmp care primește doar text îl ia fără formatare. Dacă Word îl arată cu fontul documentului, e setat să îmbine formatarea la lipire: Fișier, Opțiuni, Complex, „Lipirea din alte programe”, alege „Se păstrează formatarea sursei”.'}
            </span>
            <button
              type="button"
              className="buton"
              onClick={async () => {
                const reusit = await copiazaRezultatul(EXEMPLU, s);
                ultima.current++;
                setStare(reusit ? { fel: 'copiat', text: 'Exemplul e copiat: lipește-l în Word ca să-l vezi.' } : { fel: 'eroare', text: 'Browserul nu a permis copierea.' });
              }}
            >
              Copiază exemplul
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
