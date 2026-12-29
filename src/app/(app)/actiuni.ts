'use server';

import { revalidatePath } from 'next/cache';
import { schimbaStareaContului, schimbaTema } from '@/lib/conturi';
import { cereAprobat, cereSuperadmin, setariCurente } from '@/lib/sesiune';

export async function comutaTema() {
  const utilizator = await cereAprobat();
  const actuala = (await setariCurente())?.tema ?? 'intunecat';
  await schimbaTema(utilizator, actuala === 'intunecat' ? 'luminos' : 'intunecat');
  revalidatePath('/', 'layout');
}

export async function seteazaStareaContului(contId: string, stare: 'aprobat' | 'blocat') {
  const admin = await cereSuperadmin();
  await schimbaStareaContului(admin, contId, stare);
  revalidatePath('/conturi');
}
