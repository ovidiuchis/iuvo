'use client';

import { useEffect, useRef, useState } from 'react';
import { cautaInJurnal } from '@/app/(app)/jurnal/actiuni';
import { EVENIMENTE_JURNAL } from '@/lib/domeniu';
import type { FiltreJurnal, RandJurnal } from '@/lib/jurnal';
import { Segmente } from './Segmente';

type Filtre = Required<FiltreJurnal>;
type Pagina = { randuri: RandJurnal[]; total: number };

const FARA_FILTRE: Filtre = { cont: '', grupa: '', de_la: '', pana_la: '', ip: '' };

/** Evenimentele la care merită să te oprești: o parolă greșită, un cont blocat. */
const DE_URMARIT = new Set(['autentificare.esuata', 'cont.blocat']);

const numeEveniment = (actiune: string) => (EVENIMENTE_JURNAL as Record<string, string>)[actiune] ?? actiune;

/** Din șirul lung al browserului rămân programul și sistemul; întregul e în indiciul de la trecerea cu mouse-ul. */
function browserPeScurt(agent: string) {
  const program = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([semn]) => agent.includes(semn))?.[1];
  const sistem = [['Windows', 'Windows'], ['Android', 'Android'], ['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Mac OS X', 'macOS'], ['Linux', 'Linux']].find(([semn]) => agent.includes(semn))?.[1];
  return [program, sistem].filter(Boolean).join(', ') || agent;
}

/** Ținta rămâne un id: de aici nu se ajunge la rezultat sau la pacient. */
function tinta(r: RandJurnal) {
  if (!r.tinta) return null;
  const [tabel, id = ''] = r.tinta.split(':');
  if (tabel === 'utilizatori') return r.cont_tinta ?? `cont ${id.slice(0, 8)}`;
  const detalii = r.detalii?.numar ? `, revizia ${r.detalii.numar} (${r.detalii.diferente === 1 ? 'o diferență' : `${r.detalii.diferente ?? 0} diferențe`})` : '';
  return (
    <>
      rezultat <span className="cod">{id.slice(0, 8)}</span>
      {detalii}
    </>
  );
}

/**
 * Jurnalul de acces al tuturor conturilor, pentru superadmin. Filtrele se aplică pe loc, pe server;
 * nu se scriu în adresă, fiindcă o adresă IP e dată personală. Rândurile vin în trepte.
 */
export function ListaJurnal({ prima, conturi }: { prima: Pagina; conturi: { id: string; nume: string }[] }) {
  const [f, setF] = useState(FARA_FILTRE);
  const [pagina, setPagina] = useState(prima);
  const [inLucru, setInLucru] = useState(false);
  const santinela = useRef<HTMLDivElement>(null);
  const cerere = useRef(0);
  const primaTrecere = useRef(true);
  const anterior = useRef(f);

  useEffect(() => {
    if (primaTrecere.current) {
      primaTrecere.current = false;
      return;
    }
    const doarText = anterior.current.ip !== f.ip;
    anterior.current = f;
    const numar = ++cerere.current;
    setInLucru(true);
    const ceas = setTimeout(
      async () => {
        const noua = await cautaInJurnal(f);
        if (numar !== cerere.current) return;
        setPagina(noua);
        setInLucru(false);
      },
      doarText ? 250 : 0,
    );
    return () => clearTimeout(ceas);
  }, [f]);

  const maiSunt = pagina.randuri.length < pagina.total;

  async function maiMulte() {
    if (inLucru || !maiSunt) return;
    const numar = ++cerere.current;
    setInLucru(true);
    const urmatoarea = await cautaInJurnal(f, pagina.randuri.length);
    if (numar !== cerere.current) return;
    setPagina((p) => ({ total: urmatoarea.total, randuri: [...p.randuri, ...urmatoarea.randuri.filter((r) => !p.randuri.some((x) => x.id === r.id))] }));
    setInLucru(false);
  }

  const maiMulteRef = useRef(maiMulte);
  maiMulteRef.current = maiMulte;
  useEffect(() => {
    const capat = santinela.current;
    if (!capat) return;
    const observator = new IntersectionObserver((intrari) => intrari[0].isIntersecting && maiMulteRef.current());
    observator.observe(capat);
    return () => observator.disconnect();
  }, [maiSunt, pagina.randuri.length]);

  const filtrat = Object.values(f).some(Boolean);

  return (
    <>
      <div className="filtre" role="search" aria-label="Filtrează jurnalul">
        <Segmente
          eticheta="Fel de eveniment"
          valoare={f.grupa}
          laSchimbare={(grupa) => setF({ ...f, grupa })}
          variante={[
            { valoare: '', nume: 'Toate' },
            { valoare: 'esuate', nume: 'Eșuate' },
            { valoare: 'autentificari', nume: 'Autentificări' },
            { valoare: 'rezultate', nume: 'Rezultate' },
            { valoare: 'conturi', nume: 'Conturi' },
          ]}
        />
        <select aria-label="Cont" value={f.cont} onChange={(e) => setF({ ...f, cont: e.target.value })}>
          <option value="">Toate conturile</option>
          {conturi.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nume}
            </option>
          ))}
          <option value="fara">Email necunoscut</option>
        </select>
        <p className="filtre-rezumat secundar" role="status" aria-busy={inLucru}>
          <span className="num">{pagina.total === 1 ? 'o intrare' : `${pagina.total} intrări`}</span>
          {filtrat && (
            <button type="button" className="legatura" onClick={() => setF(FARA_FILTRE)}>
              Șterge filtrele
            </button>
          )}
        </p>
      </div>
      <div className="filtre">
        <label className="perioada">
          <span>De la</span>
          <input type="date" value={f.de_la} max={f.pana_la || undefined} onChange={(e) => setF({ ...f, de_la: e.target.value })} />
        </label>
        <label className="perioada">
          <span>până la</span>
          <input type="date" value={f.pana_la} min={f.de_la || undefined} onChange={(e) => setF({ ...f, pana_la: e.target.value })} />
        </label>
        <input
          type="search"
          className="cautare"
          aria-label="Adresa IP"
          placeholder="Adresa IP"
          value={f.ip}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setF({ ...f, ip: e.target.value })}
        />
      </div>

      {pagina.randuri.length === 0 ? (
        <p className="gol">{filtrat ? 'Nicio intrare nu se potrivește cu filtrele.' : 'Jurnalul e gol. Autentificările și lucrul cu rezultatele apar aici, cu cele mai noi primele.'}</p>
      ) : (
        <section className={`panou intins des${inLucru ? ' in-lucru' : ''}`} aria-label="Intrări în jurnal">
          <table className="tabel-fix">
            <colgroup>
              <col style={{ width: 200 }} />
              <col style={{ width: '17%' }} />
              <col style={{ width: '19%' }} />
              <col />
              <col style={{ width: 190 }} />
              <col style={{ width: '13%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Când</th>
                <th>Cont</th>
                <th>Eveniment</th>
                <th>Țintă</th>
                <th>Adresă IP</th>
                <th>Browser</th>
              </tr>
            </thead>
            <tbody>
              {pagina.randuri.map((r) => (
                <tr key={r.id}>
                  <td className="num">{r.la}</td>
                  <td title={r.email ?? undefined}>{r.cont ?? <span className="secundar">{r.user_id ? 'cont șters' : 'email necunoscut'}</span>}</td>
                  <td>
                    <span className={DE_URMARIT.has(r.actiune) ? 'stare stare-blocat' : undefined}>{numeEveniment(r.actiune)}</span>
                  </td>
                  <td>{tinta(r)}</td>
                  <td className="num">
                    {r.adresa_ip && (
                      <button type="button" className="legatura" title={`${r.adresa_ip}: arată doar intrările de la această adresă`} onClick={() => setF({ ...f, ip: r.adresa_ip! })}>
                        {r.adresa_ip}
                      </button>
                    )}
                  </td>
                  <td title={r.agent ?? undefined}>{r.agent && browserPeScurt(r.agent)}</td>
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
