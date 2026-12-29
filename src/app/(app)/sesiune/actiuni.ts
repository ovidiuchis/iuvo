'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cuMesaj, type StareFormular } from '@/lib/erori';
import { seteazaSesiunea } from '@/lib/sesiune-zilei';
import { cereAprobat } from '@/lib/sesiune';

export async function alegeSesiunea(spitalId: string, medicId: string): Promise<StareFormular> {
  const utilizator = await cereAprobat();
  const stare = await cuMesaj(() => seteazaSesiunea(utilizator, String(spitalId ?? ''), String(medicId ?? '')));
  if (stare.eroare) return stare;
  revalidatePath('/', 'layout');
  redirect('/redactare');
}
