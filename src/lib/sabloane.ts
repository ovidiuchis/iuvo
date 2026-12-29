import { cuUtilizator, type Utilizator } from './db';
import { cereId, cereLungime, EroareValidare, esteDuplicat } from './erori';
import { CONTRASTE, MODALITATI, type Contrast, type Modalitate, type Punct } from './domeniu';

export { CONTRASTE, NUME_CONTRAST, type Contrast, type Punct } from './domeniu';

export type SablonInLista = {
  id: string;
  titlu: string;
  varianta: string;
  modalitate: Modalitate;
  contrast: Contrast;
  etichete: string[];
  arhivat: boolean;
  regiune: string | null;
  versiune: number;
};

export type Sablon = SablonInLista & { text: string; checklist: Punct[] };

export type DateSablon = {
  modalitate: string;
  regiune: string;
  contrast: string;
  titlu: string;
  varianta: string;
  etichete: string[];
  text: string;
  checklist: Punct[];
};


export type FiltreSabloane = { modalitate?: string; regiune?: string; eticheta?: string; cautare?: string; arhivate?: boolean };

const COLOANE_LISTA = `s.id, s.titlu, s.varianta, s.modalitate, s.contrast, s.etichete, s.arhivat, r.nume as regiune,
  coalesce((select max(numar) from sabloane_versiuni v where v.sablon_id = s.id), 0)::int as versiune`;

export async function listeazaSabloane(utilizator: Utilizator, f: FiltreSabloane = {}) {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<SablonInLista>(
      `select ${COLOANE_LISTA}
       from sabloane s left join regiuni r on r.id = s.regiune_id
       where ($1::text is null or s.modalitate = $1)
         and ($2::text is null or r.nume = $2)
         and ($3::text is null or $3 = any (s.etichete))
         and ($4::text is null or position(lower($4) in lower(s.titlu || ' ' || s.varianta)) > 0)
         and ($5 or not s.arhivat)
       order by array_position(array['IRM','CT','US','RX'], s.modalitate), lower(s.titlu), lower(s.varianta)`,
      [f.modalitate || null, f.regiune || null, f.eticheta || null, f.cautare?.trim() || null, !!f.arhivate],
    );
    return rows;
  });
}

/** Ce se poate alege în filtre și în editor: regiunile nearhivate și etichetele folosite. */
export async function optiuniSabloane(utilizator: Utilizator) {
  return cuUtilizator(utilizator, async (db) => {
    const regiuni = await db.query<{ modalitate: Modalitate; nume: string }>(
      `select modalitate, nume from regiuni where not arhivat
       order by array_position(array['IRM','CT','US','RX'], modalitate), lower(nume)`,
    );
    const etichete = await db.query<{ e: string }>('select distinct unnest(etichete) as e from sabloane order by 1');
    return { regiuni: regiuni.rows, etichete: etichete.rows.map((r) => r.e) };
  });
}

export async function citesteSablon(utilizator: Utilizator, id: string): Promise<Sablon | null> {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<Sablon>(
      `select ${COLOANE_LISTA}, v.text_sablon as text, v.checklist
       from sabloane s
       left join regiuni r on r.id = s.regiune_id
       left join lateral (select text_sablon, checklist from sabloane_versiuni
                          where sablon_id = s.id order by numar desc limit 1) v on true
       where s.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  });
}

function valideaza(d: DateSablon) {
  const titlu = d.titlu.trim().replace(/\s+/g, ' ');
  if (!titlu) throw new EroareValidare('Completează titlul examinării.');
  cereLungime(titlu, 300, 'Titlul');
  cereLungime(d.text, 100_000, 'Textul șablonului');
  cereLungime(JSON.stringify(d.checklist) + d.varianta + d.regiune + d.etichete.join(), 20_000, 'Checklistul');
  if (!(MODALITATI as readonly string[]).includes(d.modalitate)) throw new EroareValidare('Alege modalitatea.');
  if (!(CONTRASTE as readonly string[]).includes(d.contrast)) throw new EroareValidare('Alege contrastul.');
  const checklist = d.checklist.map((p) => ({ id: String(p.id).trim(), text: String(p.text).trim() })).filter((p) => p.text);
  if (checklist.some((p) => !p.id) || new Set(checklist.map((p) => p.id)).size !== checklist.length) {
    throw new EroareValidare('Checklistul are puncte fără identificator sau cu identificator repetat.');
  }
  return {
    titlu,
    varianta: d.varianta.trim().replace(/\s+/g, ' '),
    regiune: d.regiune.trim().replace(/\s+/g, ' '),
    etichete: [...new Set(d.etichete.map((e) => e.trim().toLowerCase()).filter(Boolean))].sort(),
    // Formularele trimit terminații Windows; fără normalizare, fiecare salvare ar părea o schimbare de text.
    text: d.text.replace(/\r\n?/g, '\n').replace(/\s+$/, ''),
    checklist,
  };
}

/**
 * Creează (fără id) sau salvează un șablon. O versiune nouă apare doar când se schimbă textul sau checklistul;
 * versiunile existente nu se modifică niciodată, fiindcă rezultatele trimit la ele.
 */
export async function salveazaSablon(utilizator: Utilizator, id: string | null, date: DateSablon) {
  const d = valideaza(date);
  if (id) cereId(id, 'Șablonul nu mai există.');
  try {
    return await cuUtilizator(utilizator, async (db) => {
      // Regiunea se scrie liber în editor: dacă nu există pentru această modalitate, se creează.
      const regiuneId = d.regiune
        ? (
            await db.query(
              `insert into regiuni (user_id, modalitate, nume) values (app_uid(), $1, $2)
               on conflict (user_id, modalitate, nume) do update set arhivat = false returning id`,
              [date.modalitate, d.regiune],
            )
          ).rows[0].id
        : null;
      const meta = [date.modalitate, regiuneId, date.contrast, d.titlu, d.varianta, d.etichete];
      const { rows } = id
        ? await db.query(
            `update sabloane set modalitate = $2, regiune_id = $3, contrast = $4, titlu = $5, varianta = $6, etichete = $7
             where id = $1 returning id`,
            [id, ...meta],
          )
        : await db.query(
            `insert into sabloane (user_id, modalitate, regiune_id, contrast, titlu, varianta, etichete)
             values (app_uid(), $1, $2, $3, $4, $5, $6) returning id`,
            meta,
          );
      if (!rows.length) throw new EroareValidare('Șablonul nu mai există.');
      const sablonId = rows[0].id as string;

      const ultima = (
        await db.query<{ numar: number; text_sablon: string; checklist: Punct[] }>(
          'select numar, text_sablon, checklist from sabloane_versiuni where sablon_id = $1 order by numar desc limit 1',
          [sablonId],
        )
      ).rows[0];
      const aceeasi =
        ultima &&
        ultima.text_sablon === d.text &&
        JSON.stringify(ultima.checklist.map((p) => [p.id, p.text])) === JSON.stringify(d.checklist.map((p) => [p.id, p.text]));
      const versiune = aceeasi ? ultima.numar : (ultima?.numar ?? 0) + 1;
      if (!aceeasi) {
        await db.query(
          `insert into sabloane_versiuni (user_id, sablon_id, numar, text_sablon, checklist)
           values (app_uid(), $1, $2, $3, $4::jsonb)`,
          [sablonId, versiune, d.text, JSON.stringify(d.checklist)],
        );
      }

      return { id: sablonId, versiune, versiuneNoua: !aceeasi };
    });
  } catch (e) {
    if (esteDuplicat(e)) throw new EroareValidare('Există deja un șablon cu acest titlu și această variantă. Schimbă varianta.');
    throw e;
  }
}

export async function arhiveazaSablon(utilizator: Utilizator, id: string, arhivat: boolean) {
  cereId(id, 'Șablonul nu mai există.');
  await cuUtilizator(utilizator, (db) => db.query('update sabloane set arhivat = $2 where id = $1', [id, arhivat]));
}
