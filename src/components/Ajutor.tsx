'use client';

import { usePathname } from 'next/navigation';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ajutorPentru, PESTE_TOT, type SectiuneAjutor } from '@/lib/ajutor';

/** Alt ecran poate cere deschiderea ajutorului: `window.dispatchEvent(new Event(DESCHIDE_AJUTORUL))`. */
export const DESCHIDE_AJUTORUL = 'iuvo:ajutor';

const SEMN = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8M12 16.6v.01';

/** `cod` devine marcaj, [[Tab]] devine tastă; restul e text. */
function Bogat({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\[\[[^\]]+\]\])/).map((b, i) =>
        b.startsWith('`') ? (
          <code key={i} className="cod">
            {b.slice(1, -1)}
          </code>
        ) : b.startsWith('[[') ? (
          <kbd key={i}>{b.slice(2, -2)}</kbd>
        ) : (
          <Fragment key={i}>{b}</Fragment>
        ),
      )}
    </>
  );
}

function Tabel({ cap, randuri }: { cap: string[]; randuri: string[][] }) {
  return (
    <table>
      <thead>
        <tr>
          {cap.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {randuri.map((r, i) => (
          <tr key={i}>
            {r.map((celula, j) => (
              <td key={j}>
                <Bogat text={celula} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Sectiune({ s, deschisa }: { s: SectiuneAjutor; deschisa: boolean }) {
  const paragrafe = (lista?: string[]) =>
    lista?.map((t, i) => (
      <p key={i}>
        <Bogat text={t} />
      </p>
    ));
  return (
    <details open={deschisa}>
      <summary>{s.titlu}</summary>
      {paragrafe(s.text)}
      {s.tabel && <Tabel {...s.tabel} />}
      {s.exemplu && <pre className="ajutor-exemplu text-rezultat">{s.exemplu}</pre>}
      {s.puncte && (
        <ul>
          {s.puncte.map((p, i) => (
            <li key={i}>
              <Bogat text={p} />
            </li>
          ))}
        </ul>
      )}
      {paragrafe(s.dupa)}
    </details>
  );
}

const inCamp = (e: EventTarget | null) => e instanceof HTMLElement && (e.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName));

/**
 * Ajutorul contextual: un buton în meniu (același loc pe orice ecran) și un panou peste marginea dreaptă,
 * cu explicațiile paginii pe care ești. Panoul nu e modal: pagina de sub el rămâne cum era și se poate folosi.
 * Nu apare niciodată singur. Tasta „?” îl deschide când nu scrii într-un câmp; Esc îl închide.
 */
export function Ajutor() {
  const cale = usePathname();
  const [deschis, setDeschis] = useState(false);
  const buton = useRef<HTMLButtonElement>(null);
  const panou = useRef<HTMLElement>(null);
  // De unde a plecat focusul, ca la închidere să se întoarcă acolo (de pildă în textul rezultatului).
  const inapoi = useRef<HTMLElement | null>(null);

  const deschide = useCallback(() => {
    inapoi.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDeschis(true);
  }, []);
  const inchide = useCallback(() => {
    setDeschis(false);
    const tinta = inapoi.current?.isConnected ? inapoi.current : buton.current;
    tinta?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (deschis) panou.current?.focus({ preventScroll: true });
  }, [deschis]);

  useEffect(() => {
    // Cu focusul în panou, Esc e al panoului și nu mai ajunge la pagină.
    const inainte = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !deschis || !panou.current?.contains(document.activeElement)) return;
      e.preventDefault();
      e.stopPropagation();
      inchide();
    };
    const dupa = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      // Cu focusul în pagină, Esc închide panoul doar dacă pagina nu a avut ce face cu el.
      if (e.key === 'Escape' && deschis) inchide();
      else if (e.key === '?' && !inCamp(e.target)) {
        e.preventDefault();
        if (deschis) inchide();
        else deschide();
      }
    };
    const cerut = () => deschide();
    window.addEventListener('keydown', inainte, true);
    window.addEventListener('keydown', dupa);
    window.addEventListener(DESCHIDE_AJUTORUL, cerut);
    return () => {
      window.removeEventListener('keydown', inainte, true);
      window.removeEventListener('keydown', dupa);
      window.removeEventListener(DESCHIDE_AJUTORUL, cerut);
    };
  }, [deschis, deschide, inchide]);

  const gasit = ajutorPentru(cale);

  return (
    <>
      <button
        ref={buton}
        type="button"
        className="meniu-actiune"
        aria-expanded={deschis}
        aria-controls="panou-ajutor"
        aria-keyshortcuts="?"
        onClick={() => (deschis ? inchide() : deschide())}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={SEMN} />
        </svg>
        <span className="meniu-text">
          Ajutor <kbd aria-hidden="true">?</kbd>
        </span>
      </button>
      {deschis &&
        createPortal(
          <aside ref={panou} id="panou-ajutor" className="ajutor-panou" aria-label="Ajutor" tabIndex={-1}>
            <div className="ajutor-cap">
              <h2>{gasit ? gasit.pagina.titlu : 'Ajutor'}</h2>
              <button type="button" className="buton mic" onClick={inchide} aria-keyshortcuts="Escape">
                Închide
              </button>
            </div>
            {/* Cheia e adresa: la altă pagină secțiunile pornesc din nou închise, iar lista urcă la început. */}
            <div className="ajutor-corp" key={cale}>
              {gasit ? (
                <>
                  {gasit.pagina.peScurt.map((t, i) => (
                    <p key={i} className="ajutor-pe-scurt">
                      <Bogat text={t} />
                    </p>
                  ))}
                  {gasit.pagina.scurtaturi && (
                    <table className="ajutor-scurtaturi" aria-label="Scurtături de tastatură">
                      <tbody>
                        {gasit.pagina.scurtaturi.map(([taste, ce], i) => (
                          <tr key={i}>
                            <th scope="row">
                              <Bogat text={taste} />
                            </th>
                            <td>{ce}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {gasit.pagina.sectiuni.map((s) => (
                    <Sectiune key={s.titlu} s={s} deschisa={s.id !== undefined && s.id === gasit.deschisa} />
                  ))}
                </>
              ) : (
                <p className="ajutor-pe-scurt">Pagina aceasta nu are încă explicații.</p>
              )}
              <Sectiune s={PESTE_TOT} deschisa={false} />
            </div>
          </aside>,
          document.body,
        )}
    </>
  );
}
