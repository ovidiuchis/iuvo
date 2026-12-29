import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { utilizatorDinAntete } from './auth';
import { setariCuDatePornire } from './conturi';

// Verificările de acces se fac în fiecare pagină și în fiecare acțiune de server, nu doar în layout:
// un layout nu se reexecută la fiecare navigare și nu acoperă acțiunile.

export const utilizatorCurent = cache(async () => utilizatorDinAntete(await headers()));

/** Pentru orice pagină sau acțiune din aplicație: cere sesiune și cont aprobat. */
export async function cereAprobat() {
  const utilizator = await utilizatorCurent();
  if (!utilizator) redirect('/autentificare');
  if (utilizator.stare !== 'aprobat') redirect('/in-asteptare');
  return utilizator;
}

export async function cereSuperadmin() {
  const utilizator = await cereAprobat();
  if (utilizator.rol !== 'superadmin') notFound();
  return utilizator;
}

/** Setările contului; la primul acces al unui cont aprobat creează și datele de pornire. */
export const setariCurente = cache(async () => {
  const utilizator = await utilizatorCurent();
  if (utilizator?.stare !== 'aprobat') return null;
  return setariCuDatePornire(utilizator);
});
