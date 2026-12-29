'use server';

import { revalidatePath } from 'next/cache';
import { schimbaStareaContului, schimbaTema, TEME } from '@/lib/conturi';
import { cereAprobat, cereSuperadmin } from '@/lib/sesiune';

export async function alegeTema(formular: FormData) {
  const utilizator = await cereAprobat();
  const tema = TEME.find((t) => t === formular.get('tema'));
  if (!tema) return;
  await schimbaTema(utilizator, tema);
  revalidatePath('/', 'layout');
}

export async function seteazaStareaContului(contId: string, stare: 'aprobat' | 'blocat') {
  const admin = await cereSuperadmin();
  await schimbaStareaContului(admin, contId, stare);
  revalidatePath('/conturi');
}
