import { SetariCopiere } from '@/components/SetariCopiere';
import { cereAprobat } from '@/lib/sesiune';
import { citesteSetarileDeCopiere } from '@/lib/setari-copiere';

export const metadata = { title: 'Setări · Iuvo' };

export default async function Setari() {
  const utilizator = await cereAprobat();
  return <SetariCopiere initiale={await citesteSetarileDeCopiere(utilizator)} />;
}
