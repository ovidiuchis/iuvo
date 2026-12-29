'use client';

import { compuneCopierea, type DateCopiere, type SetariCopiere } from '@/lib/copiere';

/**
 * Pune un rezultat în clipboard, compus după șablonul de export din setări: textul simplu și, dacă a fost ales
 * un font sau șablonul are îngroșări ori cursive, același conținut ca HTML. Programul în care lipești alege
 * varianta pe care o înțelege. Dacă browserul nu poate scrie și HTML, rămâne textul simplu.
 * Întoarce false doar dacă nu s-a copiat nimic.
 */
export async function copiazaRezultatul(date: DateCopiere, setari: SetariCopiere): Promise<boolean> {
  const { text, html } = compuneCopierea(date, setari);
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
