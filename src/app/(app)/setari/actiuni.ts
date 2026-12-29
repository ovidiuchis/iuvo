'use server';

import { cuMesaj, type StareFormular } from '@/lib/erori';
import { cereAprobat } from '@/lib/sesiune';
import { salveazaSetarileDeCopiere } from '@/lib/setari-copiere';

export async function salveazaCopierea(setari: Record<string, unknown>): Promise<StareFormular> {
  const utilizator = await cereAprobat();
  return cuMesaj(() => salveazaSetarileDeCopiere(utilizator, setari));
}
