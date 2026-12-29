'use server';

import { revalidatePath } from 'next/cache';
import { cuMesaj, EroareValidare, type StareFormular } from '@/lib/erori';
import { arhiveazaInNomenclator, esteTip, salveazaInNomenclator, stergePrescurtare } from '@/lib/nomenclatoare';
import { cereAprobat } from '@/lib/sesiune';

function tipValid(tip: string) {
  if (!esteTip(tip)) throw new EroareValidare('Nomenclator necunoscut.');
  return tip;
}

export async function salveazaRand(tip: string, id: string | null, date: FormData): Promise<StareFormular> {
  const utilizator = await cereAprobat();
  const stare = await cuMesaj(() => salveazaInNomenclator(utilizator, tipValid(tip), id, Object.fromEntries(date)));
  revalidatePath('/nomenclatoare', 'layout');
  return stare;
}

export async function arhiveazaRand(tip: string, id: string, arhivat: boolean): Promise<StareFormular> {
  const utilizator = await cereAprobat();
  const stare = await cuMesaj(() => arhiveazaInNomenclator(utilizator, tipValid(tip), id, arhivat));
  revalidatePath('/nomenclatoare', 'layout');
  return stare;
}

export async function stergeRandPrescurtare(id: string): Promise<StareFormular> {
  const utilizator = await cereAprobat();
  const stare = await cuMesaj(() => stergePrescurtare(utilizator, id));
  revalidatePath('/nomenclatoare', 'layout');
  return stare;
}
