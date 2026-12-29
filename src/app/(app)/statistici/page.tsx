import Link from 'next/link';
import { FiltreStatistici } from '@/components/FiltreStatistici';
import { GrupeStatistici } from '@/components/GrupeStatistici';
import { procent } from '@/lib/domeniu';
import { cereAprobat } from '@/lib/sesiune';
import { calculeazaStatistici, capetePerioada, optiuniStatistici, PERIOADE, type Interval, type Pas, type Perioada } from '@/lib/statistici';

export const metadata = { title: 'Statistici · Iuvo' };

type Cautare = { perioada?: string; de?: string; pana?: string; modalitate?: string; spital?: string; medic?: string };

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sep.', 'oct.', 'nov.', 'dec.'];
const laPlural = (n: number, unul: string, multe: string) => `${n === 1 ? unul : multe}`;

/** Toate intervalele dintre capete, și cele fără niciun rezultat, ca axa timpului să nu sară peste goluri. */
function intervale(pas: Pas, de: string, pana: string, date: Interval[]) {
  const dupaInceput = new Map(date.map((d) => [d.inceput, d]));
  const [a, l, z] = de.split('-').map(Number);
  const cursor = pas === 'day' ? new Date(a, l - 1, z) : pas === 'month' ? new Date(a, l - 1, 1) : new Date(a, 0, 1);
  const sfarsit = new Date(`${pana}T12:00:00`);
  const lista = [];
  while (cursor <= sfarsit && lista.length < 400) {
    const an = cursor.getFullYear();
    const luna = cursor.getMonth();
    const zi = cursor.getDate();
    const cheie = `${an}-${String(luna + 1).padStart(2, '0')}-${String(zi).padStart(2, '0')}`;
    const d = dupaInceput.get(cheie);
    lista.push({
      cheie,
      scurt: pas === 'day' ? String(zi) : pas === 'month' ? LUNI[luna] : String(an),
      // Anul apare sub ianuarie și sub prima coloană; luna, sub ziua 1 și sub prima coloană.
      reper: pas === 'day' ? (zi === 1 || lista.length === 0 ? LUNI[luna] : '') : pas === 'month' ? (luna === 0 || lista.length === 0 ? String(an) : '') : '',
      lung: pas === 'day' ? `${zi} ${LUNI[luna]} ${an}` : pas === 'month' ? `${LUNI[luna]} ${an}` : String(an),
      rezultate: d?.rezultate ?? 0,
      cuDiferente: d?.cuDiferente ?? 0,
    });
    if (pas === 'day') cursor.setDate(zi + 1);
    else if (pas === 'month') cursor.setMonth(luna + 1);
    else cursor.setFullYear(an + 1);
  }
  return lista;
}

export default async function Statistici({ searchParams }: { searchParams: Promise<Cautare> }) {
  const utilizator = await cereAprobat();
  const c = await searchParams;
  const de = c.de && DATA.test(c.de) ? c.de : '';
  const pana = c.pana && DATA.test(c.pana) ? c.pana : '';
  const manual = de !== '' || pana !== '';
  const perioada = (PERIOADE as readonly string[]).includes(c.perioada ?? '') ? (c.perioada as Perioada) : 'an';
  const capete = manual ? { de: de || null, pana: pana || null } : capetePerioada(perioada);

  const [s, optiuni] = await Promise.all([
    calculeazaStatistici(utilizator, { ...capete, modalitate: c.modalitate, spitalId: c.spital, medicId: c.medic }),
    optiuniStatistici(utilizator),
  ]);

  const valori = { perioada: manual ? '' : perioada, de, pana, modalitate: c.modalitate ?? '', spital: c.spital ?? '', medic: c.medic ?? '' };
  const filtrat = manual || perioada !== 'an' || !!(c.modalitate || c.spital || c.medic);
  const adresa = new URLSearchParams(Object.entries(c).filter((p): p is [string, string] => typeof p[1] === 'string' && p[1] !== '')).toString();

  const t = s.total;
  const inTimp = t.rezultate > 0 ? intervale(s.pas, capete.de ?? t.prima!, capete.pana ?? t.ultima!, s.inTimp) : [];
  const maximInTimp = Math.max(1, ...inTimp.map((i) => i.rezultate));
  const totalDiferente = s.etichete.reduce((n, e) => n + e.total, 0);
  const maximEticheta = Math.max(1, ...s.etichete.map((e) => e.total));
  const numePas = s.pas === 'day' ? 'Pe zile' : s.pas === 'month' ? 'Pe luni' : 'Pe ani';

  return (
    <div className="ecran statistici">
      <div className="bara">
        <h1>Statistici</h1>
        {filtrat && (
          <div className="bara-actiuni">
            <Link href="/statistici">Șterge filtrele</Link>
          </div>
        )}
      </div>
      <FiltreStatistici valori={valori} spitale={optiuni.spitale} medici={optiuni.medici} />

      {t.rezultate === 0 ? (
        <p className="gol">
          Niciun rezultat finalizat în perioada și cu filtrele alese.
          {t.ciorne > 0 && ` ${t.ciorne} ${laPlural(t.ciorne, 'ciornă e', 'ciorne sunt')} încă în lucru și nu se numără.`}
        </p>
      ) : (
        <>
          <dl className="statistici-rezumat">
            <div>
              <dd className="num">{t.rezultate}</dd>
              <dt>{laPlural(t.rezultate, 'rezultat', 'rezultate')}</dt>
            </div>
            <div>
              <dd className="num">{t.revizuite}</dd>
              <dt>
                {laPlural(t.revizuite, 'revizuit', 'revizuite')} <span className="secundar">· {procent(t.revizuite, t.rezultate)}</span>
              </dt>
            </div>
            <div>
              <dd className="num">{t.cuDiferente}</dd>
              <dt>
                cu diferențe <span className="secundar">· {procent(t.cuDiferente, t.rezultate)} din rezultate</span>
              </dt>
            </div>
            <div>
              <dd className="num">{t.diferente}</dd>
              <dt>{laPlural(t.diferente, 'diferență', 'diferențe')}</dt>
            </div>
            {t.ciorne > 0 && (
              <div className="secundar">
                <dd className="num">{t.ciorne}</dd>
                <dt>{laPlural(t.ciorne, 'ciornă în lucru, nenumărată', 'ciorne în lucru, nenumărate')}</dt>
              </div>
            )}
          </dl>

          <div className="statistici-coloane intins">
            <GrupeStatistici
              grupe={{ modalitati: s.modalitati, spitale: s.spitale, medici: s.medici, categorii: s.categorii, examinari: s.examinari }}
              adresa={adresa}
            />

            <div className="statistici-dreapta">
              <section className="panou coloana" aria-labelledby="titlu-in-timp">
                <div className="statistici-cap">
                  <h2 id="titlu-in-timp">{numePas}</h2>
                  <p className="legenda secundar" aria-hidden="true">
                    <span className="legenda-toate" /> rezultate <span className="legenda-diferente" /> cu diferențe
                  </p>
                </div>
                <ol className={`grafic${inTimp.length > 16 ? ' grafic-des' : ''}`}>
                  {inTimp.map((i) => (
                    <li
                      key={i.cheie}
                      title={`${i.lung}: ${i.rezultate} ${laPlural(i.rezultate, 'rezultat', 'rezultate')}, ${i.cuDiferente} cu diferențe`}
                      aria-label={`${i.lung}: ${i.rezultate} ${laPlural(i.rezultate, 'rezultat', 'rezultate')}, ${i.cuDiferente} cu diferențe`}
                    >
                      <span className="grafic-numar num">{i.rezultate || ''}</span>
                      <span className="grafic-bara" style={{ height: `${(i.rezultate / maximInTimp) * 100}%` }}>
                        <span style={{ height: i.rezultate ? `${(i.cuDiferente / i.rezultate) * 100}%` : 0 }} />
                      </span>
                      <span className="grafic-nume">{i.scurt}</span>
                      <span className="grafic-reper">{i.reper}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="panou coloana statistici-etichete" aria-labelledby="titlu-etichete">
                <h2 id="titlu-etichete">Diferențe pe etichetă</h2>
                {totalDiferente === 0 ? (
                  <p className="gol">
                    {t.revizuite === 0
                      ? 'Niciun rezultat revizuit în perioada aleasă. Diferențele apar după ce adaugi revizia medicului coordonator.'
                      : 'Nicio diferență în reviziile din perioada aleasă.'}
                  </p>
                ) : (
                  <div className="coloana-corp">
                    <table className="tabel-fix tabel-statistici">
                      <colgroup>
                        <col />
                        <col style={{ width: 84 }} />
                        <col style={{ width: 70 }} />
                        <col style={{ width: 48 }} />
                        <col style={{ width: 76 }} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>Etichetă</th>
                          <th>Diferențe</th>
                          <th className="num">Adăugat</th>
                          <th className="num">Tăiat</th>
                          <th className="num">Modificat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.etichete.map((e) => (
                          <tr key={e.cheie ?? ''}>
                            <td title={e.nume ?? 'Fără etichetă'}>{e.nume ?? <span className="secundar">Fără etichetă</span>}</td>
                            <td>
                              <span className="bara-numar">
                                <span className="num">{e.total}</span>
                                <span className="linie-bara" aria-hidden="true">
                                  <span style={{ width: `${(e.total / maximEticheta) * 100}%` }} />
                                </span>
                              </span>
                            </td>
                            <td className="num">{e.adaugat}</td>
                            <td className="num">{e.taiat}</td>
                            <td className="num">{e.modificat}</td>
                          </tr>
                        ))}
                      </tbody>
                      {s.etichete.length > 1 && (
                        <tfoot>
                          <tr>
                            <td>Toate</td>
                            <td>
                              <span className="bara-numar">
                                <span className="num">{totalDiferente}</span>
                              </span>
                            </td>
                            <td className="num">{s.etichete.reduce((n, e) => n + e.adaugat, 0)}</td>
                            <td className="num">{s.etichete.reduce((n, e) => n + e.taiat, 0)}</td>
                            <td className="num">{s.etichete.reduce((n, e) => n + e.modificat, 0)}</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
