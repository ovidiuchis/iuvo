// Constante și tipuri de domeniu, fără acces la baza de date: se pot importa și din componentele de client.

export const MODALITATI = ['IRM', 'CT', 'US', 'RX'] as const;
export type Modalitate = (typeof MODALITATI)[number];

export const CONTRASTE = ['nativ', 'cu_sc', 'nativ_sau_sc'] as const;
export type Contrast = (typeof CONTRASTE)[number];
export const NUME_CONTRAST: Record<Contrast, string> = {
  nativ: 'Nativ',
  cu_sc: 'Cu s.c.',
  nativ_sau_sc: 'Nativ sau cu s.c.',
};

export const TIPURI = ['spitale', 'medici', 'regiuni', 'categorii', 'prescurtari', 'fragmente'] as const;
export type TipNomenclator = (typeof TIPURI)[number];
export const NUME_TIP: Record<TipNomenclator, string> = {
  spitale: 'Spitale',
  medici: 'Medici coordonatori',
  regiuni: 'Regiuni',
  categorii: 'Categorii de patologie',
  prescurtari: 'Prescurtări',
  fragmente: 'Fragmente',
};

export type RandNomenclator = {
  id: string;
  arhivat?: boolean;
  nume?: string;
  modalitate?: Modalitate;
  scurt?: string;
  lung?: string | null;
  mod?: 'extinde' | 'tolereaza';
  tip?: 'fraza' | 'recomandare';
  text?: string;
  folosiri?: number;
};

/** Un punct de checklist. Id-ul nu se schimbă la redenumire, ca bifele din rezultatele vechi să rămână valabile. */
export type Punct = { id: string; text: string };

/** Pentru căutare: litere mici și fără diacritice, ca „sold” să găsească „șold”. */
export const faraDiacritice = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const NUME_STARE = { ciorna: 'Ciornă', finalizat: 'Finalizat', verificat: 'Verificat' } as const;

/** Evenimentele din jurnalul de acces, cu numele arătat superadminului. */
export const EVENIMENTE_JURNAL = {
  autentificare: 'Autentificare',
  'autentificare.esuata': 'Autentificare eșuată',
  iesire: 'Ieșire din cont',
  'rezultat.finalizat': 'Rezultat finalizat',
  'rezultat.deschis': 'Rezultat deschis',
  'rezultat.copiat': 'Rezultat copiat',
  'rezultat.verificat': 'Rezultat marcat verificat',
  'revizie.adaugata': 'Revizie adăugată',
  'ciorna.stearsa': 'Ciornă ștearsă',
  'cont.aprobat': 'Cont aprobat',
  'cont.blocat': 'Cont blocat',
} as const;

/** Grupele după care se filtrează jurnalul. */
export const GRUPE_JURNAL = {
  esuate: ['autentificare.esuata'],
  autentificari: ['autentificare', 'autentificare.esuata', 'iesire'],
  rezultate: ['rezultat.finalizat', 'rezultat.deschis', 'rezultat.copiat', 'rezultat.verificat', 'revizie.adaugata', 'ciorna.stearsa'],
  conturi: ['cont.aprobat', 'cont.blocat'],
} as const;
export type GrupaJurnal = keyof typeof GRUPE_JURNAL;

/** Data așa cum o citește medicul: 2026-12-29 → 29.12.2026. */
export const dataRo = (iso: string) => iso.split('-').reverse().join('.');

/** Procent rotunjit, pentru afișare; gol când nu are din ce se calcula. */
export const procent = (parte: number, intreg: number) => (intreg > 0 ? `${Math.round((parte / intreg) * 100)}%` : '');
