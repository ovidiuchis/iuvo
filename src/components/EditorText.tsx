'use client';

import { Fragment, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { faraDiacritice } from '@/lib/domeniu';
import type { Fraza } from '@/lib/rezultate';
import { esteOptional, inceputDeFraza, opriri, randulDeLa } from '@/lib/text-rezultat';

export type ManerEditor = { insereaza: (text: string) => void; focus: () => void };

/**
 * Editorul de text al rezultatului: un `textarea` obișnuit, cu textul făcut transparent, peste care un strat
 * desenează același text cu marcajele lui (rânduri opționale gri și cursive, goluri, sugestia estompată).
 * Textul rămâne text simplu: ce vezi e ce se salvează.
 */
export function EditorText({
  valoare,
  laSchimbare,
  fraze,
  maner,
  laScurtatura,
}: {
  valoare: string;
  laSchimbare: (text: string) => void;
  fraze: Fraza[];
  maner: React.Ref<ManerEditor>;
  laScurtatura?: (care: 'fraza' | 'recomandare') => void;
}) {
  const camp = useRef<HTMLTextAreaElement>(null);
  const [sugestie, setSugestie] = useState<{ pozitie: number; rest: string } | null>(null);

  // La deschidere cursorul e la începutul textului: primul Tab duce la primul gol.
  useEffect(() => {
    camp.current?.focus();
    camp.current?.setSelectionRange(0, 0);
  }, []);

  /** Înlocuiește o bucată de text ca și cum ar fi tastat-o medicul, ca Ctrl+Z să o poată desface. */
  function inlocuieste(inceput: number, sfarsit: number, text: string) {
    const t = camp.current!;
    t.focus();
    t.setSelectionRange(inceput, sfarsit);
    const facut = text === '' ? (inceput === sfarsit ? true : document.execCommand('delete')) : document.execCommand('insertText', false, text);
    if (!facut) {
      t.setRangeText(text, inceput, sfarsit, 'end');
      laSchimbare(t.value);
    }
  }

  useImperativeHandle(maner, () => ({
    focus: () => camp.current?.focus(),
    insereaza(text: string) {
      const t = camp.current!;
      const { selectionStart: a, selectionEnd: b, value } = t;
      // Un fragment se lipește curat: cu spațiu înainte dacă urmează după text.
      const inainte = a > 0 && !/\s/.test(value[a - 1]) ? ' ' : '';
      inlocuieste(a, b, inainte + text);
    },
  }));

  function cautaSugestia(text: string, pozitie: number) {
    const { rand, sfarsit } = randulDeLa(text, pozitie);
    if (esteOptional(rand) || text.slice(pozitie, sfarsit).trim() !== '') return null;
    const inceput = inceputDeFraza(text, pozitie);
    const scris = text.slice(inceput, pozitie);
    if (scris.trim().length < 3) return null;
    const cheie = faraDiacritice(scris);
    const gasita = fraze.find((f) => f.text.length > scris.length && faraDiacritice(f.text).startsWith(cheie));
    return gasita ? { pozitie, rest: gasita.text.slice(scris.length) } : null;
  }

  function laTasta(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const t = e.currentTarget;
    const { selectionStart: a, selectionEnd: b, value } = t;
    if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
      e.preventDefault();
      laScurtatura?.(e.shiftKey ? 'recomandare' : 'fraza');
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Escape' && sugestie) {
      e.preventDefault();
      setSugestie(null);
      return;
    }
    const rand = randulDeLa(value, a);

    if (e.key === 'Tab' && !e.shiftKey) {
      if (sugestie && sugestie.pozitie === a && a === b) {
        e.preventDefault();
        inlocuieste(a, a, sugestie.rest);
        setSugestie(null);
        return;
      }
      if (a === b && esteOptional(rand.rand)) {
        // Rândul opțional e păstrat: devine text obișnuit, iar cursorul rămâne unde era.
        e.preventDefault();
        inlocuieste(rand.inceput, rand.inceput + 2, '');
        const loc = Math.max(rand.inceput, a - 2);
        t.setSelectionRange(loc, loc);
        return;
      }
      const urmatoarea = opriri(value).find((o) => o.inceput >= b && !(o.inceput === a && o.sfarsit === b));
      if (!urmatoarea) return; // nimic de completat mai jos: Tab trece la câmpul următor
      e.preventDefault();
      if (urmatoarea.fel === 'gol') t.setSelectionRange(urmatoarea.inceput, urmatoarea.sfarsit);
      else t.setSelectionRange(urmatoarea.inceput + 2, urmatoarea.inceput + 2);
      arataCursorul(t);
      return;
    }

    if (e.key === 'Tab' && e.shiftKey) {
      const precedenta = opriri(value).filter((o) => o.sfarsit <= a && !(o.inceput === a && o.sfarsit === b) && !(o.fel === 'optional' && o.inceput === rand.inceput)).pop();
      if (!precedenta) return;
      e.preventDefault();
      if (precedenta.fel === 'gol') t.setSelectionRange(precedenta.inceput, precedenta.sfarsit);
      else t.setSelectionRange(precedenta.inceput + 2, precedenta.inceput + 2);
      arataCursorul(t);
      return;
    }

    if (e.key === 'Delete' && a === b && esteOptional(rand.rand)) {
      // Rândul opțional e șters cu totul, împreună cu rândul liber care ar rămâne dublat.
      e.preventDefault();
      let sfarsit = Math.min(rand.sfarsit + 1, value.length);
      let inceput = rand.inceput;
      const golInainte = inceput === 0 || value.slice(0, inceput).endsWith('\n\n');
      if (golInainte && value[sfarsit] === '\n') sfarsit += 1;
      if (sfarsit === value.length && rand.sfarsit === value.length && inceput > 0) inceput -= 1;
      inlocuieste(inceput, sfarsit, '');
      setSugestie(null);
    }
  }

  const randuri = valoare.split('\n');
  let pozitie = 0;

  return (
    <div className="editor-strat text-rezultat">
      <div className="editor-oglinda" aria-hidden="true">
        {randuri.map((rand, i) => {
          const inceput = pozitie;
          pozitie += rand.length + 1;
          const optional = esteOptional(rand);
          const aici = sugestie && sugestie.pozitie >= inceput && sugestie.pozitie <= inceput + rand.length ? sugestie.pozitie - inceput : -1;
          const bucati = (text: string, cheie: string) =>
            text.split(/(_{2,}|\{\{[^{}\n]*\}\})/).map((b, k) =>
              /^_{2,}$/.test(b) ? (
                <span key={cheie + k} className="gol-text">
                  {b}
                </span>
              ) : b.startsWith('{{') ? (
                // Marcaj care se completează singur la finalizare ({{pacient}}, {{m:Ficat}}…).
                <span key={cheie + k} className="marcaj-text">
                  {b}
                </span>
              ) : (
                <Fragment key={cheie + k}>{b}</Fragment>
              ),
            );
          return (
            <Fragment key={i}>
              {optional ? (
                <span className="strat-optional">
                  <span className="strat-semn">{rand.slice(0, 2)}</span>
                  {rand.slice(2)}
                </span>
              ) : aici >= 0 ? (
                <>
                  {bucati(rand.slice(0, aici), 'a')}
                  <span className="sugestie">{sugestie!.rest}</span>
                  {bucati(rand.slice(aici), 'b')}
                </>
              ) : (
                bucati(rand, 'r')
              )}
              {'\n'}
            </Fragment>
          );
        })}
      </div>
      <textarea
        ref={camp}
        aria-label="Textul rezultatului"
        aria-describedby="ajutor-editor"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        value={valoare}
        onChange={(e) => {
          laSchimbare(e.target.value);
          const { selectionStart, selectionEnd, value } = e.target;
          const tastat = (e.nativeEvent as InputEvent).inputType === 'insertText';
          setSugestie(tastat && selectionStart === selectionEnd ? cautaSugestia(value, selectionStart) : null);
        }}
        onSelect={(e) => {
          if (sugestie && e.currentTarget.selectionStart !== sugestie.pozitie) setSugestie(null);
        }}
        onBlur={() => setSugestie(null)}
        onKeyDown={laTasta}
      />
    </div>
  );
}

/**
 * După un salt cu Tab, aduce selecția în zona vizibilă. `textarea` e cât tot textul și nu derulează singur;
 * derulează panoul din jur, iar locul se măsoară în stratul desenat, care are exact aceeași așezare.
 */
function arataCursorul(t: HTMLTextAreaElement) {
  const panou = t.closest<HTMLElement>('.coloana-corp');
  const strat = t.previousElementSibling;
  if (!panou || !strat) return;
  const noduri = document.createTreeWalker(strat, NodeFilter.SHOW_TEXT);
  let ramas = t.selectionStart;
  for (let nod = noduri.nextNode(); nod; nod = noduri.nextNode()) {
    const lungime = nod.textContent!.length;
    if (ramas <= lungime) {
      const zona = document.createRange();
      zona.setStart(nod, ramas);
      zona.setEnd(nod, ramas);
      const loc = zona.getBoundingClientRect();
      const cadru = panou.getBoundingClientRect();
      if (loc.top < cadru.top + 8 || loc.bottom > cadru.bottom - 8) panou.scrollTop += loc.top - cadru.top - panou.clientHeight / 3;
      return;
    }
    ramas -= lungime;
  }
}
