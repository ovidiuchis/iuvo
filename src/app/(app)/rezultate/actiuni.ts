'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { EroareValidare } from '@/lib/erori';
import { adaugaRevizie, listeazaRezultate, marcheazaVerificat, pornesteCaLaCaz, type FiltreRezultate } from '@/lib/lista-rezultate';
import { noteazaAcces } from '@/lib/jurnal';
import type { DatePacient } from '@/lib/pacienti';
import { cereAprobat } from '@/lib/sesiune';

const text = (v: unknown) => (typeof v === 'string' ? v : undefined);

/** Fișa anunță că textul rezultatului a fost copiat în clipboard; se scrie doar în jurnal. */
export async function amCopiatRezultatul(rezultatId: string) {
  await noteazaAcces(await cereAprobat(), 'rezultat.copiat', rezultatId);
}

/** O pagină din lista de rezultate pentru filtrele date; o cheamă lista la fiecare schimbare de filtru și la încărcarea în trepte. */
export async function cautaInRezultate(f: FiltreRezultate, deLa = 0) {
  const utilizator = await cereAprobat();
  return listeazaRezultate(
    utilizator,
    { q: text(f?.q), de_la: text(f?.de_la), pana_la: text(f?.pana_la), modalitate: text(f?.modalitate), spital: text(f?.spital), medic: text(f?.medic), stare: text(f?.stare), categorie: text(f?.categorie), revizie: text(f?.revizie) },
    Number(deLa) || 0,
  );
}

/** „Fă ca la cazul acesta”: pornește o ciornă cu textul rezultatului dat și o deschide în redactare. */
export async function faCaLaCaz(rezultatId: string, pacient: DatePacient): Promise<{ eroare: string }> {
  const utilizator = await cereAprobat();
  let id: string;
  try {
    id = await pornesteCaLaCaz(utilizator, String(rezultatId ?? ''), {
      id: pacient?.id ? String(pacient.id) : null,
      nume: String(pacient?.nume ?? ''),
      an: pacient?.an == null || (pacient.an as unknown) === '' ? null : Number(pacient.an),
    });
  } catch (e) {
    if (e instanceof EroareValidare) return { eroare: e.message };
    throw e;
  }
  revalidatePath('/', 'layout');
  redirect(`/redactare/${id}`);
}

/** Salvează textul revizuit de medicul coordonator ca revizie a rezultatului; fișa se reîncarcă și o arată. */
export async function salveazaRevizia(rezultatId: string, textLipit: string): Promise<{ eroare: string } | { numar: number; diferente: number }> {
  const utilizator = await cereAprobat();
  let revizie: { numar: number; diferente: number };
  try {
    revizie = await adaugaRevizie(utilizator, typeof rezultatId === 'string' ? rezultatId : '', typeof textLipit === 'string' ? textLipit : '');
  } catch (e) {
    if (e instanceof EroareValidare) return { eroare: e.message };
    throw e;
  }
  revalidatePath('/', 'layout');
  return revizie;
}

/** „Marchează verificat”: rezultatul a fost acceptat de medicul coordonator fără modificări, deci fără revizie. */
export async function marcheazaVerificatAici(rezultatId: string): Promise<{ eroare?: string }> {
  const utilizator = await cereAprobat();
  try {
    await marcheazaVerificat(utilizator, typeof rezultatId === 'string' ? rezultatId : '');
  } catch (e) {
    if (e instanceof EroareValidare) return { eroare: e.message };
    throw e;
  }
  revalidatePath('/', 'layout');
  return {};
}
