'use client';

import { htmlDeCopiat, type SetariCopiere } from '@/lib/copiere';

/**
 * Pune un rezultat în clipboard: textul simplu, neschimbat, și, dacă a fost ales un font, același text ca HTML
 * cu fontul, mărimea și formatările din setări. Programul în care lipești alege varianta pe care o înțelege.
 * `text` e ce compune `textDeCopiat`: titlul examinării, un rând liber, textul final.
 * Dacă browserul nu poate scrie și HTML, rămâne textul simplu. Întoarce false doar dacă nu s-a copiat nimic.
 */
export async function copiazaRezultatul(text: string, setari: SetariCopiere): Promise<boolean> {
  const html = htmlDeCopiat(text, setari);
  if (html && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) }),
      ]);
      return true;
    } catch {
      // refuzat sau nesuportat: se încearcă mai jos doar textul
    }
  }
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}
