import { alegeTema } from '@/app/(app)/actiuni';
import type { Tema } from '@/lib/conturi';

// Aceeași familie de pictograme ca în meniu: liniare, o singură grosime.
const TEME: { valoare: Tema; nume: string; d: string }[] = [
  { valoare: 'sistem', nume: 'Ca sistemul', d: 'M4 5h16v11H4zM9 20h6M12 16v4' },
  { valoare: 'intunecat', nume: 'Întunecată', d: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z' },
  {
    valoare: 'luminos',
    nume: 'Luminoasă',
    d: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  },
];

function Pictograma({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * Tema, cu trei stări. În meniul deschis sunt toate trei alături; în cel restrâns nu încap,
 * deci rămâne un singur buton, care arată tema curentă și trece la următoarea.
 */
export function ComutatorTema({ tema }: { tema: Tema }) {
  const i = TEME.findIndex((t) => t.valoare === tema);
  const curenta = TEME[i];
  const urmatoarea = TEME[(i + 1) % TEME.length];
  return (
    <form action={alegeTema}>
      <div className="segmente tema-segmente" role="group" aria-label="Tema">
        {TEME.map((t) => (
          <button key={t.valoare} name="tema" value={t.valoare} aria-pressed={t.valoare === tema} aria-label={t.nume} title={t.nume}>
            <Pictograma d={t.d} />
          </button>
        ))}
      </div>
      <button name="tema" value={urmatoarea.valoare} className="meniu-actiune tema-ciclu">
        <Pictograma d={curenta.d} />
        <span className="meniu-text">
          Tema: {curenta.nume.toLowerCase()}. Treci la: {urmatoarea.nume.toLowerCase()}
        </span>
      </button>
    </form>
  );
}
