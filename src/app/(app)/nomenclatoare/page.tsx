import { redirect } from 'next/navigation';
import { cereAprobat } from '@/lib/sesiune';

export default async function Nomenclatoare() {
  await cereAprobat();
  redirect('/nomenclatoare/spitale');
}
