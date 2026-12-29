// Analizorul formatului de șablon (docs/TEMPLATE-FORMAT.md). Modul pur: fără bază de date, fără React.
// Folosit de editorul de șabloane și, mai târziu, de ecranul de redactare.

export type Segment =
  | { tip: 'text'; text: string }
  | { tip: 'gol'; fel: 'dimensiuni'; dimensiuni: 1 | 2 | 3; eticheta?: string; brut: string }
  | { tip: 'gol'; fel: 'data' | 'text'; brut: string }
  | { tip: 'gol'; fel: 'numar'; eticheta: string; brut: string }
  | { tip: 'calcul'; functie: 'volum' | 'raport'; argumente: string[]; brut: string }
  | { tip: 'camp'; nume: Camp; brut: string }
  | { tip: 'masuratoare'; eticheta: string; brut: string }
  | { tip: 'necunoscut'; brut: string };

/** Câmpurile care se completează singure la finalizare, din datele rezultatului. */
export const CAMPURI = ['eu', 'pacient', 'dataex', 'datain', 'diagnostic'] as const;
export type Camp = (typeof CAMPURI)[number];

export type TipRand = 'text' | 'optional' | 'varianta' | 'sectiune' | 'gol';

export type Rand = { numar: number; tip: TipRand; segmente: Segment[] };

export type Avertisment = { rand: number; mesaj: string };

const PREFIXE: [string, TipRand][] = [
  ['## ', 'sectiune'],
  ['? ', 'optional'],
  ['/ ', 'varianta'],
];

const NUME = String.raw`[^(){},:]+?`;
const VOLUM = new RegExp(String.raw`^volum\(\s*(${NUME})\s*\)$`);
const RAPORT = new RegExp(String.raw`^raport\(\s*(${NUME}|volum\(\s*${NUME}\s*\))\s*,\s*(${NUME}|volum\(\s*${NUME}\s*\))\s*\)$`);

function analizeazaMarcaj(continut: string, brut: string): Segment {
  const c = continut.trim();
  if (c.startsWith('=')) {
    const formula = c.slice(1).trim();
    const volum = VOLUM.exec(formula);
    if (volum) return { tip: 'calcul', functie: 'volum', argumente: [volum[1].trim()], brut };
    const raport = RAPORT.exec(formula);
    if (raport) return { tip: 'calcul', functie: 'raport', argumente: [raport[1].trim(), raport[2].trim()], brut };
    return { tip: 'necunoscut', brut };
  }
  const [forma, ...rest] = c.split(':');
  const eticheta = rest.join(':').trim();
  const f = forma.trim();
  if (/^d(\/d){0,2}$/.test(f)) {
    const dimensiuni = f.split('/').length as 1 | 2 | 3;
    return { tip: 'gol', fel: 'dimensiuni', dimensiuni, ...(eticheta ? { eticheta } : {}), brut };
  }
  if ((f === 'data' || f === 'text') && !rest.length) return { tip: 'gol', fel: f, brut };
  if ((CAMPURI as readonly string[]).includes(f) && !rest.length) return { tip: 'camp', nume: f as Camp, brut };
  if (f === 'm' && eticheta) return { tip: 'masuratoare', eticheta: eticheta.replace(/\s+/g, ' '), brut };
  if (f === 'nr' && eticheta) return { tip: 'gol', fel: 'numar', eticheta, brut };
  return { tip: 'necunoscut', brut };
}

function segmenteaza(text: string): Segment[] {
  const segmente: Segment[] = [];
  let pozitie = 0;
  for (const m of text.matchAll(/\{\{(.*?)\}\}/g)) {
    if (m.index > pozitie) segmente.push({ tip: 'text', text: text.slice(pozitie, m.index) });
    segmente.push(analizeazaMarcaj(m[1], m[0]));
    pozitie = m.index + m[0].length;
  }
  if (pozitie < text.length) segmente.push({ tip: 'text', text: text.slice(pozitie) });
  return segmente;
}

const acelasiNume = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Desparte textul unui șablon în rânduri și segmente și adună avertismentele.
 * Avertismentele nu opresc salvarea: un marcaj necunoscut rămâne în text așa cum a fost scris.
 */
export function analizeazaSablon(text: string): { randuri: Rand[]; avertismente: Avertisment[] } {
  const avertismente: Avertisment[] = [];
  const randuri: Rand[] = text.split(/\r?\n/).map((linie, i) => {
    const numar = i + 1;
    if (!linie.trim()) return { numar, tip: 'gol', segmente: [] };
    const prefix = PREFIXE.find(([p]) => linie.startsWith(p));
    const tip = prefix?.[1] ?? 'text';
    const continut = prefix ? linie.slice(prefix[0].length) : linie;
    // Titlul de secțiune e text simplu: nu intră în rezultat, deci nu are goluri.
    const segmente: Segment[] = tip === 'sectiune' ? [{ tip: 'text', text: continut }] : segmenteaza(continut);
    return { numar, tip, segmente };
  });

  const goluri = randuri.flatMap((r) => r.segmente).filter((s) => s.tip === 'gol');
  randuri.forEach((rand, i) => {
    if (rand.tip === 'varianta') {
      const deasupra = randuri[i - 1];
      if (!deasupra || deasupra.tip === 'gol' || deasupra.tip === 'sectiune') {
        avertismente.push({ rand: rand.numar, mesaj: 'Varianta („/ ”) nu are un rând deasupra căruia să îi fie alternativă.' });
      }
    }
    for (const s of rand.segmente) {
      if (s.tip === 'necunoscut') {
        avertismente.push({ rand: rand.numar, mesaj: `Marcaj necunoscut: ${s.brut}. Rămâne în text așa cum e scris.` });
      }
      if (s.tip === 'text' && /\{\{|\}\}/.test(s.text)) {
        avertismente.push({ rand: rand.numar, mesaj: 'Acolade duble fără pereche.' });
      }
      if (s.tip === 'calcul') {
        const volume = s.functie === 'volum' ? s.argumente : s.argumente.map((a) => VOLUM.exec(a)?.[1]).filter((a) => a !== undefined);
        for (const nume of volume) {
          const are = goluri.some((g) => g.fel === 'dimensiuni' && g.dimensiuni === 3 && g.eticheta && acelasiNume(g.eticheta, nume));
          if (!are) {
            avertismente.push({ rand: rand.numar, mesaj: `Calculul ${s.brut} are nevoie de un gol {{d/d/d:${nume.trim()}}} în același șablon.` });
          }
        }
      }
    }
  });
  return { randuri, avertismente };
}
