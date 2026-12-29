// Textul unui rezultat, de la șablon la ce se copiază. Modul pur: fără bază de date, fără React,
// ca aceeași funcție să calculeze textul și în browser (pentru clipboard), și pe server.

import { analizeazaSablon, CAMPURI, type Camp, type Segment } from './format-sablon';

/** Un gol de completat apare în ciornă ca un șir de liniuțe de subliniere. */
export const GOL = '___';
const OPTIONAL = '? ';

function golPentru(s: Segment): string {
  if (s.tip === 'text') return s.text;
  if (s.tip === 'necunoscut') return s.brut;
  // Câmpurile automate și măsurătorile rămân marcaje în ciornă; valoarea li se pune la finalizare.
  if (s.tip === 'camp') return `{{${s.nume}}}`;
  if (s.tip === 'masuratoare') return `{{m:${s.eticheta}}}`;
  if (s.tip === 'gol' && s.fel === 'dimensiuni') return Array.from({ length: s.dimensiuni }, () => GOL).join('/');
  return GOL;
}

/**
 * Textul cu care pornește o ciornă: titlurile de secțiune dispar, variantele devin text obișnuit,
 * golurile devin liniuțe, iar rândurile opționale își păstrează marcajul „? ” până le păstrează sau le șterge medicul.
 */
export function textDePornire(textSablon: string): string {
  const randuri: string[] = [];
  for (const r of analizeazaSablon(textSablon).randuri) {
    if (r.tip === 'sectiune') continue;
    if (r.tip === 'gol') {
      // Un titlu de secțiune scos nu lasă în urmă două rânduri goale la rând.
      if (randuri.length && randuri[randuri.length - 1] !== '') randuri.push('');
      continue;
    }
    randuri.push((r.tip === 'optional' ? OPTIONAL : '') + r.segmente.map(golPentru).join(''));
  }
  return randuri.join('\n').trim();
}

export const esteOptional = (rand: string) => rand.startsWith(OPTIONAL);

/**
 * Ce se fixează la finalizare în `text_final`: corpul rezultatului, fără rândurile opționale rămase neatinse,
 * fără spații la capăt de rând și fără goluri duble între paragrafe. Titlul examinării stă separat, în `titlu`.
 */
export function corpFinal(ciorna: string): string {
  return ciorna
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((r) => !esteOptional(r))
    .map((r) => r.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Valorile din care se completează marcajele la finalizare. Măsurătorile sunt ținute după eticheta scrisă cu litere mici. */
export type ValoriMarcaje = Record<Camp, string> & { masuratori: Record<string, string> };

const MARCAJ = /\{\{\s*([^{}\n]*?)\s*\}\}/g;
const NUME_CAMP: Record<Camp, string> = {
  eu: 'numele tău',
  pacient: 'numele pacientului',
  dataex: 'data examinării',
  datain: 'data interpretării',
  diagnostic: 'diagnosticul de trimitere',
};
const etichetaDin = (continut: string) => (/^m\s*:/.test(continut) ? continut.replace(/^m\s*:/, '').trim().replace(/\s+/g, ' ') : null);

/** Etichetele cerute de marcajele {{m:…}} din text, fără rândurile opționale neatinse, fiecare o singură dată. */
export function eticheteCerute(text: string): string[] {
  const gasite = new Map<string, string>();
  for (const rand of text.split('\n')) {
    if (esteOptional(rand)) continue;
    for (const m of rand.matchAll(MARCAJ)) {
      const e = etichetaDin(m[1]);
      if (e && !gasite.has(e.toLowerCase())) gasite.set(e.toLowerCase(), e);
    }
  }
  return [...gasite.values()];
}

/**
 * Pune valorile în locul marcajelor {{eu}}, {{pacient}}, {{dataex}}, {{datain}}, {{diagnostic}} și {{m:Eticheta}}.
 * Întoarce și ce lipsește: un marcaj fără valoare rămâne în text, iar finalizarea se oprește. Alte marcaje nu sunt atinse.
 */
export function completeazaMarcaje(text: string, v: ValoriMarcaje): { text: string; lipsa: string[] } {
  const lipsa = new Set<string>();
  const completat = text.replace(MARCAJ, (brut, continut: string) => {
    const eticheta = etichetaDin(continut);
    if (eticheta) {
      const valoare = v.masuratori[eticheta.toLowerCase()];
      if (!valoare) lipsa.add(`măsurătoarea „${eticheta}”`);
      return valoare || brut;
    }
    if (!(CAMPURI as readonly string[]).includes(continut)) return brut;
    const valoare = v[continut as Camp]?.trim();
    if (!valoare) lipsa.add(NUME_CAMP[continut as Camp]);
    return valoare || brut;
  });
  return { text: completat, lipsa: [...lipsa] };
}

/** Textul final al unei ciorne: corpul ei, cu marcajele completate. */
export const textFinalDin = (ciorna: string, v: ValoriMarcaje) => completeazaMarcaje(corpFinal(ciorna), v);

/** Mesajul pentru medic când finalizarea se oprește din cauza unor marcaje fără valoare. */
export const mesajLipsa = (lipsa: string[]) => `Lipsește: ${lipsa.join(', ')}. Completează sau șterge marcajul din text.`;

/**
 * Rezultatul așa cum se citește în fișa lui: titlul, un rând liber, textul final. E și ce compune șablonul de export
 * „{{sablon}}, rând liber, {{rezultat}}”; ce ajunge de fapt în clipboard hotărăște `compuneCopierea` din `copiere.ts`.
 */
export const textDeCopiat = (titlu: string, textFinal: string) => `${titlu.trim()}\n\n${textFinal}`;

/** Locurile la care sare Tab: golurile și rândurile opționale, în ordinea din text. */
export function opriri(text: string): { inceput: number; sfarsit: number; fel: 'gol' | 'optional' }[] {
  const lista: { inceput: number; sfarsit: number; fel: 'gol' | 'optional' }[] = [];
  let pozitie = 0;
  for (const rand of text.split('\n')) {
    if (esteOptional(rand)) lista.push({ inceput: pozitie, sfarsit: pozitie, fel: 'optional' });
    else for (const m of rand.matchAll(/_{2,}/g)) lista.push({ inceput: pozitie + m.index, sfarsit: pozitie + m.index + m[0].length, fel: 'gol' });
    pozitie += rand.length + 1;
  }
  return lista;
}

/** Marginile rândului pe care se află o poziție din text. */
export function randulDeLa(text: string, pozitie: number) {
  const inceput = text.lastIndexOf('\n', pozitie - 1) + 1;
  const capat = text.indexOf('\n', pozitie);
  const sfarsit = capat < 0 ? text.length : capat;
  return { inceput, sfarsit, rand: text.slice(inceput, sfarsit) };
}

/** Concluzia unui rezultat: ce urmează după ultimul rând care începe cu „Concluzi…”, altfel ultimul paragraf. */
export function concluzie(text: string): string {
  const randuri = text.replace(/\r\n?/g, '\n').split('\n');
  let i = -1;
  randuri.forEach((r, k) => {
    if (/^\s*concluzi/i.test(r)) i = k;
  });
  if (i >= 0) {
    const peRand = randuri[i].replace(/^\s*concluzi[a-z]*\s*:?\s*/i, '');
    return [peRand, ...randuri.slice(i + 1)].join('\n').trim();
  }
  return text.trim().split(/\n\s*\n/).pop()?.trim() ?? '';
}

export type Dimensiuni = { d1: number; d2: number | null; d3: number | null };

/** „12/8,5x5” → trei dimensiuni. Întoarce null dacă nu e de forma una–trei numere pozitive. */
export function citesteDimensiuni(brut: string): Dimensiuni | null {
  const bucati = brut
    .trim()
    .split(/\s*[\/x×*]\s*|\s+/i)
    .filter(Boolean)
    .map((b) => Number(b.replace(',', '.')));
  if (bucati.length < 1 || bucati.length > 3 || bucati.some((n) => !Number.isFinite(n) || n <= 0 || n >= 100000)) return null;
  return { d1: bucati[0], d2: bucati[1] ?? null, d3: bucati[2] ?? null };
}

const numar = (n: number) => String(Number(n)).replace('.', ',');
export const scrieDimensiuni = (d: Dimensiuni) => [d.d1, d.d2, d.d3].filter((n): n is number => n != null).map(numar).join('/');

/** Compară aritmetic două măsurători după cea mai mare dimensiune. Nu interpretează nimic. */
export function comparaDimensiuni(anterior: Dimensiuni | null, actual: Dimensiuni | null): 'egal' | 'crescut' | 'scăzut' | 'de completat' | 'nou' {
  if (!actual) return 'de completat';
  if (!anterior) return 'nou';
  const valori = (d: Dimensiuni) => [d.d1, d.d2, d.d3].filter((n): n is number => n != null).map(Number);
  const [a, b] = [valori(anterior), valori(actual)];
  if (a.length === b.length && a.every((n, i) => n === b[i])) return 'egal';
  const [ma, mb] = [Math.max(...a), Math.max(...b)];
  return mb > ma ? 'crescut' : mb < ma ? 'scăzut' : 'egal';
}

/** Frazele dintr-un text, pentru completarea din ce a mai scris medicul. */
export function fraze(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n+|(?<=[.;:])\s+/)
    .map((f) => f.trim())
    .filter((f) => f.length >= 12 && f.length <= 300 && !/_{2,}/.test(f));
}

/** Începutul frazei în care se află cursorul: după început de rând sau după punct și spațiu. */
export function inceputDeFraza(text: string, pozitie: number): number {
  const { inceput } = randulDeLa(text, pozitie);
  const panaLaCursor = text.slice(inceput, pozitie);
  const dupaPunct = Math.max(panaLaCursor.lastIndexOf('. '), panaLaCursor.lastIndexOf(': '), panaLaCursor.lastIndexOf('; '));
  let start = inceput + (dupaPunct >= 0 ? dupaPunct + 2 : 0);
  while (start < pozitie && /\s/.test(text[start])) start++;
  return start;
}
