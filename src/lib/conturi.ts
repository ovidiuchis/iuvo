import { stergeSesiunile } from './auth';
import { cuUtilizator, type Rol, type Stare, type Utilizator } from './db';
import { cereId, EroareValidare } from './erori';

export const TEME = ['sistem', 'intunecat', 'luminos'] as const;
export type Tema = (typeof TEME)[number];

export type Cont = {
  id: string;
  email: string;
  nume: string;
  rol: Rol;
  stare: Stare;
  creat_la: Date;
  aprobat_la: Date | null;
};

const ETICHETE_DE_PORNIRE = ['Ratat', 'În plus', 'Reformulare', 'Măsurătoare'];

/**
 * Datele de pornire ale unui cont aprobat: rândul din setari_user și cele patru etichete de diferențe.
 * Se creează la primul acces; la următoarele doar întoarce setările.
 */
export async function setariCuDatePornire(utilizator: Utilizator): Promise<{ tema: Tema }> {
  return cuUtilizator(utilizator, async (db) => {
    const nou = await db.query(
      'insert into setari_user (user_id) values (app_uid()) on conflict (user_id) do nothing',
    );
    if (nou.rowCount) {
      await db.query(
        `insert into etichete_diferente (user_id, nume, ordine)
         select app_uid(), nume, ordine from unnest($1::text[]) with ordinality as e (nume, ordine)
         on conflict (user_id, nume) do nothing`,
        [ETICHETE_DE_PORNIRE],
      );
    }
    const { rows } = await db.query<{ tema: Tema }>('select tema from setari_user');
    return rows[0];
  });
}

export async function schimbaTema(utilizator: Utilizator, tema: Tema) {
  await cuUtilizator(utilizator, (db) => db.query('update setari_user set tema = $1', [tema]));
}

// Politica din baza de date îi arată superadminului toate conturile și oricui altcuiva doar pe al lui.
export async function listeazaConturi(admin: Utilizator): Promise<Cont[]> {
  cereSuperadmin(admin);
  return cuUtilizator(admin, async (db) => {
    const { rows } = await db.query<Cont>(
      `select id, email::text as email, nume, rol, stare, creat_la, aprobat_la
       from utilizatori
       order by (stare = 'in_asteptare') desc, creat_la desc`,
    );
    return rows;
  });
}

/** Aprobă sau blochează un cont de medic. Întoarce false dacă nu s-a schimbat nimic. */
export async function schimbaStareaContului(admin: Utilizator, contId: string, stare: 'aprobat' | 'blocat') {
  cereSuperadmin(admin);
  cereId(contId, 'Contul nu mai există.');
  if (stare !== 'aprobat' && stare !== 'blocat') throw new EroareValidare('Stare necunoscută.');
  const schimbat = await cuUtilizator(admin, async (db) => {
    const { rowCount } = await db.query(
      `update utilizatori
       set stare = $2,
           aprobat_de = case when $2 = 'aprobat' then app_uid() else aprobat_de end,
           aprobat_la = case when $2 = 'aprobat' then now() else aprobat_la end
       where id = $1 and rol = 'medic' and stare <> $2`,
      [contId, stare],
    );
    if (!rowCount) return false;
    await db.query('insert into audit_log (user_id, actiune, tinta) values (app_uid(), $1, $2)', [
      stare === 'aprobat' ? 'cont.aprobat' : 'cont.blocat',
      `utilizatori:${contId}`,
    ]);
    return true;
  });
  // Sesiunile unui cont blocat se șterg, ca la o deblocare să nu redevină valabile. Rolul aplicației nu are
  // niciun drept pe tabelul de sesiuni, deci ștergerea o face conexiunea de autentificare (iuvo_auth).
  if (schimbat && stare === 'blocat') await stergeSesiunile(contId);
  return schimbat;
}

// Verificarea din cod dă un mesaj clar; cea care contează e în baza de date (politica și triggerul pe utilizatori).
function cereSuperadmin(utilizator: Utilizator) {
  if (utilizator.rol !== 'superadmin') throw new Error('Doar superadminul administrează conturile.');
}
