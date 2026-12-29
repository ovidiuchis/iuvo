import { comparaTexte, corpRevizie } from './comparatie';
import { cuUtilizator, type Utilizator } from './db';
import { faraDiacritice, MODALITATI, type Modalitate } from './domeniu';
import { EroareValidare } from './erori';
import { pacientPentru, type DatePacient } from './pacienti';
import { esteUuid, type StareRezultat } from './rezultate';
import { AZI } from './sesiune-zilei';
import { corpFinal } from './text-rezultat';

export const STARI: StareRezultat[] = ['ciorna', 'finalizat', 'verificat'];

export type FiltreRezultate = {
  /** Bucăți din numele pacientului; fiecare cuvânt trebuie să se regăsească. */
  q?: string;
  /** Perioada, pe data interpretării (ziua în care a fost scris rezultatul), capete incluse. */
  de_la?: string;
  pana_la?: string;
  modalitate?: string;
  spital?: string;
  medic?: string;
  stare?: string;
  categorie?: string;
  /** `fara` = rezultate finalizate care așteaptă revizia: nu au una și nici nu au fost marcate verificate; `cu` = cele care au o revizie. */
  revizie?: string;
};

export type RandRezultat = {
  id: string;
  stare: StareRezultat;
  pacient: string;
  an_nastere: number | null;
  modalitate: Modalitate;
  titlu: string;
  data_examinarii: string;
  data_interpretarii: string;
  spital: string | null;
  medic: string | null;
  are_revizie: boolean;
};

export const PAGINA_REZULTATE = 50;

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const data = (s?: string) => (s && DATA.test(s) && !Number.isNaN(Date.parse(s)) ? s : null);
const uuid = (s?: string) => (esteUuid(s) ? s : null);

/**
 * O pagină din rezultatele contului, cele mai recente întâi, plus numărul total al celor care se potrivesc.
 * Filtrarea se face în baza de date, fiindcă istoricul unui cont ajunge la mii de rezultate.
 * Valorile de filtru nevalide se ignoră, ca o adresă scrisă greșit să nu dea eroare.
 */
export async function listeazaRezultate(utilizator: Utilizator, f: FiltreRezultate = {}, deLa = 0): Promise<{ randuri: RandRezultat[]; total: number }> {
  // Numele se compară fără diacritice și fără deosebire de majuscule, de ambele părți.
  const cuvinte = faraDiacritice(f.q ?? '').split(/\s+/).filter(Boolean).slice(0, 6);
  const parametri = [
    cuvinte,
    data(f.de_la),
    data(f.pana_la),
    (MODALITATI as readonly string[]).includes(f.modalitate ?? '') ? f.modalitate : null,
    uuid(f.spital),
    uuid(f.medic),
    (STARI as string[]).includes(f.stare ?? '') ? f.stare : null,
    uuid(f.categorie),
    f.revizie === 'fara' || f.revizie === 'cu' ? f.revizie : null,
  ];
  const conditii = `not r.arhivat
     and not exists (select 1 from unnest($1::text[]) c where position(c in translate(lower(p.nume), 'ăâîșşțţ', 'aaisstt')) = 0)
     and ($2::date is null or r.data_interpretarii >= $2)
     and ($3::date is null or r.data_interpretarii <= $3)
     and ($4::text is null or r.modalitate = $4)
     and ($5::uuid is null or r.spital_id = $5)
     and ($6::uuid is null or r.medic_coordonator_id = $6)
     and ($7::text is null or r.stare = $7)
     and ($8::uuid is null or r.categorie_patologie_id = $8)
     and ($9::text is null or (case when $9 = 'cu' then r.stare <> 'ciorna' else r.stare = 'finalizat' end
                               and ($9 = 'cu') = exists (select 1 from rezultate_revizii v where v.rezultat_id = r.id)))`;
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<RandRezultat>(
      `select r.id, r.stare, p.nume as pacient, p.an_nastere, r.modalitate, r.titlu,
              r.data_examinarii::text as data_examinarii, r.data_interpretarii::text as data_interpretarii,
              sp.nume as spital, m.nume as medic,
              exists (select 1 from rezultate_revizii v where v.rezultat_id = r.id) as are_revizie
       from rezultate r
       join pacienti p on p.id = r.pacient_id
       left join spitale sp on sp.id = r.spital_id
       left join medici_coordonatori m on m.id = r.medic_coordonator_id
       where ${conditii}
       order by r.data_interpretarii desc, r.creat_la desc, r.id
       limit ${PAGINA_REZULTATE} offset $10`,
      [...parametri, Math.max(0, Math.floor(Number(deLa) || 0))],
    );
    const total = await db.query(`select count(*)::int as n from rezultate r join pacienti p on p.id = r.pacient_id where ${conditii}`, parametri);
    return { randuri: rows, total: total.rows[0].n };
  });
}

export type Optiune = { id: string; nume: string };

/** Din ce se aleg filtrele: toate spitalele, medicii și categoriile contului, și cele arhivate, fiindcă rezultatele vechi trimit la ele. */
export async function optiuniRezultate(utilizator: Utilizator): Promise<{ spitale: Optiune[]; medici: Optiune[]; categorii: Optiune[] }> {
  return cuUtilizator(utilizator, async (db) => ({
    spitale: (await db.query<Optiune>('select id, nume from spitale order by lower(nume)')).rows,
    medici: (await db.query<Optiune>('select id, nume from medici_coordonatori order by lower(nume)')).rows,
    categorii: (await db.query<Optiune>('select id, nume from categorii_patologie order by lower(nume)')).rows,
  }));
}

export type Diferenta = { ordine: number; tip: 'adaugat' | 'taiat' | 'modificat'; text_vechi: string | null; text_nou: string | null; eticheta: string | null };
export type Revizie = { id: string; numar: number; text: string; sursa: 'lipit' | 'word' | 'manual' | 'import'; creat_la: Date; diferente: Diferenta[] };

/** Ce arată pagina unui rezultat în plus față de redactare: notița, categoria, sursa și reviziile, cea mai nouă întâi. */
export type Completari = { notita: string | null; caz_interesant: boolean; sursa: 'aplicatie' | 'import'; categorie: string | null; revizii: Revizie[] };

export async function completariRezultat(utilizator: Utilizator, id: string): Promise<Completari | null> {
  if (!esteUuid(id)) return null;
  return cuUtilizator(utilizator, async (db) => {
    const r = (
      await db.query<Omit<Completari, 'revizii'>>(
        `select r.notita, r.caz_interesant, r.sursa, c.nume as categorie
         from rezultate r left join categorii_patologie c on c.id = r.categorie_patologie_id where r.id = $1`,
        [id],
      )
    ).rows[0];
    if (!r) return null;
    const revizii = (
      await db.query<Omit<Revizie, 'diferente'>>('select id, numar, text, sursa, creat_la from rezultate_revizii where rezultat_id = $1 order by numar desc', [id])
    ).rows;
    const diferente = (
      await db.query<Diferenta & { revizie_id: string }>(
        `select d.revizie_id, d.ordine, d.tip, d.text_vechi, d.text_nou, e.nume as eticheta
         from revizii_diferente d
         join rezultate_revizii v on v.id = d.revizie_id
         left join etichete_diferente e on e.id = d.eticheta_id
         where v.rezultat_id = $1 order by d.ordine`,
        [id],
      )
    ).rows;
    return {
      ...r,
      revizii: revizii.map((v) => ({ ...v, diferente: diferente.filter((d) => d.revizie_id === v.id).map(({ revizie_id: _, ...d }) => d) })),
    };
  });
}

export const LUNGIME_MAXIMA_REVIZIE = 100_000;

/**
 * Adaugă revizia medicului coordonator la un rezultat încheiat: textul lipit de medic, comparat cu `text_final`.
 * Rândurile arată ca la import: textul reviziei fără titlu, diferențele numerotate, fără etichetă. `text_final` nu se atinge.
 * Rezultatul trece în `verificat`, ca la cazurile importate cu revizie. Întoarce numărul reviziei și câte diferențe are.
 */
export async function adaugaRevizie(utilizator: Utilizator, rezultatId: string, lipit: string): Promise<{ numar: number; diferente: number }> {
  if (!esteUuid(rezultatId)) throw new EroareValidare('Rezultatul nu mai există.');
  if (typeof lipit !== 'string' || !lipit.trim()) throw new EroareValidare('Lipește textul revizuit de medicul coordonator.');
  if (lipit.length > LUNGIME_MAXIMA_REVIZIE) throw new EroareValidare('Textul e prea lung pentru o revizie. Lipește doar rezultatul acesta.');
  return cuUtilizator(utilizator, async (db) => {
    // Rândul se blochează, ca două salvări simultane să nu ia același număr de revizie.
    const r = (await db.query('select titlu, text_final, stare from rezultate where id = $1 and not arhivat for update', [rezultatId])).rows[0];
    if (!r) throw new EroareValidare('Rezultatul nu mai există.');
    if (r.stare === 'ciorna' || r.text_final == null) throw new EroareValidare('Revizia se adaugă după finalizare. Rezultatul e încă ciornă.');
    const text = corpRevizie(r.titlu, lipit);
    if (!text) throw new EroareValidare('Textul lipit conține doar titlul. Lipește tot rezultatul revizuit.');
    const diferente = comparaTexte(r.text_final, text);
    const revizie = (
      await db.query(
        `insert into rezultate_revizii (user_id, rezultat_id, numar, text, sursa)
         values (app_uid(), $1, (select coalesce(max(numar), 0) + 1 from rezultate_revizii where rezultat_id = $1), $2, 'lipit') returning id, numar`,
        [rezultatId, text],
      )
    ).rows[0];
    if (diferente.length > 0) {
      await db.query(
        `insert into revizii_diferente (user_id, revizie_id, ordine, tip, text_vechi, text_nou)
         select app_uid(), $1, d.ordine, d.tip, d.text_vechi, d.text_nou
         from jsonb_to_recordset($2::jsonb) as d(ordine int, tip text, text_vechi text, text_nou text)`,
        [revizie.id, JSON.stringify(diferente.map((d, i) => ({ ordine: i + 1, ...d })))],
      );
    }
    await db.query(`update rezultate set stare = 'verificat', verificat_la = coalesce(verificat_la, now()) where id = $1`, [rezultatId]);
    await db.query(`insert into audit_log (user_id, actiune, tinta, detalii) values (app_uid(), 'revizie.adaugata', $1, $2)`, [
      `rezultate:${rezultatId}`,
      JSON.stringify({ numar: revizie.numar, diferente: diferente.length }),
    ]);
    return { numar: revizie.numar as number, diferente: diferente.length };
  });
}

/**
 * „Marchează verificat”: medicul coordonator a acceptat rezultatul fără modificări. Starea devine `verificat` fără niciun rând
 * de revizie; statisticile îl numără ca revizuit, fără diferențe. O revizie se mai poate adăuga și după aceea.
 */
export async function marcheazaVerificat(utilizator: Utilizator, rezultatId: string): Promise<void> {
  if (!esteUuid(rezultatId)) throw new EroareValidare('Rezultatul nu mai există.');
  await cuUtilizator(utilizator, async (db) => {
    const r = (await db.query('select stare from rezultate where id = $1 and not arhivat for update', [rezultatId])).rows[0];
    if (!r) throw new EroareValidare('Rezultatul nu mai există.');
    if (r.stare === 'ciorna') throw new EroareValidare('Întâi finalizează rezultatul. E încă ciornă.');
    if (r.stare === 'verificat') return;
    await db.query(`update rezultate set stare = 'verificat', verificat_la = now() where id = $1`, [rezultatId]);
    await db.query(`insert into audit_log (user_id, actiune, tinta) values (app_uid(), 'rezultat.verificat', $1)`, [`rezultate:${rezultatId}`]);
  });
}

/**
 * „Fă ca la cazul acesta”: o ciornă nouă cu textul rezultatului deschis, pentru alt pacient, în sesiunea zilei.
 * Se copiază examinarea (modalitate, regiune, contrast, titlu, versiunea de șablon) și textul;
 * nu se copiază nimic despre pacient: datele, diagnosticul de trimitere, măsurătorile, notița, bifele.
 */
export async function pornesteCaLaCaz(utilizator: Utilizator, rezultatId: string, pacient: DatePacient): Promise<string> {
  if (!esteUuid(rezultatId)) throw new EroareValidare('Rezultatul nu mai există.');
  return cuUtilizator(utilizator, async (db) => {
    const sursa = (
      await db.query(
        `select sablon_versiune_id, modalitate, regiune, contrast, titlu, coalesce(text_final, text_ciorna) as text, text_ciorna
         from rezultate where id = $1 and not arhivat`,
        [rezultatId],
      )
    ).rows[0];
    if (!sursa) throw new EroareValidare('Rezultatul nu mai există.');
    // Dacă ciorna de origine avea marcaje automate ({{pacient}}, {{m:…}}), noul rezultat pleacă de la ea, nu de la textul
    // final: acolo marcajele sunt deja înlocuite cu numele și măsurătorile pacientului vechi.
    if (/\{\{[^{}\n]+\}\}/.test(sursa.text_ciorna ?? '')) sursa.text = corpFinal(sursa.text_ciorna);
    const sesiune = (
      await db.query(
        `select sp.id as spital_id, m.id as medic_id from setari_user s
         left join spitale sp on sp.id = s.spital_curent_id and not sp.arhivat
         left join medici_coordonatori m on m.id = s.medic_curent_id and not m.arhivat`,
      )
    ).rows[0];
    if (!sesiune?.spital_id || !sesiune?.medic_id) throw new EroareValidare('Alege întâi sesiunea zilei: spitalul și medicul coordonator.');
    const pacientId = await pacientPentru(db, pacient);
    const { rows } = await db.query(
      `insert into rezultate (user_id, pacient_id, spital_id, medic_coordonator_id, sablon_versiune_id, modalitate, regiune, contrast,
                              titlu, data_examinarii, data_interpretarii, text_ciorna)
       values (app_uid(), $1, $2, $3, $4, $5, $6, $7, $8, ${AZI}, ${AZI}, $9) returning id`,
      [pacientId, sesiune.spital_id, sesiune.medic_id, sursa.sablon_versiune_id, sursa.modalitate, sursa.regiune, sursa.contrast, sursa.titlu, sursa.text],
    );
    return rows[0].id as string;
  });
}
