import { notFound } from 'next/navigation';
import { EditorSablon } from '@/components/EditorSablon';
import { citesteSablon, optiuniSabloane } from '@/lib/sabloane';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Șablon · Iuvo' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PaginaSablon({ params }: { params: Promise<{ id: string }> }) {
  const utilizator = await cereAprobat();
  const { id } = await params;
  // Un șablon al altui cont arată exact ca unul inexistent: baza de date nu îl întoarce.
  const sablon = UUID.test(id) ? await citesteSablon(utilizator, id) : null;
  if (!sablon) notFound();
  const { regiuni } = await optiuniSabloane(utilizator);
  return (
      <EditorSablon key={`${sablon.id}-${sablon.arhivat}`} sablon={sablon} regiuni={regiuni} />
  );
}
