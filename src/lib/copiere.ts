// Setările de copiere și ce ajunge în clipboard: textul și HTML-ul, compuse din șablonul de export.
// Modul pur: fără bază de date, fără React, deci se poate importa și din componentele de client.
// Nimic de aici nu schimbă `text_final`: se compune doar ce se copiază.

import { dataRo } from './domeniu';

/** „simplu” = fără font impus: la lipire, textul ia fontul și mărimea documentului în care ajunge. */
export const FONTURI = ['simplu', 'Arial', 'Times New Roman', 'Calibri', 'Cambria', 'Verdana', 'Tahoma'] as const;
export type FontCopiere = (typeof FONTURI)[number];
export const MARIMI = [9, 10, 11, 12, 13, 14] as const;
export const SPATIERI = ['1', '1.15', '1.5'] as const;
export type Spatiere = (typeof SPATIERI)[number];

/** Marcajele care se pot scrie în șablonul de export, în ordinea în care apar în pagina de Setări. */
export const MARCAJE_COPIERE = [
  { nume: 'pacient', descriere: 'numele pacientului' },
  { nume: 'dataex', descriere: 'data examinării' },
  { nume: 'datain', descriere: 'data interpretării' },
  { nume: 'diagnostic', descriere: 'diagnosticul de trimitere' },
  { nume: 'sablon', descriere: 'titlul examinării' },
  { nume: 'rezultat', descriere: 'textul rezultatului' },
  { nume: 'eu', descriere: 'numele tău' },
  { nume: 'spital', descriere: 'spitalul' },
  { nume: 'medic', descriere: 'medicul coordonator' },
] as const;
export type MarcajCopiere = (typeof MARCAJE_COPIERE)[number]['nume'];
const NUME_MARCAJE = MARCAJE_COPIERE.map((m) => m.nume) as readonly string[];

/** Valorile puse în locul marcajelor. Datele sunt deja scrise zz.ll.aaaa; `rezultat` e `text_final`, neschimbat. */
export type DateCopiere = Record<MarcajCopiere, string>;

/** Șablonul cu care pornește orice cont. Rândul diagnosticului dispare singur când rezultatul nu are diagnostic. */
export const SABLON_COPIERE_IMPLICIT = '{{pacient}}\n{{dataex}}/{{datain}}\n\nDg de trimitere: {{diagnostic}}\n\n{{sablon}}\n\n{{rezultat}}';
/** Ce citește un cont care avea bifat „Titlul examinării îngroșat” înainte să existe șablonul. */
export const SABLON_COPIERE_CU_TITLU_INGROSAT = SABLON_COPIERE_IMPLICIT.replace('{{sablon}}', '**{{sablon}}**');
export const LUNGIME_SABLON_COPIERE = 4000;

export type SetariCopiere = { font: FontCopiere; marime: number; spatiere: Spatiere; sablon: string };

export const SETARI_COPIERE_IMPLICITE: SetariCopiere = { font: 'simplu', marime: 11, spatiere: '1', sablon: SABLON_COPIERE_IMPLICIT };

// Familia generică de rezervă, pentru programele care nu au fontul ales.
const REZERVA: Record<Exclude<FontCopiere, 'simplu'>, string> = {
  Arial: 'sans-serif',
  'Times New Roman': 'serif',
  Calibri: 'sans-serif',
  Cambria: 'serif',
  Verdana: 'sans-serif',
  Tahoma: 'sans-serif',
};

export const familieCss = (font: Exclude<FontCopiere, 'simplu'>) => `'${font}', ${REZERVA[font]}`;

const escapat = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const randuriDin = (s: string) => s.replace(/\r\n?/g, '\n').split('\n');

/** Șablonul așa cum se păstrează: sfârșituri de rând simple, fără spații și rânduri goale la coadă. */
export const sablonCurat = (sablon: string) => sablon.replace(/\r\n?/g, '\n').replace(/\s+$/, '');

const MARCAJ = /\{\{\s*([^{}\n]*?)\s*\}\}/g;
// **îngroșat** și _cursiv_. Semnele trebuie să atingă textul, iar „_” dintr-un cuvânt (a_b) rămâne ce e.
const FORMAT = /\*\*(?=\S)(.+?)(?<=\S)\*\*|(?<![\p{L}\p{N}_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\p{L}\p{N}_])/u;

type Bucata = { text: string; marcaj?: MarcajCopiere; b: boolean; i: boolean };

/** Un rând de șablon, desfăcut în text și marcaje, fiecare cu formatarea în care se află. */
function bucati(rand: string, b: boolean, i: boolean): Bucata[] {
  const f = FORMAT.exec(rand);
  if (f) {
    const gros = f[1] !== undefined;
    return [
      ...bucati(rand.slice(0, f.index), b, i),
      ...bucati(gros ? f[1] : f[2], b || gros, i || !gros),
      ...bucati(rand.slice(f.index + f[0].length), b, i),
    ];
  }
  const lista: Bucata[] = [];
  let pozitie = 0;
  for (const m of rand.matchAll(MARCAJ)) {
    const nume = m[1].toLowerCase();
    if (!NUME_MARCAJE.includes(nume)) continue; // un marcaj necunoscut rămâne text; salvarea îl refuză oricum
    if (m.index > pozitie) lista.push({ text: rand.slice(pozitie, m.index), b, i });
    lista.push({ text: '', marcaj: nume as MarcajCopiere, b, i });
    pozitie = m.index + m[0].length;
  }
  if (pozitie < rand.length) lista.push({ text: rand.slice(pozitie), b, i });
  return lista;
}

/** Ce nu e în regulă cu un șablon de export. `faraRezultat` e doar de semnalat; restul opresc salvarea. */
export function verificaSablonul(sablon: string): { gol: boolean; necunoscute: string[]; neinchis: boolean; faraRezultat: boolean } {
  const necunoscute = new Set<string>();
  let areRezultat = false;
  const rest = sablon.replace(MARCAJ, (_, nume: string) => {
    if (!NUME_MARCAJE.includes(nume.toLowerCase())) necunoscute.add(nume);
    else if (nume.toLowerCase() === 'rezultat') areRezultat = true;
    return '';
  });
  return { gol: sablon.trim() === '', necunoscute: [...necunoscute], neinchis: /\{\{|\}\}/.test(rest), faraRezultat: !areRezultat };
}

/** Mesajul pentru medic când șablonul nu se poate salva; null când e bun. Același în pagină și pe server. */
export function mesajSablonGresit(sablon: string): string | null {
  const v = verificaSablonul(sablon);
  if (v.gol) return 'Șablonul de export e gol. Scrie cel puțin {{rezultat}} sau revino la șablonul implicit.';
  if (sablon.length > LUNGIME_SABLON_COPIERE) return `Șablonul de export e prea lung (cel mult ${LUNGIME_SABLON_COPIERE} de caractere).`;
  if (v.necunoscute.length) {
    const lista = v.necunoscute.map((n) => `{{${n}}}`).join(', ');
    return `${v.necunoscute.length === 1 ? 'Marcaj necunoscut' : 'Marcaje necunoscute'}: ${lista}. Se pot folosi doar: ${NUME_MARCAJE.map((n) => `{{${n}}}`).join(', ')}.`;
  }
  if (v.neinchis) return 'Un marcaj nu e scris întreg. Marcajele stau între acolade duble, de exemplu {{pacient}}.';
  return null;
}

/** Datele de copiat ale unui rezultat, din câmpurile lui. Datele calendaristice vin aaaa-ll-zz și pleacă zz.ll.aaaa. */
export function dateDeCopiat(r: {
  pacient: string;
  data_examinarii: string;
  data_interpretarii: string;
  diagnostic_trimitere: string | null;
  titlu: string;
  text_final: string | null;
  spital: string | null;
  medic: string | null;
  eu: string;
}): DateCopiere {
  return {
    pacient: r.pacient,
    dataex: dataRo(r.data_examinarii),
    datain: dataRo(r.data_interpretarii),
    diagnostic: r.diagnostic_trimitere ?? '',
    sablon: r.titlu,
    rezultat: r.text_final ?? '',
    eu: r.eu,
    spital: r.spital ?? '',
    medic: r.medic ?? '',
  };
}

type Rand = { text: string; b: boolean; i: boolean }[];
const textulRandului = (r: Rand) => r.map((x) => x.text).join('');

/**
 * Ce se pune în clipboard pentru un rezultat: șablonul de export cu marcajele înlocuite.
 * - `text` e varianta simplă: fără semnele de formatare, cu textul rezultatului exact cum e.
 * - `html` are câte un paragraf pe rând, cu stilul scris pe fiecare paragraf, fiindcă Word și editoarele din
 *   sistemele de spital păstrează stilurile de pe paragraf mai sigur decât pe cele moștenite. E null când nu e
 *   nimic de formatat: fără font ales și fără îngroșări sau cursive în șablon. Fără font, dar cu îngroșări,
 *   paragrafele nu impun niciun font: la lipire se păstrează îngroșarea și se ia fontul documentului.
 * Un rând ale cărui marcaje sunt toate goale nu se copiază, iar rândul liber de lângă el nu rămâne dublat.
 * Formatarea se citește doar din șablon: un „**” din textul rezultatului rămâne text.
 */
export function compuneCopierea(date: DateCopiere, s: SetariCopiere): { text: string; html: string | null } {
  const randuri: Rand[] = [];
  const esteGol = (r: Rand | undefined) => !r || textulRandului(r).trim() === '';
  let omis = false;
  for (const randSablon of randuriDin(s.sablon)) {
    const parti = bucati(randSablon, false, false);
    const marcaje = parti.filter((p) => p.marcaj);
    if (marcaje.length && marcaje.every((p) => !String(date[p.marcaj!] ?? '').trim())) {
      omis = true;
      continue;
    }
    // După un rând omis, un singur rând liber se înghite dacă ar ajunge lângă altul sau la început.
    if (omis && randSablon.trim() === '' && esteGol(randuri.at(-1))) {
      omis = false;
      continue;
    }
    omis = false;
    let curent: Rand = [];
    for (const p of parti) {
      if (!p.marcaj) {
        curent.push({ text: p.text, b: p.b, i: p.i });
        continue;
      }
      const brut = String(date[p.marcaj] ?? '');
      // Textul rezultatului intră neatins; celelalte valori sunt de un rând și nu aduc spații de la capete.
      const valoare = randuriDin(p.marcaj === 'rezultat' ? brut : brut.trim());
      valoare.forEach((bucata, k) => {
        if (k > 0) {
          randuri.push(curent);
          curent = [];
        }
        curent.push({ text: bucata, b: p.b, i: p.i });
      });
    }
    randuri.push(curent);
  }
  // Rândul omis era ultimul: rândul liber dinaintea lui nu rămâne la coadă.
  if (omis && randuri.length && esteGol(randuri.at(-1))) randuri.pop();

  const text = randuri.map(textulRandului).join('\n');
  const formatat = randuri.some((r) => r.some((x) => (x.b || x.i) && x.text.trim() !== ''));
  let stil = 'margin:0';
  if (s.font !== 'simplu') {
    // Fontul, mărimea și spațierea ajung în atributul style: se acceptă doar valorile din listele de mai sus,
    // chiar dacă setările au fost deja validate la salvare.
    if (!(s.font in REZERVA) || !(MARIMI as readonly number[]).includes(s.marime) || !(SPATIERI as readonly string[]).includes(s.spatiere)) return { text, html: null };
    stil += `;font-family:${familieCss(s.font)};font-size:${s.marime}pt;line-height:${Math.round(Number(s.spatiere) * 100)}%`;
  } else if (!formatat) return { text, html: null };

  const html = randuri
    .map((r) => {
      const continut = esteGol(r)
        ? '&nbsp;'
        : r
            // Bucățile vecine cu aceeași formatare se scriu împreună, ca „Dg: ” și valoarea lui să fie un singur <b>.
            .reduce<Rand>((unite, x) => {
              const ultima = unite.at(-1);
              if (x.text === '') return unite;
              if (ultima && ultima.b === x.b && ultima.i === x.i) ultima.text += x.text;
              else unite.push({ ...x });
              return unite;
            }, [])
            .map((x) => {
              const t = escapat(x.text);
              const cursiv = x.i ? `<i>${t}</i>` : t;
              return x.b ? `<b>${cursiv}</b>` : cursiv;
            })
            .join('');
      return `<p style="${stil}">${continut}</p>`;
    })
    .join('');
  return { text, html };
}
