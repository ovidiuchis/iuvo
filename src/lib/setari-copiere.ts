import {
  FONTURI, MARIMI, SABLON_COPIERE_CU_TITLU_INGROSAT, SABLON_COPIERE_IMPLICIT, SETARI_COPIERE_IMPLICITE, SPATIERI,
  mesajSablonGresit, sablonCurat, type FontCopiere, type SetariCopiere, type Spatiere,
} from './copiere';
import { cuUtilizator, type Utilizator } from './db';
import { EroareValidare } from './erori';

/**
 * Setările de copiere ale contului; cele implicite dacă nu a ales încă nimic.
 * Șablonul de export nescris (NULL) e cel implicit. Un cont care avea font ales și „Titlul examinării îngroșat”
 * dinainte să existe șablonul îl primește cu **{{sablon}}**, ca să copieze ca până atunci.
 */
export async function citesteSetarileDeCopiere(utilizator: Utilizator): Promise<SetariCopiere> {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<SetariCopiere>(
      `select copiere_font as font, copiere_marime::int as marime, copiere_spatiere as spatiere,
              coalesce(copiere_sablon, case when copiere_titlu_ingrosat and copiere_font <> 'simplu' then $1::text else $2::text end) as sablon
       from setari_user`,
      [SABLON_COPIERE_CU_TITLU_INGROSAT, SABLON_COPIERE_IMPLICIT],
    );
    return rows[0] ?? SETARI_COPIERE_IMPLICITE;
  });
}

/** Validează și salvează. Baza de date are aceleași limite, ca regula să nu depindă de acest cod. */
export async function salveazaSetarileDeCopiere(utilizator: Utilizator, d: Record<string, unknown>): Promise<SetariCopiere> {
  if (!(FONTURI as readonly unknown[]).includes(d?.font)) throw new EroareValidare('Alege un font din listă.');
  const marime = Number(d.marime);
  if (!(MARIMI as readonly number[]).includes(marime)) throw new EroareValidare('Alege o mărime între 9 și 14.');
  if (!(SPATIERI as readonly unknown[]).includes(d.spatiere)) throw new EroareValidare('Alege spațierea dintre rânduri.');
  if (typeof d.sablon !== 'string') throw new EroareValidare('Scrie șablonul de export.');
  const sablon = sablonCurat(d.sablon);
  const gresit = mesajSablonGresit(sablon);
  if (gresit) throw new EroareValidare(gresit);
  const s: SetariCopiere = { font: d.font as FontCopiere, marime, spatiere: d.spatiere as Spatiere, sablon };
  // Șablonul implicit se ține ca NULL. Bifa veche a titlului îngroșat se stinge: de acum hotărăște șablonul.
  await cuUtilizator(utilizator, (db) =>
    db.query(
      `insert into setari_user (user_id, copiere_font, copiere_marime, copiere_spatiere, copiere_sablon, copiere_titlu_ingrosat)
       values (app_uid(), $1, $2, $3, $4, false)
       on conflict (user_id) do update set copiere_font = excluded.copiere_font, copiere_marime = excluded.copiere_marime,
         copiere_spatiere = excluded.copiere_spatiere, copiere_sablon = excluded.copiere_sablon, copiere_titlu_ingrosat = false`,
      [s.font, s.marime, s.spatiere, sablon === SABLON_COPIERE_IMPLICIT ? null : sablon],
    ),
  );
  return s;
}
