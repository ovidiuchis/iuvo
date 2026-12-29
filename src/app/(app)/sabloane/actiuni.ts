'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { EroareValidare, type StareFormular } from '@/lib/erori';
import { arhiveazaSablon, salveazaSablon, type Punct } from '@/lib/sabloane';
import { cereAprobat } from '@/lib/sesiune';

function citesteChecklist(brut: FormDataEntryValue | null): Punct[] {
  try {
    const lista = JSON.parse(String(brut ?? '[]'));
    if (Array.isArray(lista)) return lista.map((p) => ({ id: String(p?.id ?? ''), text: String(p?.text ?? '') }));
  } catch {
    // tratat mai jos
  }
  throw new EroareValidare('Checklistul nu a putut fi citit. Reîncarcă pagina și încearcă din nou.');
}

export type StareSablon = StareFormular & { versiune?: number; versiuneNoua?: boolean };

export async function salveazaSablonul(id: string | null, date: FormData): Promise<StareSablon> {
  const utilizator = await cereAprobat();
  let rezultat;
  try {
    rezultat = await salveazaSablon(utilizator, id, {
      modalitate: String(date.get('modalitate') ?? ''),
      regiune: String(date.get('regiune') ?? ''),
      contrast: String(date.get('contrast') ?? ''),
      titlu: String(date.get('titlu') ?? ''),
      varianta: String(date.get('varianta') ?? ''),
      etichete: String(date.get('etichete') ?? '').split(','),
      text: String(date.get('text') ?? ''),
      checklist: citesteChecklist(date.get('checklist')),
    });
  } catch (e) {
    if (e instanceof EroareValidare) return { eroare: e.message };
    throw e;
  }
  revalidatePath('/sabloane', 'layout');
  if (!id) redirect(`/sabloane/${rezultat.id}`);
  return { ok: Date.now(), versiune: rezultat.versiune, versiuneNoua: rezultat.versiuneNoua };
}

export async function arhiveazaSablonul(id: string, arhivat: boolean) {
  const utilizator = await cereAprobat();
  await arhiveazaSablon(utilizator, id, arhivat);
  revalidatePath('/sabloane', 'layout');
  if (arhivat) redirect('/sabloane');
}
