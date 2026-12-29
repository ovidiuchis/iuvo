import { cuUtilizator, type Utilizator } from './db';
import { cereLungime, EroareValidare } from './erori';
import { noteaza } from './jurnal';
import { dataRo, type Contrast, type Modalitate, type Punct } from './domeniu';
import { pacientPentru, type DatePacient } from './pacienti';
import { AZI } from './sesiune-zilei';
import { concluzie, fraze, mesajLipsa, scrieDimensiuni, textDePornire, textFinalDin } from './text-rezultat';

export type StareRezultat = 'ciorna' | 'finalizat' | 'verificat';

export type Rezultat = {
  id: string;
  stare: StareRezultat;
  pacient_id: string;
  pacient: string;
  an_nastere: number | null;
  spital: string | null;
  medic: string | null;
  modalitate: Modalitate;
  regiune: string | null;
  contrast: Contrast | null;
  titlu: string;
  varianta: string | null;
  data_examinarii: string;
  data_interpretarii: string;
  numar_in_zi: number;
  diagnostic_trimitere: string | null;
  text_ciorna: string;
  text_final: string | null;
  checklist: Punct[];
  checklist_stare: Record<string, boolean>;
  categorie_patologie_id: string | null;
  actualizat_la: Date;
  finalizat_la: Date | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
export const esteUuid = (s: unknown): s is string => typeof s === 'string' && UUID.test(s);

function dataValida(valoare: unknown, eticheta: string): string {
  const s = String(valoare ?? '');
  if (!DATA.test(s) || Number.isNaN(Date.parse(s))) throw new EroareValidare(`Completează ${eticheta}.`);
  return s;
}

/**
 * Pornește o ciornă dintr-un șablon, pentru un pacient, în sesiunea zilei.
 * Rezultatul se leagă de versiunea curentă a șablonului și își copiază tot ce îi trebuie din ea,
 * deci modificările ulterioare ale șablonului nu îl ating.
 */
export async function pornesteRezultat(utilizator: Utilizator, sablonId: string, pacient: DatePacient): Promise<string> {
  if (!esteUuid(sablonId)) throw new EroareValidare('Alege un șablon.');
  return cuUtilizator(utilizator, async (db) => {
    const sablon = (
      await db.query(
        `select s.modalitate, s.contrast, s.titlu, r.nume as regiune, v.id as versiune_id, v.text_sablon
         from sabloane s
         left join regiuni r on r.id = s.regiune_id
         join lateral (select id, text_sablon from sabloane_versiuni where sablon_id = s.id order by numar desc limit 1) v on true
         where s.id = $1 and not s.arhivat`,
        [sablonId],
      )
    ).rows[0];
    if (!sablon) throw new EroareValidare('Șablonul nu mai există sau e arhivat.');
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
      [pacientId, sesiune.spital_id, sesiune.medic_id, sablon.versiune_id, sablon.modalitate, sablon.regiune, sablon.contrast, sablon.titlu, textDePornire(sablon.text_sablon)],
    );
    return rows[0].id as string;
  });
}

/** Un rezultat al contului, cu tot ce arată ecranul de redactare. Al altui cont arată ca unul inexistent. */
export async function citesteRezultat(utilizator: Utilizator, id: string): Promise<Rezultat | null> {
  if (!esteUuid(id)) return null;
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<Rezultat>(
      `select r.id, r.stare, r.pacient_id, p.nume as pacient, p.an_nastere, sp.nume as spital, m.nume as medic,
              r.modalitate, r.regiune, r.contrast, r.titlu, s.varianta,
              r.data_examinarii::text as data_examinarii, r.data_interpretarii::text as data_interpretarii, r.numar_in_zi::int as numar_in_zi,
              r.diagnostic_trimitere, r.text_ciorna, r.text_final, coalesce(v.checklist, '[]'::jsonb) as checklist, r.checklist_stare,
              r.categorie_patologie_id, r.actualizat_la, r.finalizat_la
       from rezultate_cu_numar r
       join pacienti p on p.id = r.pacient_id
       left join spitale sp on sp.id = r.spital_id
       left join medici_coordonatori m on m.id = r.medic_coordonator_id
       left join sabloane_versiuni v on v.id = r.sablon_versiune_id
       left join sabloane s on s.id = v.sablon_id
       where r.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  });
}

export type DateCiorna = {
  text: string;
  checklist_stare: Record<string, boolean>;
  data_examinarii: string;
  data_interpretarii: string;
  diagnostic_trimitere: string;
  categorie_patologie_id: string | null;
  pacient: DatePacient;
};

/** Salvează ciorna. Un rezultat finalizat nu se mai atinge pe aici. Întoarce momentul salvării și pacientul rămas legat. */
export async function salveazaCiorna(utilizator: Utilizator, id: string, d: DateCiorna): Promise<{ la: Date; pacient_id: string }> {
  if (!esteUuid(id)) throw new EroareValidare('Rezultatul nu există.');
  const examinare = dataValida(d.data_examinarii, 'data examinării');
  const interpretare = dataValida(d.data_interpretarii, 'data interpretării');
  const bife = Object.fromEntries(Object.entries(d.checklist_stare ?? {}).filter(([, v]) => v === true));
  if (d.categorie_patologie_id && !esteUuid(d.categorie_patologie_id)) throw new EroareValidare('Categoria aleasă nu există.');
  cereLungime(d.text, 200_000, 'Textul rezultatului');
  cereLungime(d.diagnostic_trimitere, 2000, 'Diagnosticul de trimitere');
  return cuUtilizator(utilizator, async (db) => {
    const pacientId = await pacientPentru(db, d.pacient);
    const { rows } = await db.query(
      `update rezultate set text_ciorna = $2, checklist_stare = $3::jsonb, data_examinarii = $4, data_interpretarii = $5,
              diagnostic_trimitere = nullif($6, ''), categorie_patologie_id = $7, pacient_id = $8
       where id = $1 and stare = 'ciorna' returning actualizat_la, pacient_id`,
      [id, d.text.replace(/\r\n?/g, '\n'), JSON.stringify(bife), examinare, interpretare, d.diagnostic_trimitere.trim(), d.categorie_patologie_id || null, pacientId],
    );
    if (!rows.length) throw new EroareValidare('Rezultatul nu mai e ciornă, deci nu se mai poate modifica.');
    return { la: rows[0].actualizat_la as Date, pacient_id: rows[0].pacient_id as string };
  });
}

/**
 * Finalizează: fixează `text_final` din ciorna salvată și trece starea în „finalizat”.
 * A doua oară nu mai face nimic; baza de date refuză oricum schimbarea textului final.
 */
export async function finalizeazaRezultat(utilizator: Utilizator, id: string): Promise<{ titlu: string; text_final: string }> {
  if (!esteUuid(id)) throw new EroareValidare('Rezultatul nu există.');
  return cuUtilizator(utilizator, async (db) => {
    const ciorna = (
      await db.query(
        `select r.text_ciorna, r.data_examinarii::text as dataex, r.data_interpretarii::text as datain, r.diagnostic_trimitere, p.nume as pacient
         from rezultate r join pacienti p on p.id = r.pacient_id where r.id = $1 and r.stare = 'ciorna' for update of r`,
        [id],
      )
    ).rows[0];
    if (!ciorna) throw new EroareValidare('Rezultatul e deja finalizat.');
    // Marcajele automate și măsurătorile se completează acum, din datele rezultatului așa cum sunt în acest moment.
    const masuratori = await db.query('select eticheta, d1::float8 as d1, d2::float8 as d2, d3::float8 as d3 from masuratori where rezultat_id = $1', [id]);
    const { text, lipsa } = textFinalDin(ciorna.text_ciorna, {
      eu: utilizator.nume,
      pacient: ciorna.pacient,
      dataex: dataRo(ciorna.dataex),
      datain: dataRo(ciorna.datain),
      diagnostic: ciorna.diagnostic_trimitere ?? '',
      masuratori: Object.fromEntries(masuratori.rows.map((m) => [String(m.eticheta).toLowerCase(), scrieDimensiuni(m)])),
    });
    if (lipsa.length) throw new EroareValidare(mesajLipsa(lipsa));
    if (!text) throw new EroareValidare('Rezultatul nu are text. Scrie-l înainte să-l finalizezi.');
    const { rows } = await db.query(
      `update rezultate set text_final = $2, stare = 'finalizat', finalizat_la = now() where id = $1 and stare = 'ciorna' returning titlu, text_final`,
      [id, text],
    );
    await noteaza(db, 'rezultat.finalizat', id);
    return rows[0];
  });
}

/**
 * Șterge o ciornă, cu măsurătorile ei. E singura ștergere din rezultate: după finalizare nu mai e posibilă,
 * iar baza de date o refuză oricum (politica `doar_ciornele_se_sterg`). Pacientul rămâne.
 */
export async function stergeCiorna(utilizator: Utilizator, id: string) {
  if (!esteUuid(id)) throw new EroareValidare('Rezultatul nu există.');
  await cuUtilizator(utilizator, async (db) => {
    const ciorna = (await db.query(`select id from rezultate where id = $1 and stare = 'ciorna' for update`, [id])).rows[0];
    if (!ciorna) throw new EroareValidare('Doar o ciornă se poate șterge. Un rezultat finalizat rămâne în lista de rezultate.');
    await db.query('delete from masuratori where rezultat_id = $1', [id]);
    await db.query(`delete from rezultate where id = $1 and stare = 'ciorna'`, [id]);
    await noteaza(db, 'ciorna.stearsa', id);
  });
}

export type CiornaDeschisa = { id: string; pacient: string; titlu: string; data_interpretarii: string; actualizat_la: Date };

export async function ciorneDeschise(utilizator: Utilizator): Promise<CiornaDeschisa[]> {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<CiornaDeschisa>(
      `select r.id, p.nume as pacient, r.titlu, r.data_interpretarii::text as data_interpretarii, r.actualizat_la
       from rezultate r join pacienti p on p.id = r.pacient_id
       where r.stare = 'ciorna' and not r.arhivat order by r.actualizat_la desc limit 20`,
    );
    return rows;
  });
}

/** Când a fost folosit ultima oară fiecare șablon, ca cele recente să apară primele la pornire. */
export async function folosiriSabloane(utilizator: Utilizator): Promise<Record<string, string>> {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<{ sablon_id: string; ultima: string }>(
      `select v.sablon_id, max(r.creat_la)::text as ultima from rezultate r join sabloane_versiuni v on v.id = r.sablon_versiune_id group by 1`,
    );
    return Object.fromEntries(rows.map((r) => [r.sablon_id, r.ultima]));
  });
}

export type ExaminareAnterioara = { id: string; data_examinarii: string; titlu: string; medic: string | null; spital: string | null; concluzie: string; text: string };

/** Ultima examinare încheiată a aceluiași pacient, alta decât cea deschisă. Merge și pe rezultate importate, fără șablon. */
export async function examinareaAnterioara(utilizator: Utilizator, rezultatId: string): Promise<ExaminareAnterioara | null> {
  if (!esteUuid(rezultatId)) return null;
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query(
      `select a.id, a.data_examinarii::text as data_examinarii, a.titlu, m.nume as medic, sp.nume as spital, a.text_final as text
       from rezultate r
       join rezultate a on a.pacient_id = r.pacient_id and a.id <> r.id and a.stare <> 'ciorna' and not a.arhivat
       left join medici_coordonatori m on m.id = a.medic_coordonator_id
       left join spitale sp on sp.id = a.spital_id
       where r.id = $1
       order by a.data_examinarii desc, a.creat_la desc limit 1`,
      [rezultatId],
    );
    const a = rows[0];
    return a ? { ...a, concluzie: concluzie(a.text) } : null;
  });
}

export type Fraza = { text: string; folosiri: number };

/**
 * Frazele medicului pentru completare: fragmentele lui și frazele care se repetă în rezultatele lui finalizate.
 * Nimic de aici nu e propus de aplicație; e doar ce a scris el însuși.
 */
export async function frazeleMele(utilizator: Utilizator): Promise<Fraza[]> {
  return cuUtilizator(utilizator, async (db) => {
    const numarate = new Map<string, Fraza>();
    const adauga = (text: string, n: number) => {
      const cheie = text.toLowerCase();
      const f = numarate.get(cheie);
      if (f) f.folosiri += n;
      else numarate.set(cheie, { text, folosiri: n });
    };
    const texte = await db.query<{ text_final: string }>(
      `select text_final from rezultate where text_final is not null and not arhivat order by data_interpretarii desc limit 400`,
    );
    for (const r of texte.rows) for (const f of new Set(fraze(r.text_final))) adauga(f, 1);
    // Din rezultate rămân doar frazele repetate: una scrisă o singură dată ține de un caz, nu de felul de a scrie.
    for (const [cheie, f] of numarate) if (f.folosiri < 2) numarate.delete(cheie);
    const fragmente = await db.query<{ text: string; folosiri: number }>(`select text, folosiri from fragmente where not arhivat and tip = 'fraza'`);
    for (const f of fragmente.rows) adauga(f.text.trim(), f.folosiri + 2);
    return [...numarate.values()].sort((a, b) => b.folosiri - a.folosiri).slice(0, 600);
  });
}

export type Fragment = { id: string; tip: 'fraza' | 'recomandare'; text: string };

export async function fragmenteDeInserat(utilizator: Utilizator): Promise<Fragment[]> {
  return cuUtilizator(utilizator, async (db) => (await db.query<Fragment>('select id, tip, text from fragmente where not arhivat order by folosiri desc, lower(text)')).rows);
}

/** Numără o folosire, ca fragmentele folosite des să urce în listă. */
export async function numaraFolosirea(utilizator: Utilizator, fragmentId: string) {
  if (!esteUuid(fragmentId)) return;
  await cuUtilizator(utilizator, (db) => db.query('update fragmente set folosiri = folosiri + 1 where id = $1', [fragmentId]));
}
