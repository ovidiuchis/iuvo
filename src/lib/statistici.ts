import { cuUtilizator, type Utilizator } from './db';
import { MODALITATI, type Modalitate } from './domeniu';

/**
 * Statisticile unui cont (SPEC 3.1). Totul se numără în baza de date, pe rândurile pe care le lasă
 * securitatea la nivel de rând, deci doar pe datele contului. Aici se numără și se grupează; nu se trag concluzii.
 *
 * Reguli de numărare:
 * - intră rezultatele finalizate sau verificate, nearhivate; ciornele nu sunt încă rezultate;
 * - perioada se aplică pe data interpretării (ziua în care a fost scris rezultatul);
 * - „cu diferențe” = ultima revizie a rezultatului are cel puțin o diferență;
 * - „revizuit” = are o revizie sau a fost marcat verificat fără modificări.
 */

export type FiltreStatistici = {
  de?: string | null; // AAAA-LL-ZZ, inclusiv
  pana?: string | null; // AAAA-LL-ZZ, inclusiv
  modalitate?: string | null;
  spitalId?: string | null;
  medicId?: string | null;
};

export type Numere = { rezultate: number; revizuite: number; cuDiferente: number; diferente: number };
export type Grupa = Numere & { cheie: string | null; nume: string | null };
export type Interval = Numere & { inceput: string };
export type PeEticheta = { cheie: string | null; nume: string | null; total: number; adaugat: number; taiat: number; modificat: number };
export type Pas = 'day' | 'month' | 'year';

export type Statistici = {
  total: Numere & { ciorne: number; prima: string | null; ultima: string | null };
  pas: Pas;
  inTimp: Interval[];
  modalitati: Grupa[];
  spitale: Grupa[];
  medici: Grupa[];
  categorii: Grupa[];
  examinari: Grupa[];
  etichete: PeEticheta[];
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CONDITII = `not r.arhivat
    and ($1::date is null or r.data_interpretarii >= $1::date)
    and ($2::date is null or r.data_interpretarii <= $2::date)
    and ($3::text is null or r.modalitate = $3)
    and ($4::uuid is null or r.spital_id = $4::uuid)
    and ($5::uuid is null or r.medic_coordonator_id = $5::uuid)`;

// Rezultatele din filtru, fiecare cu ultima lui revizie și cu numărul ei de diferențe.
const BAZA = `with baza as (
  select r.id, r.modalitate, r.titlu, r.spital_id, r.medic_coordonator_id, r.categorie_patologie_id, r.data_interpretarii,
         u.id as revizie_id,
         (u.id is not null or r.stare = 'verificat') as revizuit,
         coalesce((select count(*) from revizii_diferente x where x.revizie_id = u.id), 0)::int as diferente
  from rezultate r
  left join lateral (select v.id from rezultate_revizii v where v.rezultat_id = r.id order by v.numar desc limit 1) u on true
  where r.stare <> 'ciorna' and ${CONDITII}
)`;

const NUMERE = `count(*)::int as rezultate,
  count(*) filter (where b.revizuit)::int as revizuite,
  count(*) filter (where b.diferente > 0)::int as "cuDiferente",
  coalesce(sum(b.diferente), 0)::int as diferente`;

function ziua(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const PERIOADE = ['luna', '3luni', 'an', '12luni', 'tot'] as const;
export type Perioada = (typeof PERIOADE)[number];

/** Capetele unei perioade predefinite, față de ziua dată. „Tot” nu are capete. */
export function capetePerioada(perioada: Perioada, azi = new Date()): { de: string | null; pana: string | null } {
  const an = azi.getFullYear();
  const luna = azi.getMonth();
  switch (perioada) {
    case 'luna':
      return { de: ziua(new Date(an, luna, 1)), pana: ziua(azi) };
    case '3luni':
      return { de: ziua(new Date(an, luna - 2, 1)), pana: ziua(azi) };
    case 'an':
      return { de: ziua(new Date(an, 0, 1)), pana: ziua(azi) };
    case '12luni':
      return { de: ziua(new Date(an, luna - 11, 1)), pana: ziua(azi) };
    default:
      return { de: null, pana: null };
  }
}

/** Pe zile până la o lună și jumătate, pe luni până la trei ani, apoi pe ani. */
function pasPentru(prima: string | null, ultima: string | null): Pas {
  if (!prima || !ultima) return 'month';
  const zile = (Date.parse(ultima) - Date.parse(prima)) / 86_400_000;
  return zile <= 45 ? 'day' : zile <= 1100 ? 'month' : 'year';
}

export async function calculeazaStatistici(utilizator: Utilizator, f: FiltreStatistici = {}): Promise<Statistici> {
  const p = [
    f.de && DATA.test(f.de) ? f.de : null,
    f.pana && DATA.test(f.pana) ? f.pana : null,
    f.modalitate && (MODALITATI as readonly string[]).includes(f.modalitate) ? (f.modalitate as Modalitate) : null,
    f.spitalId && UUID.test(f.spitalId) ? f.spitalId : null,
    f.medicId && UUID.test(f.medicId) ? f.medicId : null,
  ];

  return cuUtilizator(utilizator, async (db) => {
    const total = (
      await db.query(
        `${BAZA}
         select ${NUMERE}, min(b.data_interpretarii)::text as prima, max(b.data_interpretarii)::text as ultima,
                (select count(*) from rezultate r where r.stare = 'ciorna' and ${CONDITII})::int as ciorne
         from baza b`,
        p,
      )
    ).rows[0];

    // Graficul în timp acoperă perioada cerută; fără capete, de la primul la ultimul rezultat.
    const pas = pasPentru(p[0] ?? total.prima, p[1] ?? total.ultima);
    const inTimp = await db.query<Interval>(
      `${BAZA}
       select date_trunc($6, b.data_interpretarii::timestamp)::date::text as inceput, ${NUMERE}
       from baza b group by 1 order by 1`,
      [...p, pas],
    );

    const grupa = async (cheie: string, nume: string, legatura = '') =>
      (
        await db.query<Grupa>(
          `${BAZA}
           select ${cheie} as cheie, ${nume} as nume, ${NUMERE}
           from baza b ${legatura}
           group by 1, 2 order by rezultate desc, nume nulls last`,
          p,
        )
      ).rows;

    const etichete = await db.query<PeEticheta>(
      `${BAZA}
       select e.id::text as cheie, e.nume, count(*)::int as total,
              count(*) filter (where x.tip = 'adaugat')::int as adaugat,
              count(*) filter (where x.tip = 'taiat')::int as taiat,
              count(*) filter (where x.tip = 'modificat')::int as modificat
       from baza b
       join revizii_diferente x on x.revizie_id = b.revizie_id
       left join etichete_diferente e on e.id = x.eticheta_id
       group by e.id, e.nume, e.ordine
       order by (e.id is null), e.ordine, e.nume`,
      p,
    );

    return {
      total,
      pas,
      inTimp: inTimp.rows,
      modalitati: await grupa('b.modalitate', 'b.modalitate'),
      spitale: await grupa('s.id::text', 's.nume', 'left join spitale s on s.id = b.spital_id'),
      medici: await grupa('m.id::text', 'm.nume', 'left join medici_coordonatori m on m.id = b.medic_coordonator_id'),
      categorii: await grupa('c.id::text', 'c.nume', 'left join categorii_patologie c on c.id = b.categorie_patologie_id'),
      examinari: await grupa('b.titlu', 'b.titlu'),
      etichete: etichete.rows,
    };
  });
}

/** Ce se poate alege în filtrele paginii: toate spitalele și toți medicii contului, și cei arhivați, fiindcă istoricul îi conține. */
export async function optiuniStatistici(utilizator: Utilizator) {
  return cuUtilizator(utilizator, async (db) => ({
    spitale: (await db.query<{ id: string; nume: string }>('select id, nume from spitale order by lower(nume)')).rows,
    medici: (await db.query<{ id: string; nume: string }>('select id, nume from medici_coordonatori order by lower(nume)')).rows,
  }));
}
