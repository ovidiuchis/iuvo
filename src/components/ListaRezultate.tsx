'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cautaInRezultate } from '@/app/(app)/rezultate/actiuni';
import { dataRo, MODALITATI, NUME_STARE } from '@/lib/domeniu';
import type { FiltreRezultate, Optiune, RandRezultat } from '@/lib/lista-rezultate';
import { Segmente } from './Segmente';
import { useTastaCautare } from './tasta-cautare';

type Filtre = Required<FiltreRezultate>;
type Pagina = { randuri: RandRezultat[]; total: number };

const FARA_FILTRE: Filtre = { q: '', de_la: '', pana_la: '', modalitate: '', spital: '', medic: '', stare: '', categorie: '', revizie: '' };

/** Textul căutării se ține în filă, nu în adresă; se șterge la ieșirea din cont (ButonIesire). */
const CHEIE_CAUTARE = 'iuvo:cautare-rezultate';

/** Unde duce un rând: ciorna se redeschide în redactare, restul se citesc în pagina rezultatului. */
/** În listă anul are două cifre, ca data să încapă întreagă; întreagă apare la trecerea cu mouse-ul și în pagina rezultatului. */
const dataScurta = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(2, 4)}`;

const adresa = (r: RandRezultat) => (r.stare === 'ciorna' ? `/redactare/${r.id}` : `/rezultate/${r.id}`);

/**
 * Rezultatele contului. Filtrele se aplică pe loc, dar căutarea o face serverul (pot fi mii de rezultate):
 * la tastare se așteaptă o clipă, iar rândurile vin în trepte, pe măsură ce cobori în listă.
 */
export function ListaRezultate({ initial, prima, optiuni }: { initial: Filtre; prima: Pagina; optiuni: { spitale: Optiune[]; medici: Optiune[]; categorii: Optiune[] } }) {
  const [f, setF] = useState(initial);
  const [pagina, setPagina] = useState(prima);
  const [inLucru, setInLucru] = useState(false);
  const router = useRouter();
  const cautare = useRef<HTMLInputElement>(null);
  const corp = useRef<HTMLTableSectionElement>(null);
  const santinela = useRef<HTMLDivElement>(null);
  const cerere = useRef(0);
  const primaTrecere = useRef(true);
  useTastaCautare(cautare);

  // La fiecare schimbare de filtru: adresa ține pasul, iar lista se cere din nou. Doar tastarea așteaptă.
  const anterior = useRef(f);
  useEffect(() => {
    if (primaTrecere.current) {
      primaTrecere.current = false;
      return;
    }
    // Numele căutat nu ajunge în adresă (istoricul browserului, jurnalele serverului): stă doar în fila aceasta.
    const p = new URLSearchParams();
    for (const [cheie, valoare] of Object.entries(f)) if (valoare && cheie !== 'q') p.set(cheie, valoare);
    try {
      if (f.q) sessionStorage.setItem(CHEIE_CAUTARE, f.q);
      else sessionStorage.removeItem(CHEIE_CAUTARE);
    } catch {}
    const sir = p.toString();
    window.history.replaceState(null, '', sir ? `?${sir}` : window.location.pathname);

    const doarText = anterior.current.q !== f.q;
    anterior.current = f;
    const numar = ++cerere.current;
    setInLucru(true);
    const ceas = setTimeout(
      async () => {
        const noua = await cautaInRezultate(f);
        if (numar !== cerere.current) return;
        setPagina(noua);
        setInLucru(false);
      },
      doarText ? 200 : 0,
    );
    return () => clearTimeout(ceas);
  }, [f]);

  // La întoarcerea în listă, căutarea din fila aceasta revine.
  useEffect(() => {
    try {
      const pastrat = sessionStorage.getItem(CHEIE_CAUTARE);
      if (pastrat) setF((v) => (v.q ? v : { ...v, q: pastrat }));
    } catch {}
  }, []);

  const maiSunt = pagina.randuri.length < pagina.total;

  async function maiMulte() {
    if (inLucru || !maiSunt) return;
    const numar = ++cerere.current;
    setInLucru(true);
    const urmatoarea = await cautaInRezultate(f, pagina.randuri.length);
    if (numar !== cerere.current) return;
    setPagina((p) => ({ total: urmatoarea.total, randuri: [...p.randuri, ...urmatoarea.randuri.filter((r) => !p.randuri.some((x) => x.id === r.id))] }));
    setInLucru(false);
  }

  // Când capătul listei intră în vedere, vin următoarele rânduri.
  const maiMulteRef = useRef(maiMulte);
  maiMulteRef.current = maiMulte;
  useEffect(() => {
    const tinta = santinela.current;
    if (!tinta) return;
    const observator = new IntersectionObserver((intrari) => intrari[0].isIntersecting && maiMulteRef.current());
    observator.observe(tinta);
    return () => observator.disconnect();
  }, [maiSunt, pagina.randuri.length]);

  const filtrat = Object.values(f).some(Boolean);
  // Săgețile merg pe numele pacienților; „Adaugă revizia” de pe rând se ajunge cu Tab.
  const legaturi = () => [...(corp.current?.querySelectorAll<HTMLAnchorElement>('td:first-child a') ?? [])];

  function laTastaInLista(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const toate = legaturi();
    const i = toate.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) cautare.current?.focus();
    else toate[i + (e.key === 'ArrowDown' ? 1 : -1)]?.focus();
  }

  const alegere = (eticheta: string, cheie: 'spital' | 'medic' | 'categorie', toate: string, lista: Optiune[]) =>
    lista.length > 0 && (
      <select aria-label={eticheta} value={f[cheie]} onChange={(e) => setF({ ...f, [cheie]: e.target.value })}>
        <option value="">{toate}</option>
        {lista.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nume}
          </option>
        ))}
      </select>
    );

  return (
    <>
      <div className="filtre" role="search" aria-label="Filtrează rezultatele">
        <input
          ref={cautare}
          type="search"
          className="cautare"
          aria-label="Caută după numele pacientului"
          aria-keyshortcuts="/"
          placeholder="Caută pacientul (tasta /)"
          value={f.q}
          autoFocus
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setF({ ...f, q: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              legaturi()[0]?.focus();
            } else if (e.key === 'Enter' && pagina.randuri.length > 0 && !inLucru) {
              router.push(adresa(pagina.randuri[0]));
            } else if (e.key === 'Escape' && f.q) {
              e.preventDefault();
              setF({ ...f, q: '' });
            }
          }}
        />
        <Segmente
          eticheta="Modalitate"
          valoare={f.modalitate}
          laSchimbare={(modalitate) => setF({ ...f, modalitate })}
          variante={[{ valoare: '', nume: 'Toate' }, ...MODALITATI.map((m) => ({ valoare: m as string, nume: m as string }))]}
        />
        <Segmente
          eticheta="Stare"
          valoare={f.stare}
          laSchimbare={(stare) => setF({ ...f, stare })}
          variante={[
            { valoare: '', nume: 'Orice stare' },
            { valoare: 'ciorna', nume: 'Ciorne' },
            { valoare: 'finalizat', nume: 'Finalizate' },
            { valoare: 'verificat', nume: 'Verificate' },
          ]}
        />
        <p className="filtre-rezumat secundar" role="status" aria-busy={inLucru}>
          <span className="num">{pagina.total === 1 ? '1 rezultat' : `${pagina.total} rezultate`}</span>
          {filtrat && (
            <button type="button" className="legatura" onClick={() => setF(FARA_FILTRE)}>
              Șterge filtrele
            </button>
          )}
        </p>
      </div>
      <div className="filtre">
        <label className="perioada">
          <span>Interpretat de la</span>
          <input type="date" value={f.de_la} max={f.pana_la || undefined} onChange={(e) => setF({ ...f, de_la: e.target.value })} />
        </label>
        <label className="perioada">
          <span>până la</span>
          <input type="date" value={f.pana_la} min={f.de_la || undefined} onChange={(e) => setF({ ...f, pana_la: e.target.value })} />
        </label>
        {alegere('Spital', 'spital', 'Toate spitalele', optiuni.spitale)}
        {alegere('Medic coordonator', 'medic', 'Toți medicii', optiuni.medici)}
        {alegere('Categorie de patologie', 'categorie', 'Toate categoriile', optiuni.categorii)}
        <label className="bifa">
          <input type="checkbox" checked={f.revizie === 'fara'} onChange={(e) => setF({ ...f, revizie: e.target.checked ? 'fara' : '' })} />
          <span>Fără revizie</span>
        </label>
      </div>

      {pagina.randuri.length === 0 ? (
        <p className="gol">
          {filtrat
            ? 'Niciun rezultat nu se potrivește cu filtrele.'
            : 'Niciun rezultat încă. Cele pe care le scrii în Redactare apar aici, cu cele mai recente primele.'}
        </p>
      ) : (
        <section className={`panou intins des${inLucru ? ' in-lucru' : ''}`} aria-label="Rezultate">
          <table className="tabel-fix tabel-rezultate">
            <colgroup>
              <col style={{ width: '23%' }} />
              <col />
              <col style={{ width: 88 }} />
              <col style={{ width: 92 }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: 196 }} />
            </colgroup>
            <thead>
              <tr>
                <th>Pacient</th>
                <th>Examinare</th>
                <th>Examinat</th>
                <th>Interpretat</th>
                <th>Spital</th>
                <th>Medic</th>
                <th>Stare</th>
              </tr>
            </thead>
            <tbody ref={corp} onKeyDown={laTastaInLista}>
              {pagina.randuri.map((r) => (
                <tr key={r.id}>
                  <td title={r.pacient}>
                    <Link href={adresa(r)}>{r.pacient}</Link>
                    {r.an_nastere && <span className="secundar num"> · {r.an_nastere}</span>}
                  </td>
                  <td title={r.titlu}>{r.titlu}</td>
                  <td className="num" title={dataRo(r.data_examinarii)}>
                    {dataScurta(r.data_examinarii)}
                  </td>
                  <td className="num" title={dataRo(r.data_interpretarii)}>
                    {dataScurta(r.data_interpretarii)}
                  </td>
                  <td title={r.spital ?? undefined}>{r.spital}</td>
                  <td title={r.medic ?? undefined}>{r.medic}</td>
                  <td>
                    <span className={`stare stare-rezultat-${r.stare}`}>{NUME_STARE[r.stare]}</span>
                    {r.are_revizie ? (
                      <span className="secundar"> · revizie</span>
                    ) : (
                      r.stare === 'finalizat' && (
                        <Link href={`/rezultate/${r.id}?revizie=1`} className="actiune-rand">
                          Adaugă revizia
                        </Link>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {maiSunt && (
            <div ref={santinela} className="mai-multe">
              <button type="button" className="buton mic" disabled={inLucru} onClick={maiMulte}>
                Arată încă {Math.min(50, pagina.total - pagina.randuri.length)}
              </button>
              <span className="secundar num">
                {pagina.randuri.length} din {pagina.total}
              </span>
            </div>
          )}
        </section>
      )}
    </>
  );
}
