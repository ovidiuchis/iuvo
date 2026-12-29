import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ListaNomenclator } from '@/components/ListaNomenclator';
import { NUME_TIP, TIPURI, type TipNomenclator } from '@/lib/domeniu';
import { esteTip, listeazaNomenclator, numaraNomenclatoare } from '@/lib/nomenclatoare';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Nomenclatoare · iuvo' };

const EXPLICATII: Record<TipNomenclator, string> = {
  spitale: 'Locurile în care lucrezi. Le alegi la sesiunea zilei.',
  medici: 'Medicii coordonatori pentru care scrii. Îi alegi la sesiunea zilei.',
  regiuni: 'Regiunile anatomice, pe modalitate. Se folosesc la șabloane și la filtre.',
  categorii: 'Categoriile cu care îți etichetezi rezultatele, pentru căutare și statistici.',
  prescurtari: 'Prescurtările tale: cele de extins la verificare și cele doar de tolerat ca scrise corect.',
  fragmente: 'Frazele și recomandările pe care le inserezi des în rezultate.',
};

const GOL: Record<TipNomenclator, string> = {
  spitale: 'Niciun spital încă. Adaugă-l pe primul mai sus.',
  medici: 'Niciun medic coordonator încă. Adaugă-l pe primul mai sus.',
  regiuni: 'Nicio regiune încă. Apar și singure, când le scrii la un șablon.',
  categorii: 'Nicio categorie încă. Adaug-o pe prima mai sus.',
  prescurtari: 'Nicio prescurtare încă. Adaug-o pe prima mai sus.',
  fragmente: 'Niciun fragment încă. Adaugă-l pe primul mai sus.',
};

export default async function Nomenclator({ params }: { params: Promise<{ tip: string }> }) {
  const utilizator = await cereAprobat();
  const { tip } = await params;
  if (!esteTip(tip)) notFound();
  // Vin și arhivatele; lista le ascunde până le ceri.
  const [{ randuri }, numere] = await Promise.all([listeazaNomenclator(utilizator, tip, true), numaraNomenclatoare(utilizator)]);

  return (
    <div className="ecran">
      <h1>Nomenclatoare</h1>
      <nav className="file" aria-label="Nomenclatoare">
        {TIPURI.map((t) => (
          <Link key={t} href={`/nomenclatoare/${t}`} aria-current={t === tip ? 'page' : undefined}>
            {NUME_TIP[t]}
            <span className="num">{numere[t]}</span>
          </Link>
        ))}
      </nav>
      <p className="secundar explicatie">{EXPLICATII[tip]}</p>

      <ListaNomenclator key={tip} tip={tip} randuri={randuri} mesajGol={GOL[tip]} />
    </div>
  );
}
