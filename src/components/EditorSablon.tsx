'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { arhiveazaSablonul, salveazaSablonul, type StareSablon } from '@/app/(app)/sabloane/actiuni';
import { CONTRASTE, MODALITATI, NUME_CONTRAST, type Modalitate, type Punct } from '@/lib/domeniu';
import type { Sablon } from '@/lib/sabloane';
import { DESCHIDE_AJUTORUL } from './Ajutor';
import { PrevizualizareSablon } from './PrevizualizareSablon';
import { Segmente } from './Segmente';

type Proprietati = {
  sablon?: Sablon;
  regiuni: { modalitate: Modalitate; nume: string }[];
};

const idNou = () => crypto.randomUUID().slice(0, 8);

export function EditorSablon({ sablon, regiuni }: Proprietati) {
  const [text, setText] = useState(sablon?.text ?? '');
  const [modalitate, setModalitate] = useState<Modalitate>(sablon?.modalitate ?? 'CT');
  const [checklist, setChecklistBrut] = useState<Punct[]>(sablon?.checklist ?? []);
  const [fila, setFila] = useState<'previzualizare' | 'checklist'>('previzualizare');
  const [modificat, setModificat] = useState(false);
  const [stare, setStare] = useState<StareSablon>({});
  const [inLucru, incepe] = useTransition();
  const formular = useRef<HTMLFormElement>(null);
  const listaPuncte = useRef<HTMLOListElement>(null);

  const setChecklist: typeof setChecklistBrut = (c) => {
    setModificat(true);
    setChecklistBrut(c);
  };

  // La închiderea filei sau la reîncărcare, browserul întreabă dacă pleci cu modificări nesalvate.
  useEffect(() => {
    if (!modificat) return;
    const intreaba = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', intreaba);
    return () => window.removeEventListener('beforeunload', intreaba);
  }, [modificat]);

  function laTrimitere(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const date = new FormData(e.currentTarget);
    date.set('checklist', JSON.stringify(checklist));
    incepe(async () => {
      const rezultat = await salveazaSablonul(sablon?.id ?? null, date);
      setStare(rezultat);
      if (rezultat.ok) setModificat(false);
    });
  }

  function adaugaPunct() {
    setFila('checklist');
    setChecklist((c) => [...c, { id: idNou(), text: '' }]);
    // Focus pe punctul nou, după ce apare în pagină.
    setTimeout(() => listaPuncte.current?.querySelector<HTMLInputElement>('li:last-child input')?.focus());
  }

  const muta = (i: number, pas: number) =>
    setChecklist((c) => {
      const j = i + pas;
      if (j < 0 || j >= c.length) return c;
      const nou = [...c];
      [nou[i], nou[j]] = [nou[j], nou[i]];
      return nou;
    });

  return (
    <form
      ref={formular}
      onSubmit={laTrimitere}
      onChange={() => setModificat(true)}
      onKeyDown={(e) => {
        // Ctrl+S salvează, ca într-un editor.
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          formular.current?.requestSubmit();
        }
      }}
      className="editor-sablon ecran"
    >
      <div className="bara">
        <h1 className="firimituri">
          <Link href="/sabloane">Șabloane</Link>
          <span aria-hidden="true">/</span>
          <span className="firimituri-titlu" title={sablon?.titlu}>
            {sablon ? sablon.titlu : 'Șablon nou'}
          </span>
        </h1>
        <div className="bara-actiuni">
          {stare.eroare && (
            <span className="eroare" role="alert">
              {stare.eroare}
            </span>
          )}
          {modificat ? (
            <span className="secundar" role="status">
              Modificări nesalvate
            </span>
          ) : stare.ok && !inLucru ? (
            <span className="secundar" role="status">
              {stare.versiuneNoua ? `Salvat ca versiunea ${stare.versiune}.` : 'Salvat. Textul nu s-a schimbat, versiunea rămâne aceeași.'}
            </span>
          ) : (
            sablon && (
              <span className="secundar" title="Rezultatele deja scrise rămân legate de versiunea lor.">
                Versiunea {sablon.versiune}
                {sablon.arhivat && ' · arhivat'}
              </span>
            )
          )}
          {sablon && (
            <button type="button" className="buton" disabled={inLucru} onClick={() => incepe(() => arhiveazaSablonul(sablon.id, !sablon.arhivat))}>
              {sablon.arhivat ? 'Readu în listă' : 'Arhivează'}
            </button>
          )}
          <button className="buton principal" disabled={inLucru}>
            Salvează șablonul
          </button>
        </div>
      </div>
      <div className="campuri">
        <label className="camp camp-lat">
          <span>Titlul examinării</span>
          <input name="titlu" defaultValue={sablon?.titlu} required autoFocus={!sablon} />
        </label>
        <label className="camp">
          <span>Variantă (opțional)</span>
          <input name="varianta" defaultValue={sablon?.varianta} />
        </label>
        <label className="camp">
          <span>Modalitate</span>
          <select name="modalitate" value={modalitate} onChange={(e) => setModalitate(e.target.value as Modalitate)}>
            {MODALITATI.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="camp">
          <span>Regiune</span>
          <input name="regiune" list="regiuni" defaultValue={sablon?.regiune ?? ''} autoComplete="off" />
          <datalist id="regiuni">
            {regiuni.filter((r) => r.modalitate === modalitate).map((r) => (
              <option key={r.nume} value={r.nume} />
            ))}
          </datalist>
        </label>
        <label className="camp">
          <span>Contrast</span>
          <select name="contrast" defaultValue={sablon?.contrast ?? 'nativ'}>
            {CONTRASTE.map((c) => (
              <option key={c} value={c}>
                {NUME_CONTRAST[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="camp">
          <span>Etichete</span>
          <input name="etichete" defaultValue={sablon?.etichete.join(', ')} placeholder="despărțite prin virgulă" />
        </label>
      </div>

      <div className="doua-coloane intins">
        <section className="panou coloana" aria-labelledby="titlu-text">
          <h2 id="titlu-text">Textul șablonului</h2>
          <textarea
            name="text"
            className="text-rezultat"
            aria-labelledby="titlu-text"
            aria-describedby="ajutor-format"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
          />
          <p id="ajutor-format" className="secundar rezumat-marcaje">
            <code className="cod">? </code> rând opțional · <code className="cod">{'{{d/d}}'}</code> gol · <code className="cod">{'{{pacient}}'}</code>,{' '}
            <code className="cod">{'{{m:Ficat}}'}</code> se completează singure.{' '}
            <button type="button" className="legatura" aria-keyshortcuts="?" onClick={() => window.dispatchEvent(new Event(DESCHIDE_AJUTORUL))}>
              Toate marcajele, cu exemple
            </button>
          </p>
        </section>
        <section className="panou coloana" aria-label="Previzualizare și checklist">
          <Segmente
            eticheta="Ce vezi în dreapta"
            valoare={fila}
            laSchimbare={setFila}
            variante={[
              { valoare: 'previzualizare', nume: 'Cum apare la redactare' },
              { valoare: 'checklist', nume: 'Checklist', numar: checklist.length },
            ]}
          />
          <div className="coloana-corp" hidden={fila !== 'previzualizare'}>
            <PrevizualizareSablon text={text} />
          </div>
          <div className="coloana-corp" hidden={fila !== 'checklist'}>
        {checklist.length === 0 && <p className="gol">Niciun punct încă. Punctele apar la redactare ca listă de bifat.</p>}
        <ol ref={listaPuncte} className="puncte">
          {checklist.map((p, i) => (
            <li key={p.id}>
              <input
                aria-label={`Punctul ${i + 1}`}
                value={p.text}
                onChange={(e) => setChecklist((c) => c.map((x) => (x.id === p.id ? { ...x, text: e.target.value } : x)))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    adaugaPunct();
                  }
                }}
              />
              <button type="button" className="buton mic" disabled={i === 0} onClick={() => muta(i, -1)}>
                Sus
              </button>
              <button type="button" className="buton mic" disabled={i === checklist.length - 1} onClick={() => muta(i, 1)}>
                Jos
              </button>
              <button type="button" className="buton mic" onClick={() => setChecklist((c) => c.filter((x) => x.id !== p.id))}>
                Elimină
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="buton mic" onClick={adaugaPunct}>
          Adaugă punct
        </button>
          </div>
        </section>
      </div>
    </form>
  );
}
