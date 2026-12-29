import { faraDiacritice } from './domeniu';

/**
 * Compararea rezultatului cu revizia medicului coordonator (docs/SPEC.md, 2.2). Funcții pure, fără dependențe.
 * Se aliniază frazele, apoi, în frazele care s-au schimbat, cuvintele. Nu contează: rândurile rupte diferit,
 * spațiile, diacriticele și majusculele. Textul diferențelor e cel scris de medici, neatins.
 */
export type DiferentaGasita = { tip: 'adaugat' | 'taiat' | 'modificat'; text_vechi: string | null; text_nou: string | null };

const cheie = (s: string) => faraDiacritice(s).replace(/\s+/g, ' ').trim();

/** Frazele unui text: se termină la punct, semnul întrebării sau al exclamării urmat de spațiu, ori la un rând liber. */
export function frazeDe(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .flatMap((paragraf) => paragraf.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=\S)/))
    .map((f) => f.trim())
    .filter(Boolean);
}

/** Perechile (i, j) ale celui mai lung subșir comun, după chei. */
function comune(a: string[], b: string[]): [number, number][] {
  const n = a.length;
  const m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const perechi: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) perechi.push([i++, j++]);
    else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  return perechi;
}

/** Bucățile dintre potrivirile comune: ce a dispărut din `a` și ce a apărut în `b`, în ordine. */
function goluri<T>(a: T[], b: T[], chei: (x: T) => string): { vechi: T[]; nou: T[] }[] {
  const perechi = [...comune(a.map(chei), b.map(chei)), [a.length, b.length] as [number, number]];
  const lista: { vechi: T[]; nou: T[] }[] = [];
  let i = 0;
  let j = 0;
  for (const [pi, pj] of perechi) {
    if (pi > i || pj > j) lista.push({ vechi: a.slice(i, pi), nou: b.slice(j, pj) });
    i = pi + 1;
    j = pj + 1;
  }
  return lista;
}

const cuvinte = (s: string) => s.split(/\s+/).filter(Boolean);
// Punctuația lipită de cuvânt nu face două cuvinte diferite: „ficat,” și „ficat” sunt același.
const cheieCuvant = (c: string) => cheie(c).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || cheie(c);

/** Cât de mult seamănă două fraze, de la 0 la 1, după cuvintele comune. */
function asemanare(a: string, b: string): number {
  const ca = cuvinte(a).map(cheieCuvant);
  const cb = cuvinte(b).map(cheieCuvant);
  if (!ca.length || !cb.length) return 0;
  return (2 * comune(ca, cb).length) / (ca.length + cb.length);
}

const diferenta = (vechi: string, nou: string): DiferentaGasita =>
  vechi && nou ? { tip: 'modificat', text_vechi: vechi, text_nou: nou } : vechi ? { tip: 'taiat', text_vechi: vechi, text_nou: null } : { tip: 'adaugat', text_vechi: null, text_nou: nou };

/** Diferențele dintre două fraze care seamănă, la nivel de cuvânt. */
function inFraza(vechi: string, nou: string): DiferentaGasita[] {
  return goluri(cuvinte(vechi), cuvinte(nou), cheieCuvant).map((g) => diferenta(g.vechi.join(' '), g.nou.join(' ')));
}

/** Diferențele reviziei față de rezultat, în ordinea din text. Texte egale (după normalizare) dau o listă goală. */
export function comparaTexte(rezultat: string, revizie: string): DiferentaGasita[] {
  const lista: DiferentaGasita[] = [];
  for (const g of goluri(frazeDe(rezultat), frazeDe(revizie), cheie)) {
    let j = 0;
    for (const vechi of g.vechi) {
      // Prima frază nouă care seamănă îndeajuns e aceeași frază, modificată; cele de dinaintea ei sunt adăugate.
      const k = g.nou.findIndex((nou, i) => i >= j && asemanare(vechi, nou) >= 0.5);
      if (k < 0) {
        lista.push(diferenta(vechi, ''));
        continue;
      }
      for (; j < k; j++) lista.push(diferenta('', g.nou[j]));
      lista.push(...inFraza(vechi, g.nou[j++]));
    }
    for (; j < g.nou.length; j++) lista.push(diferenta('', g.nou[j]));
  }
  return lista;
}

/**
 * Textul reviziei, cum se păstrează: fără titlul examinării, dacă a fost lipit cu el. `text_final` e doar corpul
 * rezultatului, iar titlul se adaugă la copiere, deci medicul coordonator îl primește și îl întoarce cu titlu.
 */
export function corpRevizie(titlu: string, lipit: string): string {
  const text = lipit.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim();
  const randuri = text.split('\n');
  if (titlu.trim() && cheie(randuri[0]) === cheie(titlu)) return randuri.slice(1).join('\n').trim();
  return text;
}
