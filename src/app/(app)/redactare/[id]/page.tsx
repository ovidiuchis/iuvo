import { notFound, redirect } from 'next/navigation';
import { EditorRezultat } from '@/components/EditorRezultat';
import { listeazaMasuratori } from '@/lib/masuratori';
import { listeazaNomenclator } from '@/lib/nomenclatoare';
import { citesteRezultat, examinareaAnterioara, fragmenteDeInserat, frazeleMele } from '@/lib/rezultate';
import { cereAprobat } from '@/lib/sesiune';
import { citesteSetarileDeCopiere } from '@/lib/setari-copiere';

export const metadata = { title: 'Redactare · iuvo' };

export default async function PaginaRezultat({ params }: { params: Promise<{ id: string }> }) {
  const utilizator = await cereAprobat();
  const { id } = await params;
  // Un rezultat al altui cont arată exact ca unul inexistent: baza de date nu îl întoarce.
  const rezultat = await citesteRezultat(utilizator, id);
  if (!rezultat) notFound();
  // Un rezultat încheiat are un singur ecran, cel din Rezultate; aici se lucrează doar pe ciorne.
  if (rezultat.stare !== 'ciorna') redirect(`/rezultate/${rezultat.id}`);
  const [fraze, fragmente, categorii, masuratori, anterioara, copiere] = await Promise.all([
    frazeleMele(utilizator),
    fragmenteDeInserat(utilizator),
    listeazaNomenclator(utilizator, 'categorii'),
    listeazaMasuratori(utilizator, id),
    examinareaAnterioara(utilizator, id),
    citesteSetarileDeCopiere(utilizator),
  ]);
  return (
    <EditorRezultat
      key={rezultat.id}
      rezultat={rezultat}
      fraze={fraze}
      fragmente={fragmente}
      categorii={categorii.randuri.map((c) => ({ id: c.id, nume: c.nume ?? '' }))}
      masuratori={masuratori}
      anterioara={anterioara}
      eu={utilizator.nume}
      cont={utilizator.id}
      copiere={copiere}
    />
  );
}
