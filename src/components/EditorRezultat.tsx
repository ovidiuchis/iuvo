'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { amFolositFragmentul, finalizeaza, salveazaCiornaAici, salveazaMasuratoareaAici, stergeCiornaAici, stergeMasuratoareaAici } from '@/app/(app)/redactare/actiuni';
import { dataRo, faraDiacritice, NUME_CONTRAST } from '@/lib/domeniu';
import type { RandMasuratoare } from '@/lib/masuratori';
import type { DateCiorna, ExaminareAnterioara, Fragment as FragmentDeInserat, Fraza, Rezultat } from '@/lib/rezultate';
import { comparaDimensiuni, eticheteCerute, mesajLipsa, scrieDimensiuni, textFinalDin } from '@/lib/text-rezultat';
import { dateDeCopiat, type SetariCopiere } from '@/lib/copiere';
import { CampPacient, type PacientAles } from './CampPacient';
import { copiazaRezultatul } from './copiere';
import { EditorText, type ManerEditor } from './EditorText';

type Proprietati = {
  rezultat: Rezultat;
  fraze: Fraza[];
  fragmente: FragmentDeInserat[];
  categorii: { id: string; nume: string }[];
  masuratori: RandMasuratoare[];
  anterioara: ExaminareAnterioara | null;
  /** Numele medicului care scrie, pentru marcajul {{eu}}. */
  eu: string;
  /** Id-ul contului: copia locală a ciornei e a lui și nu se arată altcuiva pe același calculator. */
  cont: string;
  /** Șablonul de export, fontul și formatările cu care pleacă rezultatul în clipboard. */
  copiere: SetariCopiere;
};

const ora = (d: Date) => d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
const PREFIX_LOCAL = 'iuvo:ciorna:';
const cheieLocala = (id: string) => PREFIX_LOCAL + id;
const VIATA_COPIEI = 24 * 60 * 60 * 1000;
type CopieLocala = { text: string; la: number; cont?: string };

/** Șterge copiile locale ale altui cont și pe cele mai vechi de o zi. */
function curataCopiileLocale(cont: string) {
  for (const cheie of Object.keys(localStorage)) {
    if (!cheie.startsWith(PREFIX_LOCAL)) continue;
    let copie: CopieLocala | null = null;
    try {
      copie = JSON.parse(localStorage.getItem(cheie) ?? 'null');
    } catch {}
    if (!copie || copie.cont !== cont || !(Date.now() - copie.la < VIATA_COPIEI)) localStorage.removeItem(cheie);
  }
}

export function EditorRezultat({ rezultat, fraze, fragmente, categorii, masuratori: masuratoriInitiale, anterioara, eu, cont, copiere }: Proprietati) {
  const router = useRouter();
  const [text, setText] = useState(rezultat.text_ciorna);
  const [bife, setBife] = useState<Record<string, boolean>>(rezultat.checklist_stare);
  const [examinare, setExaminare] = useState(rezultat.data_examinarii);
  const [interpretare, setInterpretare] = useState(rezultat.data_interpretarii);
  const [diagnostic, setDiagnostic] = useState(rezultat.diagnostic_trimitere ?? '');
  const [categorie, setCategorie] = useState(rezultat.categorie_patologie_id ?? '');
  const [pacient, setPacient] = useState<PacientAles>({ id: rezultat.pacient_id, nume: rezultat.pacient, an: rezultat.an_nastere });
  const [salvat, setSalvat] = useState<Date>(new Date(rezultat.actualizat_la));
  const [stare, setStare] = useState<'salvat' | 'nesalvat' | 'salveaza' | 'finalizeaza'>('salvat');
  const [eroare, setEroare] = useState<string>();
  const [lista, setLista] = useState<'fraza' | 'recomandare' | null>(null);
  const [alaturi, setAlaturi] = useState(false);
  // Finalizarea și ștergerea ciornei nu se pot întoarce, deci cer o confirmare pe rândul de sub antet.
  const [confirma, setConfirma] = useState<'finalizare' | 'stergere' | null>(null);
  const butonConfirmare = useRef<HTMLButtonElement>(null);
  const butonFinalizare = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirma) butonConfirmare.current?.focus();
  }, [confirma]);
  const renunta = () => {
    setConfirma(null);
    butonFinalizare.current?.focus();
  };
  const editor = useRef<ManerEditor>(null);
  // Măsurătorile salvate, așa cum le arată tabelul: din ele se completează marcajele {{m:…}} la finalizare.
  const masuratoriAcum = useRef(masuratoriInitiale);

  const date = useRef<DateCiorna>(null!);
  date.current = {
    text,
    checklist_stare: bife,
    data_examinarii: examinare,
    data_interpretarii: interpretare,
    diagnostic_trimitere: diagnostic,
    categorie_patologie_id: categorie || null,
    pacient: { id: pacient.id, nume: pacient.nume, an: pacient.an },
  };
  const murdar = useRef(false);
  const inLucru = useRef(false);
  // Ce se știe salvat pe server, ca text: schimbările se recunosc prin comparație, nu prin numărat evenimente.
  const peServer = useRef('');
  if (!peServer.current) peServer.current = JSON.stringify(date.current);
  const oprit = useRef(false);

  const salveaza = useCallback(async () => {
    if (inLucru.current || oprit.current || !murdar.current) return;
    inLucru.current = true;
    murdar.current = false;
    setStare('salveaza');
    const trimis = date.current;
    try {
      const r = await salveazaCiornaAici(rezultat.id, trimis);
      if (r.eroare !== undefined) {
        setEroare(r.eroare);
        murdar.current = true;
        setStare('nesalvat');
      } else {
        setEroare(undefined);
        setSalvat(new Date(r.la));
        peServer.current = JSON.stringify({ ...trimis, pacient: { ...trimis.pacient, id: r.pacient_id } });
        if (!trimis.pacient.id) setPacient((p) => (p.nume === trimis.pacient.nume ? { ...p, id: r.pacient_id } : p));
        if (date.current.text === trimis.text) localStorage.removeItem(cheieLocala(rezultat.id));
        // Alt pacient înseamnă altă examinare anterioară și alte măsurători de urmărit.
        if (r.pacient_id !== rezultat.pacient_id) router.refresh();
        setStare(murdar.current ? 'nesalvat' : 'salvat');
      }
    } catch {
      // Fără rețea: textul rămâne în copia locală și se reîncearcă la următoarea schimbare.
      murdar.current = true;
      setStare('nesalvat');
      setEroare('Nu am putut salva. Textul e păstrat pe acest calculator; reîncerc la următoarea modificare.');
    } finally {
      inLucru.current = false;
      // Ce s-a schimbat în timpul salvării pleacă la următoarea.
      if (murdar.current && !oprit.current) setTimeout(() => void salveazaRef.current(), 2000);
    }
  }, [rezultat.id, rezultat.pacient_id, router]);
  const salveazaRef = useRef(salveaza);
  salveazaRef.current = salveaza;

  // La deschidere: dacă pagina s-a închis înainte de ultima salvare, copia locală e mai nouă decât ciorna de pe server.
  useEffect(() => {
    try {
      curataCopiileLocale(cont);
      const local = JSON.parse(localStorage.getItem(cheieLocala(rezultat.id)) ?? 'null') as CopieLocala | null;
      if (local && local.text !== rezultat.text_ciorna && local.la > new Date(rezultat.actualizat_la).getTime()) {
        setText(local.text);
      } else if (local) localStorage.removeItem(cheieLocala(rezultat.id));
    } catch {
      // copie locală ilizibilă: rămâne ciorna de pe server
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rezultat.id]);

  // Salvare automată la două secunde după ultima schimbare.
  useEffect(() => {
    if (JSON.stringify(date.current) === peServer.current) return;
    murdar.current = true;
    setStare((s) => (s === 'finalizeaza' ? s : 'nesalvat'));
    const t = setTimeout(() => void salveazaRef.current(), 2000);
    return () => clearTimeout(t);
  }, [text, bife, examinare, interpretare, diagnostic, categorie, pacient.id, pacient.nume, pacient.an]);

  // La ascunderea sau închiderea paginii se încearcă o salvare imediată; copia locală acoperă cazul în care nu ajunge.
  useEffect(() => {
    const acum = () => {
      if (document.visibilityState === 'hidden') void salveaza();
    };
    document.addEventListener('visibilitychange', acum);
    window.addEventListener('pagehide', acum);
    return () => {
      document.removeEventListener('visibilitychange', acum);
      window.removeEventListener('pagehide', acum);
    };
  }, [salveaza]);

  function laText(nou: string) {
    setText(nou);
    try {
      localStorage.setItem(cheieLocala(rezultat.id), JSON.stringify({ text: nou, la: Date.now(), cont }));
    } catch {
      // fără spațiu local: rămâne salvarea automată
    }
  }

  async function stergeCiorna() {
    if (stare === 'finalizeaza') return;
    oprit.current = true;
    setStare('finalizeaza');
    while (inLucru.current) await new Promise((r) => setTimeout(r, 50));
    const r = await stergeCiornaAici(rezultat.id).catch(() => ({ eroare: 'Nu am putut șterge ciorna. Verifică legătura și încearcă din nou.' }));
    // La reușită, acțiunea duce la pornire și nu mai ajunge aici.
    if (r?.eroare) {
      oprit.current = false;
      setEroare(r.eroare);
      setStare('nesalvat');
      setConfirma(null);
      return;
    }
    localStorage.removeItem(cheieLocala(rezultat.id));
  }

  async function verificaSiCopiaza() {
    if (stare === 'finalizeaza') return;
    setConfirma(null);
    // Marcajele automate se completează din ce e acum pe ecran; serverul face același calcul din ce e salvat.
    const final = textFinalDin(text, {
      eu,
      pacient: pacient.nume,
      dataex: dataRo(examinare),
      datain: dataRo(interpretare),
      diagnostic,
      masuratori: Object.fromEntries(masuratoriAcum.current.filter((m) => m.actual).map((m) => [m.eticheta.toLowerCase(), scrieDimensiuni(m.actual!)])),
    });
    if (final.lipsa.length) {
      setEroare(mesajLipsa(final.lipsa));
      butonFinalizare.current?.focus();
      return;
    }
    // Ce se copiază se compune din ce e acum pe ecran, după șablonul de export din setări.
    const deCopiat = (textFinal: string) =>
      dateDeCopiat({
        pacient: pacient.nume,
        data_examinarii: examinare,
        data_interpretarii: interpretare,
        diagnostic_trimitere: diagnostic,
        titlu: rezultat.titlu,
        text_final: textFinal,
        spital: rezultat.spital,
        medic: rezultat.medic,
        eu,
      });
    oprit.current = true;
    setStare('finalizeaza');
    // Copierea pornește în aceeași apăsare de tastă, cât browserul o mai permite.
    let copiat = await copiazaRezultatul(deCopiat(final.text), copiere);
    while (inLucru.current) await new Promise((r) => setTimeout(r, 50));
    const r = await finalizeaza(rezultat.id, date.current).catch(() => ({ eroare: 'Nu am putut finaliza. Verifică legătura și încearcă din nou.' }));
    if (r.eroare !== undefined) {
      oprit.current = false;
      murdar.current = true;
      setEroare(r.eroare);
      setStare('nesalvat');
      return;
    }
    // Ce e în clipboard trebuie să fie exact textul fixat pe server.
    if (r.text_final !== final.text) copiat = await copiazaRezultatul(deCopiat(r.text_final), copiere);
    localStorage.removeItem(cheieLocala(rezultat.id));
    router.replace(`/rezultate/${rezultat.id}?copiat=${copiat ? 1 : 0}`);
    router.refresh();
  }

  const puncte = rezultat.checklist;
  const bifate = puncte.filter((p) => bife[p.id]).length;
  const dateInversate = interpretare && examinare && interpretare < examinare;
  const linie = [rezultat.modalitate, rezultat.regiune, rezultat.contrast && NUME_CONTRAST[rezultat.contrast], rezultat.varianta].filter(Boolean).join(' · ');

  return (
    <div
      className="ecran redactare"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          // Prima apăsare cere confirmarea; a doua (sau Enter pe butonul de confirmare) finalizează.
          if (confirma === 'finalizare') void verificaSiCopiaza();
          else setConfirma('finalizare');
        }
        if (e.key === 'Escape' && confirma && !e.defaultPrevented) {
          e.preventDefault();
          renunta();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          void salveaza();
        }
      }}
    >
      <div className="bara">
        <div className="titlu-rezultat">
          <h1 title={pacient.nume}>{pacient.nume}</h1>
          <span className="eticheta-stare">Ciornă</span>
        </div>
        <div className="bara-actiuni">
          <span className="secundar num" role="status">
            {stare === 'finalizeaza' ? 'Se finalizează…' : stare === 'salveaza' ? 'Se salvează…' : stare === 'nesalvat' ? 'Modificări nesalvate' : `Salvat automat la ${ora(salvat)}`}
          </span>
          <button type="button" className="buton" disabled={stare === 'finalizeaza'} aria-expanded={confirma === 'stergere'} onClick={() => setConfirma(confirma === 'stergere' ? null : 'stergere')}>
            Șterge ciorna
          </button>
          <Link href="/redactare" className="buton">
            Rezultat nou
          </Link>
          <button
            ref={butonFinalizare}
            type="button"
            className="buton principal"
            disabled={stare === 'finalizeaza'}
            aria-keyshortcuts="Control+Enter"
            aria-expanded={confirma === 'finalizare'}
            title="Ctrl+Enter"
            onClick={() => setConfirma(confirma === 'finalizare' ? null : 'finalizare')}
          >
            Finalizează
          </button>
        </div>
      </div>
      {confirma ? (
        <div className="confirmare-rand" role="alertdialog" aria-label={confirma === 'finalizare' ? 'Confirmă finalizarea' : 'Confirmă ștergerea ciornei'}>
          <span>
            {confirma === 'finalizare'
              ? 'După finalizare, textul nu mai poate fi modificat, iar rezultatul nu mai poate fi șters.'
              : 'Ciorna se șterge definitiv, cu textul și măsurătorile ei. Pacientul rămâne în listă.'}
          </span>
          {confirma === 'finalizare' ? (
            <button ref={butonConfirmare} type="button" className="buton principal" disabled={stare === 'finalizeaza'} onClick={() => void verificaSiCopiaza()}>
              Finalizează și copiază
            </button>
          ) : (
            <button ref={butonConfirmare} type="button" className="buton pericol" disabled={stare === 'finalizeaza'} onClick={() => void stergeCiorna()}>
              Șterge ciorna
            </button>
          )}
          <button type="button" className="buton" onClick={renunta}>
            Renunță
          </button>
        </div>
      ) : (
        <p className="secundar linie-examinare" title={`${rezultat.titlu} · ${linie}`}>
          <strong>{rezultat.titlu}</strong> · {linie} · {rezultat.spital} · {rezultat.medic} · <span className="num">nr. {rezultat.numar_in_zi} în zi</span>
        </p>
      )}
      {eroare && (
        <p className="eroare" role="alert">
          {eroare}
        </p>
      )}

      <div className="campuri date-examinare">
        <label className="camp">
          <span>Pacient</span>
          <CampPacient valoare={pacient} laAlegere={(p, prinEnter) => { setPacient(p); if (prinEnter) editor.current?.focus(); }} />
        </label>
        <label className="camp">
          <span>Anul nașterii</span>
          <input
            inputMode="numeric"
            maxLength={4}
            className="num"
            value={pacient.an ?? ''}
            onChange={(e) => {
              const cifre = e.target.value.replace(/\D/g, '');
              setPacient({ ...pacient, an: cifre ? Number(cifre) : null });
            }}
          />
        </label>
        <label className="camp">
          <span>Data examinării</span>
          <input type="date" value={examinare} onChange={(e) => setExaminare(e.target.value)} />
        </label>
        <label className="camp">
          <span>Data interpretării</span>
          <input type="date" value={interpretare} onChange={(e) => setInterpretare(e.target.value)} aria-describedby={dateInversate ? 'date-inversate' : undefined} />
        </label>
        <label className="camp">
          <span>Diagnostic de trimitere</span>
          <input value={diagnostic} onChange={(e) => setDiagnostic(e.target.value)} spellCheck={false} />
        </label>
      </div>
      {dateInversate && (
        <p id="date-inversate" className="avertisment-date" role="status">
          Data interpretării e înaintea datei examinării. Verifică-le; rezultatul se poate salva și așa.
        </p>
      )}

      <div className="doua-coloane intins redactare-coloane">
        <section className="panou coloana" aria-label="Textul rezultatului">
          <div className="bara-editor">
            <button type="button" className="buton mic" aria-expanded={lista === 'fraza'} aria-keyshortcuts="Control+Space" title="Ctrl+Spațiu" onClick={() => setLista(lista === 'fraza' ? null : 'fraza')}>
              + Fragment
            </button>
            <button type="button" className="buton mic" aria-expanded={lista === 'recomandare'} aria-keyshortcuts="Control+Shift+Space" title="Ctrl+Shift+Spațiu" onClick={() => setLista(lista === 'recomandare' ? null : 'recomandare')}>
              + Recomandare
            </button>
            <p id="ajutor-editor" className="secundar">
              <kbd>Tab</kbd> următorul gol sau acceptă sugestia · pe rând gri: <kbd>Tab</kbd> îl păstrează, <kbd>Del</kbd> îl șterge
            </p>
            {lista && (
              <ListaFragmente
                tip={lista}
                fragmente={fragmente.filter((f) => f.tip === lista)}
                laAlegere={(f) => {
                  setLista(null);
                  editor.current?.insereaza(f.text);
                  void amFolositFragmentul(f.id);
                }}
                laInchidere={() => {
                  setLista(null);
                  editor.current?.focus();
                }}
              />
            )}
          </div>
          <div className="coloana-corp">
            <EditorText maner={editor} valoare={text} laSchimbare={laText} fraze={fraze} laScurtatura={setLista} />
          </div>
          <label className="camp-rand">
            <span className="secundar">Categoria de patologie (opțional)</span>
            <select value={categorie} onChange={(e) => setCategorie(e.target.value)}>
              <option value="">Fără categorie</option>
              {categorii.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nume}
                </option>
              ))}
            </select>
          </label>
        </section>

        <aside className="panou coloana" aria-label="Checklist, măsurători și examinarea anterioară">
          {alaturi && anterioara ? (
            <>
              <div className="cap-sectiune">
                <h2>
                  Examinarea din <span className="num">{anterioara.data_examinarii}</span>
                </h2>
                <button type="button" className="buton mic" autoFocus onClick={() => setAlaturi(false)}>
                  Închide
                </button>
              </div>
              <p className="secundar taiat" title={anterioara.titlu}>
                {anterioara.titlu}
              </p>
              <div className="coloana-corp text-rezultat text-anterior" tabIndex={0}>
                {anterioara.text}
              </div>
            </>
          ) : (
            <div className="coloana-corp sectiuni">
              <section aria-labelledby="t-checklist">
                <div className="cap-sectiune">
                  <h2 id="t-checklist">Checklist</h2>
                  {puncte.length > 0 && (
                    <>
                      <span className="secundar num">
                        {bifate} din {puncte.length}
                      </span>
                      <button type="button" className="buton mic" disabled={bifate === puncte.length} onClick={() => setBife(Object.fromEntries(puncte.map((p) => [p.id, true])))}>
                        Bifează tot
                      </button>
                    </>
                  )}
                </div>
                {puncte.length === 0 ? (
                  <p className="secundar">Șablonul acesta nu are checklist.</p>
                ) : (
                  <>
                    <progress max={puncte.length} value={bifate} aria-label="Puncte bifate" />
                    <ul className="bife">
                      {puncte.map((p) => (
                        <li key={p.id}>
                          <label>
                            <input type="checkbox" checked={!!bife[p.id]} onChange={(e) => setBife({ ...bife, [p.id]: e.target.checked })} />
                            <span>{p.text}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>

              <Masuratori
                key={JSON.stringify(masuratoriInitiale)}
                rezultatId={rezultat.id}
                initiale={masuratoriInitiale}
                cerute={eticheteCerute(text)}
                laSchimbare={(r) => (masuratoriAcum.current = r)}
              />

              <section aria-labelledby="t-anterioara">
                <div className="cap-sectiune">
                  <h2 id="t-anterioara">Examinarea anterioară</h2>
                  {anterioara && (
                    <button type="button" className="buton mic" onClick={() => setAlaturi(true)}>
                      Deschide alături
                    </button>
                  )}
                </div>
                {anterioara ? (
                  <>
                    <p className="secundar taiat" title={`${anterioara.titlu} · ${anterioara.medic ?? ''}`}>
                      <span className="num">{anterioara.data_examinarii}</span> · {anterioara.titlu}
                      {anterioara.medic && ` · ${anterioara.medic}`}
                    </p>
                    <p className="text-rezultat text-anterior concluzie">{anterioara.concluzie}</p>
                  </>
                ) : (
                  <p className="secundar">Pacientul nu are o examinare anterioară în contul tău.</p>
                )}
              </section>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Masuratori({
  rezultatId,
  initiale,
  cerute,
  laSchimbare,
}: {
  rezultatId: string;
  initiale: RandMasuratoare[];
  /** Etichetele cerute de marcajele {{m:…}} din text: apar ca rânduri de completat. */
  cerute: string[];
  laSchimbare: (randuri: RandMasuratoare[]) => void;
}) {
  const [salvate, setRanduriSalvate] = useState(initiale);
  const setRanduri = (r: RandMasuratoare[]) => {
    setRanduriSalvate(r);
    laSchimbare(r);
  };
  const randuri = [
    ...salvate,
    ...cerute.filter((e) => !salvate.some((r) => r.eticheta.toLowerCase() === e.toLowerCase())).map((e) => ({ id: null, eticheta: e, actual: null, anterior: null, anterior_data: null })),
  ];
  const [eroare, setEroare] = useState<string>();
  const [eticheta, setEticheta] = useState('');
  const [valoare, setValoare] = useState('');
  const campEticheta = useRef<HTMLInputElement>(null);

  async function salveaza(e: string, v: string, dupa?: () => void) {
    const r = await salveazaMasuratoareaAici(rezultatId, e, v);
    if (r.eroare !== undefined) return setEroare(r.eroare);
    setEroare(undefined);
    setRanduri(r.randuri);
    dupa?.();
  }

  const laEnter = (lucru: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      lucru();
    }
  };

  return (
    <section aria-labelledby="t-masuratori">
      <div className="cap-sectiune">
        <h2 id="t-masuratori">Măsurători</h2>
        <span className="secundar">mm · Enter salvează</span>
      </div>
      {eroare && (
        <p className="eroare" role="alert">
          {eroare}
        </p>
      )}
      <table className="tabel-fix masuratori">
        <colgroup>
          <col />
          <col style={{ width: 62 }} />
          <col style={{ width: 80 }} />
          <col style={{ width: 92 }} />
        </colgroup>
        <thead>
          <tr>
            <th>Leziune</th>
            <th>Anterior</th>
            <th>Acum</th>
            <th>
              <span className="ascuns-vizual">Evoluție</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {randuri.map((r) => (
            <tr key={r.eticheta.toLowerCase()}>
              <td title={r.eticheta}>{r.eticheta}</td>
              <td className="num" title={r.anterior_data ? `la ${r.anterior_data}` : undefined}>
                {r.anterior ? scrieDimensiuni(r.anterior) : ''}
              </td>
              <td>
                <input
                  key={r.actual ? scrieDimensiuni(r.actual) : ''}
                  className="num"
                  aria-label={`${r.eticheta}, valoarea de acum`}
                  defaultValue={r.actual ? scrieDimensiuni(r.actual) : ''}
                  placeholder="12/8/5"
                  onKeyDown={(e) => {
                    const v = e.currentTarget.value.trim();
                    laEnter(async () => {
                      if (v) await salveaza(r.eticheta, v);
                      else if (r.id) setRanduri((await stergeMasuratoareaAici(rezultatId, r.id)).randuri);
                    })(e);
                  }}
                />
              </td>
              <td className={`evolutie evolutie-${comparaDimensiuni(r.anterior, r.actual).replace(/\s/g, '-').replace('ă', 'a')}`}>{comparaDimensiuni(r.anterior, r.actual)}</td>
            </tr>
          ))}
          <tr>
            <td>
              <input ref={campEticheta} aria-label="Leziune nouă" placeholder="Leziune nouă" value={eticheta} onChange={(e) => setEticheta(e.target.value)} onKeyDown={laEnter(() => {})} />
            </td>
            <td />
            <td>
              <input
                className="num"
                aria-label="Valoarea leziunii noi"
                placeholder="12/8/5"
                value={valoare}
                onChange={(e) => setValoare(e.target.value)}
                onKeyDown={laEnter(() =>
                  salveaza(eticheta, valoare, () => {
                    setEticheta('');
                    setValoare('');
                    campEticheta.current?.focus();
                  }),
                )}
              />
            </td>
            <td />
          </tr>
        </tbody>
      </table>
    </section>
  );
}

function ListaFragmente({ tip, fragmente, laAlegere, laInchidere }: { tip: 'fraza' | 'recomandare'; fragmente: FragmentDeInserat[]; laAlegere: (f: FragmentDeInserat) => void; laInchidere: () => void }) {
  const [q, setQ] = useState('');
  const [activ, setActiv] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const cuvinte = faraDiacritice(q).split(/\s+/).filter(Boolean);
  const vizibile = fragmente.filter((f) => cuvinte.every((c) => faraDiacritice(f.text).includes(c)));
  const ales = Math.min(activ, Math.max(vizibile.length - 1, 0));
  return (
    <div className="lista-fragmente panou" role="dialog" aria-label={tip === 'fraza' ? 'Inserează un fragment' : 'Inserează o recomandare'}>
      <input
        type="search"
        autoFocus
        role="combobox"
        aria-expanded="true"
        aria-controls="fragmente-de-inserat"
        aria-label="Caută"
        placeholder={tip === 'fraza' ? 'Caută în fragmente, Enter inserează' : 'Caută în recomandări, Enter inserează'}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActiv(0);
        }}
        onBlur={laInchidere}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const nou = Math.min(Math.max(ales + (e.key === 'ArrowDown' ? 1 : -1), 0), vizibile.length - 1);
            setActiv(nou);
            lista.current?.children[nou]?.scrollIntoView({ block: 'nearest' });
          } else if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (vizibile[ales]) laAlegere(vizibile[ales]);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            laInchidere();
          }
        }}
      />
      {vizibile.length === 0 ? (
        <p className="secundar">
          {fragmente.length === 0 ? (tip === 'fraza' ? 'Nu ai fragmente încă. Le adaugi în Nomenclatoare.' : 'Nu ai recomandări încă. Le adaugi în Nomenclatoare, la Fragmente.') : 'Nimic nu se potrivește.'}
        </p>
      ) : (
        <ul ref={lista} id="fragmente-de-inserat" role="listbox">
          {vizibile.map((f, i) => (
            <li
              key={f.id}
              role="option"
              aria-selected={i === ales}
              onMouseDown={(e) => {
                e.preventDefault();
                laAlegere(f);
              }}
            >
              {f.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
