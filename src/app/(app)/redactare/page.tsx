import { redirect } from 'next/navigation';
import { PornireRezultat } from '@/components/PornireRezultat';
import { ciorneDeschise, folosiriSabloane } from '@/lib/rezultate';
import { listeazaSabloane } from '@/lib/sabloane';
import { citesteSesiunea } from '@/lib/sesiune-zilei';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Redactare · iuvo' };

export default async function Redactare() {
  const utilizator = await cereAprobat();
  const sesiune = await citesteSesiunea(utilizator);
  // Fără sesiunea zilei, rezultatul n-ar ști pentru ce spital și ce medic e scris.
  if (!sesiune.spital || !sesiune.medic) redirect('/sesiune');
  const [sabloane, folosiri, ciorne] = await Promise.all([listeazaSabloane(utilizator), folosiriSabloane(utilizator), ciorneDeschise(utilizator)]);
  // Cele folosite recent vin primele; restul rămân în ordinea listei de șabloane.
  const dePornire = sabloane
    .map((s, i) => ({ ...s, ultima: folosiri[s.id] ?? null, i }))
    .sort((a, b) => (b.ultima ?? '').localeCompare(a.ultima ?? '') || a.i - b.i)
    .map(({ i: _, ...s }) => s);
  return <PornireRezultat sabloane={dePornire} ciorne={ciorne} />;
}
