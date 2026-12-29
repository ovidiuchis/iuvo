import { FONTURI, MARIMI, SETARI_COPIERE_IMPLICITE, SPATIERI, type FontCopiere, type SetariCopiere, type Spatiere } from './copiere';
import { cuUtilizator, type Utilizator } from './db';
import { EroareValidare } from './erori';

/** Setările de copiere ale contului; cele implicite dacă nu a ales încă nimic. */
export async function citesteSetarileDeCopiere(utilizator: Utilizator): Promise<SetariCopiere> {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<SetariCopiere>(
      `select copiere_font as font, copiere_marime::int as marime, copiere_titlu_ingrosat as titlu_ingrosat, copiere_spatiere as spatiere
       from setari_user`,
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
  if (typeof d.titlu_ingrosat !== 'boolean') throw new EroareValidare('Alege dacă titlul e îngroșat.');
  const s: SetariCopiere = { font: d.font as FontCopiere, marime, titlu_ingrosat: d.titlu_ingrosat, spatiere: d.spatiere as Spatiere };
  await cuUtilizator(utilizator, (db) =>
    db.query(
      `insert into setari_user (user_id, copiere_font, copiere_marime, copiere_titlu_ingrosat, copiere_spatiere)
       values (app_uid(), $1, $2, $3, $4)
       on conflict (user_id) do update set copiere_font = excluded.copiere_font, copiere_marime = excluded.copiere_marime,
         copiere_titlu_ingrosat = excluded.copiere_titlu_ingrosat, copiere_spatiere = excluded.copiere_spatiere`,
      [s.font, s.marime, s.titlu_ingrosat, s.spatiere],
    ),
  );
  return s;
}
