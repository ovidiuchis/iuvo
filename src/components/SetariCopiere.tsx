'use client';

import { useRef, useState } from 'react';
import { salveazaCopierea } from '@/app/(app)/setari/actiuni';
import {
  FONTURI, MARCAJE_COPIERE, MARIMI, SABLON_COPIERE_IMPLICIT, compuneCopierea, familieCss, mesajSablonGresit, sablonCurat, verificaSablonul,
  type DateCopiere, type SetariCopiere as Setari, type Spatiere,
} from '@/lib/copiere';
import { copiazaRezultatul } from './copiere';
import { Segmente } from './Segmente';

// Date inventate, doar ca să se vadă șablonul, fontul, rândurile libere și formatările.
const EXEMPLU: DateCopiere = {
  pacient: 'PACIENT EXEMPLU',
  dataex: '12.03.2026',
  datain: '13.03.2026',
  diagnostic: 'Dureri abdominale. Obs. litiaza biliara.',
  sablon: 'CT ABDOMEN NATIV SI CU S.C. IV.',
  rezultat:
    'Ficat cu dimensiuni normale, contur regulat, structura omogena.\nColecist fara calculi. Cai biliare nedilatate.\nSplina, pancreas, suprarenale: aspect normal.\n\nConcluzii:\nExaminare in limite normale.',
  eu: 'Dr. Medic Exemplu',
  spital: 'Spitalul Exemplu',
  medic: 'Dr. Coordonator Exemplu',
};

const SPATIERI: { valoare: Spatiere; nume: string }[] = [
  { valoare: '1', nume: 'La un rând' },
  { valoare: '1.15', nume: '1,15' },
  { valoare: '1.5', nume: '1,5' },
];

// Cât se așteaptă după ultima tastă până se salvează șablonul sau i se arată greșeala.
const RAGAZ = 700;

/** Setările de copiere: fiecare alegere se salvează pe loc și se vede imediat în exemplul din dreapta. */
export function SetariCopiere({ initiale }: { initiale: Setari }) {
  const [s, setS] = useState(initiale);
  const [stare, setStare] = useState<{ fel: 'salvat' | 'eroare' | 'copiat'; text: string } | null>(null);
  // De ce nu se poate salva șablonul scris acum; apare după un răgaz, ca să nu sară în ochi la fiecare tastă.
  const [problema, setProblema] = useState<string | null>(null);
  // Salvările pleacă pe rând, ca ultima alegere să fie și ultima scrisă.
  const coada = useRef<Promise<unknown>>(Promise.resolve());
  const ultima = useRef(0);
  const curente = useRef(s);
  curente.current = s;
  // Ultimul șablon bun: el se salvează împreună cu celelalte alegeri cât cel de pe ecran are o greșeală.
  const sablonBun = useRef(initiale.sablon);
  const inAsteptare = useRef<{ ceas: ReturnType<typeof setTimeout>; lucru: () => void } | null>(null);
  const camp = useRef<HTMLTextAreaElement>(null);

  const trimite = (noi: Setari) => {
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

  const schimba = (schimbare: Partial<Omit<Setari, 'sablon'>>) => {
    const noi = { ...s, ...schimbare };
    setS(noi);
    trimite({ ...noi, sablon: sablonBun.current });
  };

  /** Face acum ce aștepta răgazul: salvarea sau arătarea greșelii. */
  const faraRagaz = () => {
    const a = inAsteptare.current;
    if (!a) return;
    clearTimeout(a.ceas);
    inAsteptare.current = null;
    a.lucru();
  };

  const scrieSablon = (text: string, imediat = false) => {
    setS((vechi) => ({ ...vechi, sablon: text }));
    setStare(null);
    if (inAsteptare.current) clearTimeout(inAsteptare.current.ceas);
    const gresit = mesajSablonGresit(sablonCurat(text));
    let lucru: () => void;
    if (gresit) lucru = () => setProblema(gresit);
    else {
      sablonBun.current = text;
      setProblema(null);
      lucru = () => trimite({ ...curente.current, sablon: text });
    }
    const pas = () => {
      inAsteptare.current = null;
      lucru();
    };
    inAsteptare.current = { ceas: setTimeout(pas, imediat ? 0 : RAGAZ), lucru };
  };

  /** Scrie în șablon la cursor: `text` în locul selecției sau `semn` de o parte și de alta a ei. */
  const laCursor = (text: string | null, semn = '') => {
    const c = camp.current;
    if (!c) return;
    const { selectionStart: a, selectionEnd: b, value } = c;
    const mijloc = text ?? semn + value.slice(a, b) + semn;
    scrieSablon(value.slice(0, a) + mijloc + value.slice(b));
    const [de, la] = text === null ? [a + semn.length, b + semn.length] : [a + mijloc.length, a + mijloc.length];
    requestAnimationFrame(() => {
      c.focus();
      c.setSelectionRange(de, la);
    });
  };

  const simplu = s.font === 'simplu';
  const compus = compuneCopierea(EXEMPLU, s);
  const implicit = sablonCurat(s.sablon) === SABLON_COPIERE_IMPLICIT;
  const faraRezultat = !problema && verificaSablonul(s.sablon).faraRezultat && !mesajSablonGresit(sablonCurat(s.sablon));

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
          <h2 id="titlu-copiere">Aspect</h2>
          <div className="coloana-corp setari-campuri">
            <p className="secundar">Cum ajunge rezultatul în sistemul spitalului sau în Word când îl lipești.</p>
            <fieldset className="alegere">
              <legend>Font</legend>
              {FONTURI.map((f) => (
                <label key={f}>
                  <input type="radio" name="font" value={f} checked={s.font === f} onChange={() => schimba({ font: f })} autoFocus={s.font === f} />
                  {f === 'simplu' ? (
                    <span>
                      Fără formatare <span className="secundar">(fontul documentului)</span>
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
            </fieldset>
          </div>
        </section>
        <section className="panou coloana" aria-labelledby="titlu-sablon">
          <h2 id="titlu-sablon">
            <label htmlFor="sablon-export">Șablonul de export</label>
          </h2>
          <div className="coloana-corp setari-campuri">
            <p id="ajutor-sablon-export" className="secundar">
              Ce se pune în clipboard când copiezi un rezultat. Marcajele se înlocuiesc cu datele rezultatului, restul se copiază întocmai. Un rând ale cărui marcaje sunt goale nu se
              copiază.
            </p>
            <textarea
              id="sablon-export"
              ref={camp}
              className="sablon-export"
              rows={9}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-describedby="ajutor-sablon-export formatare-sablon-export"
              aria-invalid={problema ? true : undefined}
              value={s.sablon}
              onChange={(e) => scrieSablon(e.target.value)}
              onBlur={faraRagaz}
              onKeyDown={(e) => {
                if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
                const tasta = e.key.toLowerCase();
                if (tasta !== 'b' && tasta !== 'i') return;
                e.preventDefault();
                laCursor(null, tasta === 'b' ? '**' : '_');
              }}
            />
            {problema && (
              <p className="eroare" role="alert">
                {problema} Până îl corectezi, se folosește șablonul de dinainte.
              </p>
            )}
            {faraRezultat && (
              <p className="avertisment-sablon" role="status">
                Șablonul nu are <code className="cod">{'{{rezultat}}'}</code>: textul rezultatului nu se va copia.
              </p>
            )}
            <ul className="marcaje-export" aria-label="Marcaje disponibile; un clic îl scrie la cursor">
              {MARCAJE_COPIERE.map((m) => (
                <li key={m.nume}>
                  <button type="button" className="buton mic cod" title={`Scrie {{${m.nume}}} la cursor`} onClick={() => laCursor(`{{${m.nume}}}`)}>
                    {`{{${m.nume}}}`}
                  </button>
                  <span className="secundar">{m.descriere}</span>
                </li>
              ))}
            </ul>
            <div className="bara-actiuni setari-proba">
              <span id="formatare-sablon-export" className="secundar">
                <code className="cod">**text**</code> îngroșat (<kbd>Ctrl</kbd>+<kbd>B</kbd>) · <code className="cod">_text_</code> cursiv (<kbd>Ctrl</kbd>+<kbd>I</kbd>), în jurul unui marcaj sau al unui text de pe
                același rând.
              </span>
              <button
                type="button"
                className="buton"
                disabled={implicit}
                onClick={() => {
                  scrieSablon(SABLON_COPIERE_IMPLICIT, true);
                  camp.current?.focus();
                }}
              >
                Revino la șablonul implicit
              </button>
            </div>

            <h2 id="titlu-exemplu">Cum arată lipit</h2>
            {compus.html ? (
              <div className="exemplu-copiere" aria-labelledby="titlu-exemplu" dangerouslySetInnerHTML={{ __html: compus.html }} />
            ) : (
              <pre className="exemplu-copiere simplu" aria-labelledby="titlu-exemplu">
                {compus.text}
              </pre>
            )}
          </div>
          <div className="bara-actiuni setari-proba">
            <span className="secundar">
              {!compus.html
                ? 'Se copiază doar textul: ia fontul și mărimea din documentul în care îl lipești. Mărimea și spațierea se aplică doar când alegi un font. Datele din exemplu sunt inventate.'
                : simplu
                  ? 'Șablonul are îngroșări sau cursive, deci se copiază și varianta formatată, fără font impus: la lipire rămân îngroșările, iar fontul și mărimea sunt ale documentului. Un câmp care primește doar text îl ia fără ele. Datele din exemplu sunt inventate.'
                  : 'Se copiază textul cu acest aspect. Un câmp care primește doar text îl ia fără formatare. Dacă Word îl arată cu fontul documentului, e setat să îmbine formatarea la lipire: Fișier, Opțiuni, Complex, „Lipirea din alte programe”, alege „Se păstrează formatarea sursei”. Datele din exemplu sunt inventate.'}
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
