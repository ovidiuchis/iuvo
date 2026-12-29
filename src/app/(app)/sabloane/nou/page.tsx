import { EditorSablon } from '@/components/EditorSablon';
import { optiuniSabloane } from '@/lib/sabloane';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Șablon nou · iuvo' };

export default async function SablonNou() {
  const utilizator = await cereAprobat();
  const { regiuni } = await optiuniSabloane(utilizator);
  return (
      <EditorSablon regiuni={regiuni} />
  );
}
