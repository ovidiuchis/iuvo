'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { EroareValidare } from '@/lib/erori';
import { listeazaMasuratori, salveazaMasuratoare, stergeMasuratoare, type RandMasuratoare } from '@/lib/masuratori';
import { cautaPacienti, type DatePacient, type PacientGasit } from '@/lib/pacienti';
import { finalizeazaRezultat, numaraFolosirea, pornesteRezultat, salveazaCiorna, stergeCiorna, type DateCiorna } from '@/lib/rezultate';
import { cereAprobat, utilizatorCurent } from '@/lib/sesiune';
import { textDeCopiat } from '@/lib/text-rezultat';

type CuEroare<T> = ({ eroare?: undefined } & T) | { eroare: string };

async function cuEroare<T extends object>(lucru: () => Promise<T>): Promise<CuEroare<T>> {
  try {
    return await lucru();
  } catch (e) {
    if (e instanceof EroareValidare) return { eroare: e.message };
    throw e;
  }
}

const pacientCurat = (p: DatePacient): DatePacient => ({ id: p?.id ? String(p.id) : null, nume: String(p?.nume ?? ''), an: p?.an == null || (p.an as unknown) === '' ? null : Number(p.an) });

const ciornaCurata = (d: DateCiorna): DateCiorna => ({
  text: String(d?.text ?? ''),
  checklist_stare: d?.checklist_stare && typeof d.checklist_stare === 'object' ? d.checklist_stare : {},
  data_examinarii: String(d?.data_examinarii ?? ''),
  data_interpretarii: String(d?.data_interpretarii ?? ''),
  diagnostic_trimitere: String(d?.diagnostic_trimitere ?? ''),
  categorie_patologie_id: d?.categorie_patologie_id ? String(d.categorie_patologie_id) : null,
  pacient: pacientCurat(d?.pacient),
});

export async function cautaPacientii(fragment: string): Promise<PacientGasit[]> {
  const utilizator = await cereAprobat();
  return cautaPacienti(utilizator, String(fragment ?? ''));
}

export async function pornesteRezultatul(sablonId: string, pacient: DatePacient): Promise<{ eroare: string }> {
  const utilizator = await cereAprobat();
  const r = await cuEroare(async () => ({ id: await pornesteRezultat(utilizator, String(sablonId ?? ''), pacientCurat(pacient)) }));
  if (r.eroare !== undefined) return { eroare: r.eroare };
  revalidatePath('/', 'layout');
  redirect(`/redactare/${r.id}`);
}

export async function salveazaCiornaAici(id: string, date: DateCiorna) {
  // Sesiune expirată în timpul scrisului: editorul rămâne pe ecran, cu textul păstrat local, în loc să fie
  // trimis la autentificare în mijlocul unei fraze.
  if (!(await utilizatorCurent())) {
    return { eroare: 'Sesiunea a expirat. Textul e păstrat pe acest calculator: autentifică-te din nou într-o filă nouă și se salvează singur.' } as const;
  }
  const utilizator = await cereAprobat();
  return cuEroare(async () => {
    const r = await salveazaCiorna(utilizator, String(id), ciornaCurata(date));
    return { la: r.la.toISOString(), pacient_id: r.pacient_id };
  });
}

/** Salvează ce e pe ecran, fixează textul final și întoarce exact ce trebuie să fie în clipboard. */
export async function finalizeaza(id: string, date: DateCiorna) {
  const utilizator = await cereAprobat();
  const r = await cuEroare(async () => {
    await salveazaCiorna(utilizator, String(id), ciornaCurata(date));
    const f = await finalizeazaRezultat(utilizator, String(id));
    return { text: textDeCopiat(f.titlu, f.text_final) };
  });
  if (r.eroare === undefined) revalidatePath('/', 'layout');
  return r;
}

/** Șterge ciorna și întoarce la pornire. După finalizare, ștergerea nu mai e posibilă. */
export async function stergeCiornaAici(id: string): Promise<{ eroare: string }> {
  const utilizator = await cereAprobat();
  const r = await cuEroare(async () => {
    await stergeCiorna(utilizator, String(id));
    return {};
  });
  if (r.eroare !== undefined) return { eroare: r.eroare };
  revalidatePath('/', 'layout');
  redirect('/redactare');
}

export async function salveazaMasuratoareaAici(rezultatId: string, eticheta: string, valoare: string): Promise<CuEroare<{ randuri: RandMasuratoare[] }>> {
  const utilizator = await cereAprobat();
  return cuEroare(async () => {
    await salveazaMasuratoare(utilizator, String(rezultatId), String(eticheta ?? ''), String(valoare ?? ''));
    return { randuri: await listeazaMasuratori(utilizator, String(rezultatId)) };
  });
}

export async function stergeMasuratoareaAici(rezultatId: string, id: string): Promise<{ randuri: RandMasuratoare[] }> {
  const utilizator = await cereAprobat();
  await stergeMasuratoare(utilizator, String(id));
  return { randuri: await listeazaMasuratori(utilizator, String(rezultatId)) };
}

export async function amFolositFragmentul(id: string) {
  const utilizator = await cereAprobat();
  await numaraFolosirea(utilizator, String(id));
}
