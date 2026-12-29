'use client';

import { useRef, useState } from 'react';
import { faraDiacritice, MODALITATI, type RandNomenclator as Rand, type TipNomenclator } from '@/lib/domeniu';
import { RandNomenclator } from './RandNomenclator';
import { Segmente } from './Segmente';
import { useTastaCautare } from './tasta-cautare';

const textulRandului = (r: Rand) => faraDiacritice([r.nume, r.scurt, r.lung, r.text].filter(Boolean).join(' '));

/** Un nomenclator: rândul de adăugare rămâne sus, lista derulează sub el și se filtrează pe loc. */
export function ListaNomenclator({ tip, randuri, mesajGol }: { tip: TipNomenclator; randuri: Rand[]; mesajGol: string }) {
  const [q, setQ] = useState('');
  const [grup, setGrup] = useState('');
  const [cuArhivate, setCuArhivate] = useState(false);
  const cautare = useRef<HTMLInputElement>(null);
  useTastaCautare(cautare);

  const arhivate = randuri.filter((r) => r.arhivat).length;
  const cuvinte = faraDiacritice(q).split(/\s+/).filter(Boolean);
  const dupaCautare = randuri.filter((r) => (cuArhivate || !r.arhivat) && cuvinte.every((c) => textulRandului(r).includes(c)));
  const grupul = (r: Rand) => (tip === 'regiuni' ? r.modalitate : tip === 'fragmente' ? r.tip : undefined);
  const vizibile = new Set((grup ? dupaCautare.filter((r) => grupul(r) === grup) : dupaCautare).map((r) => r.id));
  const total = randuri.length - (cuArhivate ? 0 : arhivate);
  const filtrat = q !== '' || grup !== '';
  const numar = (g: string) => dupaCautare.filter((r) => grupul(r) === g).length;

  return (
    <>
      <div className="filtre" role="search" aria-label="Filtrează lista">
        <input
          ref={cautare}
          type="search"
          className="cautare"
          aria-label="Caută în listă"
          aria-keyshortcuts="/"
          placeholder="Caută (tasta /)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && q) {
              e.preventDefault();
              setQ('');
            }
          }}
        />
        {tip === 'regiuni' && (
          <Segmente
            eticheta="Modalitate"
            valoare={grup}
            laSchimbare={setGrup}
            variante={[{ valoare: '', nume: 'Toate', numar: dupaCautare.length }, ...MODALITATI.map((m) => ({ valoare: m as string, nume: m as string, numar: numar(m) }))]}
          />
        )}
        {tip === 'fragmente' && (
          <Segmente
            eticheta="Tip"
            valoare={grup}
            laSchimbare={setGrup}
            variante={[
              { valoare: '', nume: 'Toate', numar: dupaCautare.length },
              { valoare: 'fraza', nume: 'Fraze', numar: numar('fraza') },
              { valoare: 'recomandare', nume: 'Recomandări', numar: numar('recomandare') },
            ]}
          />
        )}
        {arhivate > 0 && (
          <label className="bifa">
            <input type="checkbox" checked={cuArhivate} onChange={(e) => setCuArhivate(e.target.checked)} />
            Și arhivatele ({arhivate})
          </label>
        )}
        <p className="filtre-rezumat secundar" role="status">
          <span className="num">{filtrat ? `${vizibile.size} din ${total}` : total}</span>
        </p>
      </div>

      <section className="panou lista intins" aria-label="Lista">
        <RandNomenclator tip={tip} />
        {randuri.map((r) => (
          <RandNomenclator key={r.id + JSON.stringify(r)} tip={tip} rand={r} ascuns={!vizibile.has(r.id)} />
        ))}
        {vizibile.size === 0 && <p className="gol rand-gol">{randuri.length === 0 ? mesajGol : 'Nimic din listă nu se potrivește cu căutarea.'}</p>}
      </section>
    </>
  );
}
