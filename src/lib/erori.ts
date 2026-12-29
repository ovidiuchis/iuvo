/** O eroare cu mesaj de arătat utilizatorului așa cum e (date greșite, nume care există deja). */
export class EroareValidare extends Error {}

export type StareFormular = { eroare?: string; ok?: number };

/** Transformă erorile așteptate în mesaj pentru formular; restul se propagă. */
export async function cuMesaj(lucru: () => Promise<unknown>): Promise<StareFormular> {
  try {
    await lucru();
    return { ok: Date.now() };
  } catch (e) {
    if (e instanceof EroareValidare) return { eroare: e.message };
    throw e;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id venit din browser care nu e uuid e tratat ca un rând care nu există, nu ca o eroare de server. */
export function cereId(id: unknown, mesaj = 'Rândul nu mai există.'): string {
  if (typeof id !== 'string' || !UUID.test(id)) throw new EroareValidare(mesaj);
  return id;
}

/** Limită de lungime pe un text primit din browser. */
export function cereLungime(text: string, maxim: number, eticheta: string): string {
  if (text.length > maxim) throw new EroareValidare(`${eticheta} e prea lung (cel mult ${maxim.toLocaleString('ro-RO')} de caractere).`);
  return text;
}

export const esteDuplicat = (e: unknown) => (e as { code?: string })?.code === '23505';
