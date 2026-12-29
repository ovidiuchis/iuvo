'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { amCopiatRezultatul, faCaLaCaz, marcheazaVerificatAici, salveazaRevizia } from '@/app/(app)/rezultate/actiuni';
import { dataRo, NUME_CONTRAST, NUME_STARE } from '@/lib/domeniu';
import type { Completari, Diferenta } from '@/lib/lista-rezultate';
import type { RandMasuratoare } from '@/lib/masuratori';
import type { Rezultat } from '@/lib/rezultate';
import { comparaDimensiuni, scrieDimensiuni, textDeCopiat } from '@/lib/text-rezultat';
import { dateDeCopiat, type SetariCopiere } from '@/lib/copiere';
import { CampPacient, type PacientAles } from './CampPacient';
import { copiazaRezultatul } from './copiere';
import { Segmente } from './Segmente';

const NUME_SURSA = { lipit: 'lipită din clipboard', word: 'din fișier Word', manual: 'scrisă de mână', import: 'din import' } as const;
const NUME_TIP = { adaugat: 'Adăugat', taiat: 'Tăiat', modificat: 'Modificat' } as const;

function RandDiferenta({ d }: { d: Diferenta }) {
  return (
    <li>
      <span className="secundar">
        {NUME_TIP[d.tip]}
        {d.eticheta && ` · ${d.eticheta}`}
      </span>
      <span className="text-rezultat">
        {d.text_vechi && <del>{d.text_vechi}</del>}
        {d.text_vechi && d.text_nou && ' '}
        {d.text_nou && <ins>{d.text_nou}</ins>}
      </span>
    </li>
  );
}

/**
 * Singurul ecran al unui rezultat încheiat: se citește, se copiază din nou, se ia ca model pentru un rezultat nou.
 * Aici ajungi din Rezultate și imediat după „Verifică și copiază” (atunci `copiat` spune dacă textul e în clipboard).
 * „Adaugă revizia” deschide pe loc câmpul în care se lipește textul întors de medicul coordonator; după salvare se văd diferențele.
 */
export function FisaRezultat({
  rezultat: r,
  completari,
  masuratori,
  copiat = null,
  copiere,
  eu,
  deschideRevizia = false,
}: {
  rezultat: Rezultat;
  completari: Completari;
  masuratori: RandMasuratoare[];
  copiat?: boolean | null;
  /** Șablonul de export, fontul și formatările cu care pleacă rezultatul în clipboard. */
  copiere: SetariCopiere;
  /** Numele medicului care a scris rezultatul, pentru marcajul {{eu}} din șablonul de export. */
  eu: string;
  /** Venit din lista rezultatelor prin „Adaugă revizia”: câmpul de revizie e deja deschis. */
  deschideRevizia?: boolean;
}) {
  const [text, setText] = useState<'rezultat' | 'revizie'>('rezultat');
  const [numarRevizie, setNumarRevizie] = useState(completari.revizii[0]?.numar ?? 0);
  const [mesaj, setMesaj] = useState(
    copiat === true ? 'Finalizat. Textul e în clipboard.' : copiat === false ? 'Finalizat, dar browserul nu a lăsat copierea automată. Apasă „Copiază din nou”.' : '',
  );
  const proaspatFinalizat = copiat !== null;
  const [caLaCaz, setCaLaCaz] = useState(false);
  // Revizia medicului coordonator, cât e în curs de lipire; `null` = câmpul e închis.
  const [revizieNoua, setRevizieNoua] = useState<string | null>(deschideRevizia && completari.revizii.length === 0 ? '' : null);
  const butonRevizie = useRef<HTMLButtonElement>(null);
  // „Marchează verificat” cere o confirmare pe loc: starea nu se mai întoarce la „finalizat”.
  const [confirmaVerificat, setConfirmaVerificat] = useState(false);
  const butonVerificat = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const [pacient, setPacient] = useState<PacientAles>({ id: null, nume: '', an: null });
  const [eroare, setEroare] = useState<string>();
  const [inLucru, incepe] = useTransition();
  const butonCaLaCaz = useRef<HTMLButtonElement>(null);
  const butonPorneste = useRef<HTMLButtonElement>(null);
  // Imediat după finalizare, următorul lucru firesc e un rezultat nou: Enter îl pornește.
  const rezultatNou = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (proaspatFinalizat) rezultatNou.current?.focus();
  }, [proaspatFinalizat]);

  const revizie = completari.revizii.find((v) => v.numar === numarRevizie);
  // Pe ecran: titlul și textul final. În clipboard ajunge ce compune șablonul de export din setări.
  const textAfisat = textDeCopiat(r.titlu, r.text_final ?? '');
  const numar = (tip: Diferenta['tip']) => revizie?.diferente.filter((d) => d.tip === tip).length ?? 0;

  // Esc închide formularul „Fă ca la cazul acesta” și întoarce focusul pe buton.
  useEffect(() => {
    if (!caLaCaz) return;
    const laTasta = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      setCaLaCaz(false);
      butonCaLaCaz.current?.focus();
    };
    window.addEventListener('keydown', laTasta);
    return () => window.removeEventListener('keydown', laTasta);
  }, [caLaCaz]);

  function inchideRevizia() {
    setRevizieNoua(null);
    setEroare(undefined);
    butonRevizie.current?.focus();
  }

  function marcheaza() {
    if (inLucru) return;
    incepe(async () => {
      const raspuns = await marcheazaVerificatAici(r.id);
      if (raspuns.eroare) return setEroare(raspuns.eroare);
      setConfirmaVerificat(false);
      setMesaj('Marcat verificat, fără modificări.');
      butonRevizie.current?.focus();
      router.refresh();
    });
  }

  function salveazaReviziaNoua() {
    if (inLucru) return;
    if (!revizieNoua?.trim()) return setEroare('Lipește textul revizuit de medicul coordonator.');
    setEroare(undefined);
    incepe(async () => {
      const raspuns = await salveazaRevizia(r.id, revizieNoua);
      if ('eroare' in raspuns) return setEroare(raspuns.eroare);
      setRevizieNoua(null);
      butonRevizie.current?.focus();
      setNumarRevizie(raspuns.numar);
      setText('revizie');
      setMesaj(
        raspuns.diferente === 0
          ? 'Revizie salvată: nicio diferență față de rezultatul tău.'
          : `Revizie salvată: ${raspuns.diferente === 1 ? 'o diferență' : `${raspuns.diferente} diferențe`}, în dreapta.`,
      );
      // Pagina se cere din nou, ca revizia și starea să vină din baza de date. Adresa rămâne fără „?revizie”.
      router.replace(`/rezultate/${r.id}`);
      router.refresh();
    });
  }

  function porneste(p: PacientAles) {
    if (!p.nume.trim()) return setEroare('Scrie numele pacientului.');
    setEroare(undefined);
    incepe(async () => {
      const raspuns = await faCaLaCaz(r.id, p);
      if (raspuns?.eroare) setEroare(raspuns.eroare);
    });
  }

  const date: [string, React.ReactNode][] = [
    ['Examinat', <span className="num">{dataRo(r.data_examinarii)}</span>],
    ['Interpretat', <span className="num">{dataRo(r.data_interpretarii)} · nr. {r.numar_in_zi} în zi</span>],
    ['Spital', r.spital],
    ['Medic coordonator', r.medic],
    ['Anul nașterii', r.an_nastere && <span className="num">{r.an_nastere}</span>],
    ['Trimis pentru', r.diagnostic_trimitere],
    ['Categorie', completari.categorie],
    ['Varianta șablonului', r.varianta],
  ];

  return (
    <div className="ecran fisa">
      <div className="bara">
        <h1 className="firimituri">
          <Link href="/rezultate">Rezultate</Link>
          <span aria-hidden="true">/</span>
          <span className="firimituri-titlu" title={r.pacient}>
            {r.pacient}
          </span>
        </h1>
        <div className="bara-actiuni">
          <span className="eticheta-stare">{NUME_STARE[r.stare]}</span>
          <button
            type="button"
            className="buton"
            onClick={async () => {
              const reusit = await copiazaRezultatul(dateDeCopiat({ ...r, eu }), copiere);
              if (reusit) void amCopiatRezultatul(r.id).catch(() => {});
              setMesaj(reusit ? 'Copiat.' : 'Browserul nu a lăsat copierea. Selectează textul și copiază-l de mână.');
            }}
          >
            {proaspatFinalizat ? 'Copiază din nou' : 'Copiază'}
          </button>
          {/* Imediat după finalizare revizia nu are încă rost, iar numele pacientului are nevoie de loc. */}
          {!proaspatFinalizat && (<>
          <button
            ref={butonRevizie}
            type="button"
            className="buton"
            aria-expanded={revizieNoua !== null}
            onClick={() => {
              setCaLaCaz(false);
              setConfirmaVerificat(false);
              setEroare(undefined);
              setRevizieNoua(revizieNoua === null ? '' : null);
            }}
          >
            {completari.revizii.length === 0 ? 'Adaugă revizia' : 'Altă revizie'}
          </button>
          {r.stare === 'finalizat' && completari.revizii.length === 0 && (
            <button
              ref={butonVerificat}
              type="button"
              className="buton"
              aria-expanded={confirmaVerificat}
              onClick={() => {
                setCaLaCaz(false);
                setRevizieNoua(null);
                setEroare(undefined);
                setConfirmaVerificat(!confirmaVerificat);
              }}
            >
              Marchează verificat
            </button>
          )}
          </>)}
          <button
            ref={butonCaLaCaz}
            type="button"
            className={proaspatFinalizat ? 'buton' : 'buton principal'}
            aria-expanded={caLaCaz}
            onClick={() => {
              setRevizieNoua(null);
              setConfirmaVerificat(false);
              setEroare(undefined);
              setCaLaCaz(!caLaCaz);
            }}
          >
            Fă ca la cazul acesta
          </button>
          {/* „Rezultat nou” apare doar imediat după finalizare; deschis din Rezultate, ecranul are doar copierea și „Fă ca la cazul acesta”. */}
          {proaspatFinalizat && (
            <Link ref={rezultatNou} href="/redactare" className="buton principal">
              Rezultat nou
            </Link>
          )}
        </div>
      </div>

      {confirmaVerificat ? (
        <div
          className="filtre ca-la-caz"
          role="alertdialog"
          aria-label="Marchezi rezultatul verificat?"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            setConfirmaVerificat(false);
            butonVerificat.current?.focus();
          }}
        >
          <button type="button" className="buton principal" autoFocus disabled={inLucru} onClick={marcheaza}>
            Da, verificat fără modificări
          </button>
          <button
            type="button"
            className="buton"
            onClick={() => {
              setConfirmaVerificat(false);
              butonVerificat.current?.focus();
            }}
          >
            Renunță
          </button>
          {eroare ? (
            <span className="eroare" role="alert">
              {eroare}
            </span>
          ) : (
            <span className="secundar">Medicul coordonator l-a acceptat așa cum e. Starea nu se mai întoarce la „finalizat”; o revizie se poate adăuga și după.</span>
          )}
        </div>
      ) : revizieNoua !== null ? (
        <div className="filtre ca-la-caz">
          <button type="button" className="buton principal" disabled={inLucru} aria-keyshortcuts="Control+Enter" onClick={salveazaReviziaNoua}>
            Salvează revizia
          </button>
          <button type="button" className="buton" onClick={inchideRevizia}>
            Renunță
          </button>
          {eroare ? (
            <span className="eroare" role="alert">
              {eroare}
            </span>
          ) : (
            <span className="secundar">Lipește textul așa cum l-a lăsat medicul coordonator. Rezultatul tău rămâne neschimbat. Ctrl+Enter salvează, Esc renunță.</span>
          )}
        </div>
      ) : caLaCaz ? (
        <form
          className="filtre ca-la-caz"
          aria-label="Rezultat nou cu acest text"
          onSubmit={(e) => {
            e.preventDefault();
            porneste(pacient);
          }}
        >
          <label className="camp camp-nume">
            <span>Pacientul rezultatului nou</span>
            <CampPacient
              autoFocus
              valoare={pacient}
              laAlegere={(p, prinEnter) => {
                setPacient(p);
                setEroare(undefined);
                if (prinEnter) butonPorneste.current?.focus();
              }}
            />
          </label>
          <button ref={butonPorneste} className="buton principal" disabled={inLucru}>
            Pornește rezultatul
          </button>
          <button
            type="button"
            className="buton"
            onClick={() => {
              setCaLaCaz(false);
              butonCaLaCaz.current?.focus();
            }}
          >
            Renunță
          </button>
          {eroare ? (
            <span className="eroare" role="alert">
              {eroare}
            </span>
          ) : (
            <span className="secundar">Ciornă nouă cu textul de mai jos, în sesiunea zilei. Datele acestui pacient nu se copiază.</span>
          )}
        </form>
      ) : (
        <p className="secundar linie-examinare" title={r.titlu}>
          <span className="mesaj-fisa" role="status">
            {mesaj}
          </span>
          {[r.modalitate, r.regiune, r.contrast && NUME_CONTRAST[r.contrast], r.titlu].filter(Boolean).join(' · ')}
        </p>
      )}

      <div className="doua-coloane intins fisa-coloane">
        <section className="panou coloana" aria-label="Textul">
          {revizieNoua !== null ? (
            <h2>
              <label htmlFor="revizie-noua">Textul revizuit de medicul coordonator</label>
            </h2>
          ) : revizie ? (
            <Segmente
              eticheta="Ce text vezi"
              valoare={text}
              laSchimbare={setText}
              variante={[
                { valoare: 'rezultat', nume: 'Rezultatul tău' },
                { valoare: 'revizie', nume: 'Revizia medicului coordonator' },
              ]}
            />
          ) : (
            <h2>Rezultatul</h2>
          )}
          {revizieNoua !== null ? (
            <textarea
              id="revizie-noua"
              className="coloana-corp text-rezultat camp-revizie"
              autoFocus
              spellCheck={false}
              placeholder="Lipește aici textul (Ctrl+V)"
              value={revizieNoua}
              onChange={(e) => setRevizieNoua(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  salveazaReviziaNoua();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  inchideRevizia();
                }
              }}
            />
          ) : (
            <div className="coloana-corp text-rezultat text-fisa" tabIndex={0}>
              {text === 'revizie' && revizie ? revizie.text : textAfisat}
            </div>
          )}
        </section>

        <section className="panou coloana" aria-label="Datele rezultatului">
          <div className="coloana-corp">
            <h2>Datele examinării</h2>
            <dl className="date-fisa">
              {date
                .filter(([, valoare]) => valoare)
                .map(([nume, valoare]) => (
                  <div key={nume}>
                    <dt>{nume}</dt>
                    <dd>{valoare}</dd>
                  </div>
                ))}
            </dl>

            {masuratori.length > 0 && (
              <>
                <h2>Măsurători</h2>
                <table className="tabel-masuratori">
                  <thead>
                    <tr>
                      <th>Leziune</th>
                      <th>Anterior</th>
                      <th>Acum</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {masuratori.map((m) => (
                      <tr key={m.eticheta}>
                        <td title={m.eticheta}>{m.eticheta}</td>
                        <td className="num" title={m.anterior_data ? `din ${dataRo(m.anterior_data)}` : undefined}>
                          {m.anterior ? scrieDimensiuni(m.anterior) : '–'}
                        </td>
                        <td className="num">{m.actual && scrieDimensiuni(m.actual)}</td>
                        <td className="secundar">{m.anterior ? comparaDimensiuni(m.anterior, m.actual) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {completari.notita && (
              <>
                <h2>Notiță{completari.caz_interesant && ' · caz interesant'}</h2>
                <p className="notita">{completari.notita}</p>
              </>
            )}

            {revizie && (
              <>
                <h2>
                  Revizie
                  {completari.revizii.length > 1 && (
                    <select aria-label="Care revizie" value={numarRevizie} onChange={(e) => setNumarRevizie(Number(e.target.value))}>
                      {completari.revizii.map((v) => (
                        <option key={v.numar} value={v.numar}>
                          nr. {v.numar}
                        </option>
                      ))}
                    </select>
                  )}
                </h2>
                <p className="secundar rezumat-revizie">
                  {NUME_SURSA[revizie.sursa]} ·{' '}
                  {revizie.diferente.length === 0
                    ? 'fără diferențe marcate'
                    : [
                        [numar('adaugat'), 'adăugate'],
                        [numar('taiat'), 'tăiate'],
                        [numar('modificat'), 'modificate'],
                      ]
                        .filter(([n]) => n)
                        .map(([n, nume]) => `${n} ${nume}`)
                        .join(', ')}
                </p>
                <ol className="diferente">
                  {revizie.diferente.map((d) => (
                    <RandDiferenta key={d.ordine} d={d} />
                  ))}
                </ol>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
